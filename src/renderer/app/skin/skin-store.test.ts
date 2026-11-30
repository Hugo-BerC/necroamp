import { afterEach, describe, expect, it, vi } from 'vitest';
import { STRINGS } from '@renderer/app/strings/en';
import { FOUNDATION_RESOLVED } from './foundation-skin';
import {
  FOUNDATION_ACTIVE,
  activeOf,
  fakeSkinPort,
  makeTestSkin,
  summaryOf,
} from './skin-fixtures.test.support';
import { SKIN_BOOT_TIMEOUT_MS, acceptSkin, createSkinStore } from './skin-store';

afterEach(() => {
  vi.useRealTimers();
});

describe('acceptSkin', () => {
  it('uses the embedded Foundation constant for the foundation id', () => {
    expect(acceptSkin(FOUNDATION_ACTIVE).skin).toBe(FOUNDATION_RESOLVED);
  });

  it('accepts a valid skin and rejects one with a dangling style reference', () => {
    const good = makeTestSkin('good');
    expect(acceptSkin(activeOf(good))).toEqual({ skin: good, id: 'good', invalid: false });
    const broken = makeTestSkin('broken');
    const manifest = {
      ...broken.manifest,
      components: {
        ...broken.manifest.components,
        seek: { ...broken.manifest.components.seek, control: 'missing' },
      },
    };
    const result = acceptSkin(activeOf({ manifest, assetUrls: {} }));
    expect(result.invalid).toBe(true);
    expect(result.skin).toBe(FOUNDATION_RESOLVED);
  });

  it('rejects a skin whose manifest id differs from the active id', () => {
    const skin = makeTestSkin('one');
    expect(acceptSkin({ ...activeOf(skin), activeId: 'other' }).invalid).toBe(true);
  });
});

