import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { STRINGS } from '@renderer/app/strings/en';
import { activeOf, fakeSkinPort, makeTestSkin } from './skin-fixtures.test.support';
import { useSkin } from './skin-context';
import { SkinProvider } from './skin-provider';
import { createSkinStore } from './skin-store';

function Probe({ onMount }: { readonly onMount: () => void }) {
  const skin = useSkin();
  useEffect(onMount, [onMount]);
  return <p data-testid="probe">{skin.manifest.id}</p>;
}

describe('SkinProvider', () => {
  it('renders children only after the first resolution and applies tokens on the skin root', async () => {
    const skin = makeTestSkin('green');
    let resolve: (() => void) | undefined;
    const store = createSkinStore(
      fakeSkinPort({
        getActive: () =>
          new Promise((done) => {
            resolve = () => {
              done({ ok: true, data: activeOf(skin) });
            };
          }),
      }),
    );
    render(
      <SkinProvider store={store}>
        <Probe onMount={() => undefined} />
      </SkinProvider>,
    );
    expect(screen.queryByTestId('probe')).toBeNull();
    await act(async () => {
      resolve?.();
      await Promise.resolve();
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('green');
    const root = document.querySelector<HTMLElement>('[data-part="skin-root"]');
    expect(root).toHaveAttribute('data-skin', 'green');
    expect(root?.style.getPropertyValue('--na-color-accent')).toBe('#b6e88a');
  });

  it('switches skins without remounting the children and announces the change', async () => {
    const store = createSkinStore(fakeSkinPort({}));
    const onMount = vi.fn();
    render(
      <SkinProvider store={store}>
        <Probe onMount={onMount} />
      </SkinProvider>,
    );
    await screen.findByTestId('probe');
    const next = makeTestSkin('next');
    act(() => {
      store.getState().applyExternal(activeOf(next));
    });
    expect(screen.getByTestId('probe')).toHaveTextContent('next');
    expect(onMount).toHaveBeenCalledTimes(1);
    const root = document.querySelector<HTMLElement>('[data-part="skin-root"]');
    expect(root?.className).toMatch(/entering/);
    fireEvent.animationEnd(root as HTMLElement);
    expect(root?.className).not.toMatch(/entering/);
    expect(document.querySelector('[data-part="skin-announcer"]')).toHaveTextContent(
      STRINGS.skins.changedTo(next.manifest.name),
    );
  });

  it('falls back to Foundation when a skinned child throws, keeping the stored preference', async () => {
    const store = createSkinStore(fakeSkinPort({}));
    function Fragile() {
      const skin = useSkin();
      if (skin.manifest.id === 'fragile') {
        throw new Error('render failure');
      }
      return <p data-testid="fragile">{skin.manifest.id}</p>;
    }
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <SkinProvider store={store}>
        <Fragile />
      </SkinProvider>,
    );
    await screen.findByTestId('fragile');
    act(() => {
      store.getState().applyExternal(activeOf(makeTestSkin('fragile')));
    });
    expect(await screen.findByTestId('fragile')).toHaveTextContent('foundation');
    expect(store.getState().fallbackReason).toBe('render-failed');
    error.mockRestore();
  });

  it('shows an alert when Foundation itself fails to render', async () => {
    const store = createSkinStore(fakeSkinPort({}));
    function Broken(): never {
      throw new Error('always');
    }
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <SkinProvider store={store}>
        <Broken />
      </SkinProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(STRINGS.skins.renderFailed);
    error.mockRestore();
  });
});
