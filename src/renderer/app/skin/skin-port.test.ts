import { describe, expect, it, vi } from 'vitest';
import { FOUNDATION_ACTIVE, makeTestSkin, summaryOf } from './skin-fixtures.test.support';
import { createSkinPort } from './skin-port';

const ok = <T>(data: T) => ({ ok: true, data });
const ipcError = { ok: false, error: { code: 'INTERNAL', message: 'An internal error occurred.' } };

describe('skin port', () => {
  it('reports unavailable without a bridge or a skins namespace', async () => {
    for (const host of [{}, { necroamp: {} }, { necroamp: { skins: {} } }]) {
      const port = createSkinPort(host);
      expect(await port.getActive()).toEqual({ ok: false, reason: 'unavailable' });
      expect(await port.list()).toEqual({ ok: false, reason: 'unavailable' });
      expect(await port.setActive('x')).toEqual({ ok: false, reason: 'unavailable' });
      expect(port.onChanged(() => undefined)()).toBeUndefined();
    }
  });

  it('parses valid replies and rejects malformed ones', async () => {
    const skins = {
      getActive: vi.fn(() => Promise.resolve(ok(FOUNDATION_ACTIVE))),
      list: vi.fn(() =>
        Promise.resolve(ok({ skins: [summaryOf(makeTestSkin('a'))], activeId: 'foundation' })),
      ),
      setActive: vi.fn(() =>
        Promise.resolve({ ok: true, data: { applied: false, reason: 'invalid' } }),
      ),
    };
    const port = createSkinPort({ necroamp: { skins } });
    expect(await port.getActive()).toEqual({ ok: true, data: FOUNDATION_ACTIVE });
    expect((await port.list()).ok).toBe(true);
    expect(await port.setActive('a')).toEqual({
      ok: true,
      data: { applied: false, reason: 'invalid' },
    });
    expect(skins.setActive).toHaveBeenCalledWith({ skinId: 'a' });

    skins.getActive.mockImplementation(() =>
      Promise.resolve({ ok: true, data: { activeId: '../x' } } as never),
    );
    expect(await port.getActive()).toEqual({ ok: false, reason: 'invalid-response' });
    skins.list.mockImplementation(() => Promise.resolve('nope' as never));
    expect(await port.list()).toEqual({ ok: false, reason: 'invalid-response' });
    skins.setActive.mockImplementation(() =>
      Promise.resolve({ ok: true, data: { applied: 'yes' } } as never),
    );
    expect(await port.setActive('a')).toEqual({ ok: false, reason: 'invalid-response' });
  });

  it('maps IPC errors and rejections without exposing the error', async () => {
    const skins = {
      getActive: () => Promise.resolve(ipcError),
      list: () => Promise.resolve(ipcError),
      setActive: () => Promise.reject(new Error('C:\\secret\\path')),
    };
    const port = createSkinPort({ necroamp: { skins } });
    expect(await port.getActive()).toEqual({ ok: false, reason: 'ipc-error' });
    expect(await port.list()).toEqual({ ok: false, reason: 'ipc-error' });
    expect(await port.setActive('a')).toEqual({ ok: false, reason: 'rejected' });
  });

  it('passes only valid pushes to the listener and returns the unsubscriber', () => {
    let push: ((payload: unknown) => void) | undefined;
    const unsubscribe = vi.fn();
    const skins = {
      onChanged: (cb: (payload: unknown) => void) => {
        push = cb;
        return unsubscribe;
      },
    };
    const listener = vi.fn();
    const stop = createSkinPort({ necroamp: { skins } }).onChanged(listener);
    push?.({ activeId: 'x' });
    push?.(FOUNDATION_ACTIVE);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(FOUNDATION_ACTIVE);
    stop();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it('returns a no-op unsubscriber when the bridge returns none', () => {
    const port = createSkinPort({ necroamp: { skins: { onChanged: () => 'not a function' } } });
    expect(() => {
      port.onChanged(() => undefined)();
    }).not.toThrow();
  });
});