describe('skin store', () => {
  it('starts loading with Foundation and becomes ready with the active skin', async () => {
    const skin = makeTestSkin('morgul');
    const port = fakeSkinPort({
      getActive: () => Promise.resolve({ ok: true, data: activeOf(skin) }),
    });
    const store = createSkinStore(port);
    expect(store.getState().status).toBe('loading');
    expect(store.getState().active).toBe(FOUNDATION_RESOLVED);
    await store.getState().initialize();
    expect(store.getState().status).toBe('ready');
    expect(store.getState().activeId).toBe('morgul');
    expect(store.getState().notice).toBeNull();
    // The initial resolution is not announced.
    expect(store.getState().announcement).toBe('');
  });

  it('falls back to Foundation with load-failed when the bridge fails', async () => {
    const store = createSkinStore(
      fakeSkinPort({ getActive: () => Promise.resolve({ ok: false, reason: 'rejected' }) }),
    );
    await store.getState().initialize();
    expect(store.getState().activeId).toBe('foundation');
    expect(store.getState().fallbackReason).toBe('load-failed');
    expect(store.getState().notice?.text).toBe(STRINGS.skins.bridgeFailure.rejected);
  });

  it('falls back to Foundation when the bridge does not answer in time', async () => {
    vi.useFakeTimers();
    const store = createSkinStore(fakeSkinPort({ getActive: () => new Promise(() => undefined) }));
    const pending = store.getState().initialize();
    await vi.advanceTimersByTimeAsync(SKIN_BOOT_TIMEOUT_MS);
    await pending;
    expect(store.getState().status).toBe('ready');
    expect(store.getState().fallbackReason).toBe('load-failed');
    expect(store.getState().notice?.text).toBe(STRINGS.skins.bootTimeout);
  });

  it('shows a fallback notice when main already fell back from the stored preference', async () => {
    const store = createSkinStore(
      fakeSkinPort({
        getActive: () =>
          Promise.resolve({
            ok: true,
            data: { ...FOUNDATION_ACTIVE, requestedId: 'gone', fallbackReason: 'missing' },
          }),
      }),
    );
    await store.getState().initialize();
    expect(store.getState().fallbackReason).toBe('missing');
    expect(store.getState().notice?.code).toBe('fallback');
  });

  it('falls back to Foundation with invalid when the received skin fails the receiver check', async () => {
    const skin = makeTestSkin('bad');
    const manifest = {
      ...skin.manifest,
      layout: { ...skin.manifest.layout, variants: skin.manifest.layout.variants.slice(1) },
    };
    const store = createSkinStore(
      fakeSkinPort({
        getActive: () => Promise.resolve({ ok: true, data: activeOf({ manifest, assetUrls: {} }) }),
      }),
    );
    await store.getState().initialize();
    expect(store.getState().activeId).toBe('foundation');
    expect(store.getState().fallbackReason).toBe('invalid');
  });

  it('starts ready without asking the bridge in foundation-only mode', async () => {
    const port = fakeSkinPort({});
    const store = createSkinStore(port, { foundationOnly: true });
    expect(store.getState().status).toBe('ready');
    await store.getState().initialize();
    expect(port.calls).toEqual([]);
  });

  it('switches on an applied set-active, announces it and refreshes the list', async () => {
    const skin = makeTestSkin('analog');
    const port = fakeSkinPort({
      setActive: () =>
        Promise.resolve({
          ok: true,
          data: { applied: true, active: activeOf(skin), persisted: true },
        }),
      list: () =>
        Promise.resolve({
          ok: true,
          data: { skins: [summaryOf(FOUNDATION_RESOLVED), summaryOf(skin)], activeId: 'analog' },
        }),
    });
    const store = createSkinStore(port);
    await store.getState().initialize();
    await store.getState().select('analog');
    expect(port.calls).toContain('setActive:analog');
    expect(store.getState().activeId).toBe('analog');
    expect(store.getState().announcement).toBe(STRINGS.skins.changedTo(skin.manifest.name));
    expect(store.getState().switching).toBe(false);
    await vi.waitFor(() => {
      expect(store.getState().skins).toHaveLength(2);
    });
  });

  it('keeps the current skin and reports why when main refuses the switch', async () => {
    const store = createSkinStore(
      fakeSkinPort({
        setActive: () => Promise.resolve({ ok: true, data: { applied: false, reason: 'invalid' } }),
      }),
    );
    await store.getState().initialize();
    await store.getState().select('broken');
    expect(store.getState().activeId).toBe('foundation');
    expect(store.getState().notice).toEqual({
      code: 'invalid',
      text: STRINGS.skins.refused.invalid,
    });
  });

  it('reports a bridge failure on select and an unsaved preference', async () => {
    const skin = makeTestSkin('x');
    let fail = true;
    const store = createSkinStore(
      fakeSkinPort({
        setActive: () =>
          fail
            ? Promise.resolve({ ok: false, reason: 'ipc-error' })
            : Promise.resolve({
                ok: true,
                data: { applied: true, active: activeOf(skin), persisted: false },
              }),
      }),
    );
    await store.getState().initialize();
    await store.getState().select('x');
    expect(store.getState().notice?.text).toBe(STRINGS.skins.bridgeFailure['ipc-error']);
    fail = false;
    await store.getState().select('x');
    expect(store.getState().activeId).toBe('x');
    expect(store.getState().notice?.code).toBe('not-persisted');
  });

  it('ignores selecting the active skin and a second select while switching', async () => {
    let resolve: (() => void) | undefined;
    const skin = makeTestSkin('slow');
    const port = fakeSkinPort({
      setActive: () =>
        new Promise((done) => {
          resolve = () => {
            done({ ok: true, data: { applied: true, active: activeOf(skin), persisted: true } });
          };
        }),
    });
    const store = createSkinStore(port);
    await store.getState().initialize();
    await store.getState().select('foundation');
    const first = store.getState().select('slow');
    await store.getState().select('slow');
    expect(port.calls.filter((call) => call.startsWith('setActive'))).toHaveLength(1);
    resolve?.();
    await first;
    expect(store.getState().activeId).toBe('slow');
  });

  it('applies pushes from main (native View menu) after initialization', async () => {
    const skin = makeTestSkin('pushed');
    const port = fakeSkinPort({});
    const store = createSkinStore(port);
    await store.getState().initialize();
    port.emit(activeOf(skin));
    expect(store.getState().activeId).toBe('pushed');
    expect(store.getState().announcement).toBe(STRINGS.skins.changedTo(skin.manifest.name));
    store.getState().dispose();
    port.emit(FOUNDATION_ACTIVE);
    expect(store.getState().activeId).toBe('pushed');
  });

  it('applyExternal and the render fallback switch what is shown', async () => {
    const store = createSkinStore(fakeSkinPort({}));
    await store.getState().initialize();
    store.getState().applyExternal(activeOf(makeTestSkin('ext')));
    expect(store.getState().activeId).toBe('ext');
    store.getState().fallBackToFoundation('render-failed');
    expect(store.getState().activeId).toBe('foundation');
    expect(store.getState().fallbackReason).toBe('render-failed');
    expect(store.getState().notice?.text).toBe(STRINGS.skins.renderFailed);
  });

  it('opens and closes the picker and marks a failed list', async () => {
    const store = createSkinStore(
      fakeSkinPort({ list: () => Promise.resolve({ ok: false, reason: 'unavailable' }) }),
    );
    store.getState().openPicker();
    expect(store.getState().pickerOpen).toBe(true);
    store.getState().closePicker();
    expect(store.getState().pickerOpen).toBe(false);
    await store.getState().refreshList();
    expect(store.getState().listFailed).toBe(true);
  });
});
