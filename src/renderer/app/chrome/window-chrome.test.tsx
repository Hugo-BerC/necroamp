import { act, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { WindowState } from '@shared/ipc';
import { STRINGS } from '@renderer/app/strings/en';
import { DEFAULT_WINDOW_STATE, useWindowState } from './use-window-state';
import { WindowChrome } from './window-chrome';
import { WindowMenubar, menuIndexForKey, type MenuDef } from './window-menubar';
import { createWindowPort, type WindowPort } from './window-port';

function menus(spy: (id: string) => void): readonly MenuDef[] {
  return [
    {
      id: 'file',
      label: 'File',
      entries: [
        {
          kind: 'item',
          id: 'open',
          label: 'Open files…',
          onSelect: () => {
            spy('open');
          },
        },
        { kind: 'separator', id: 'sep' },
        {
          kind: 'item',
          id: 'clear',
          label: 'Clear playlist',
          disabled: true,
          onSelect: () => {
            spy('clear');
          },
        },
      ],
    },
    {
      id: 'view',
      label: 'View',
      entries: [
        { kind: 'label', id: 'l', label: 'Skin' },
        {
          kind: 'radio',
          id: 'a',
          label: 'Foundation',
          checked: true,
          onSelect: () => {
            spy('a');
          },
        },
        {
          kind: 'radio',
          id: 'b',
          label: 'Morgul',
          checked: false,
          onSelect: () => {
            spy('b');
          },
        },
      ],
    },
  ];
}

describe('WindowChrome', () => {
  it('has the app title, labelled window controls and a menubar', async () => {
    const onAction = vi.fn();
    render(
      <WindowChrome
        state={DEFAULT_WINDOW_STATE}
        menus={menus(() => undefined)}
        onAction={onAction}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: STRINGS.appName })).toBeInTheDocument();
    expect(screen.getByRole('menubar', { name: STRINGS.menu.bar })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: STRINGS.window.minimize }));
    await userEvent.click(screen.getByRole('button', { name: STRINGS.window.maximize }));
    await userEvent.click(screen.getByRole('button', { name: STRINGS.window.close }));
    expect(onAction.mock.calls).toEqual([['minimize'], ['toggleMaximize'], ['close']]);
  });

  it('offers Restore while maximized and dims when unfocused', () => {
    const state: WindowState = { ...DEFAULT_WINDOW_STATE, maximized: true, focused: false };
    render(<WindowChrome state={state} menus={[]} onAction={() => undefined} />);
    expect(screen.getByRole('button', { name: STRINGS.window.restore })).toBeInTheDocument();
    expect(document.querySelector('[data-part="title-bar"]')).toHaveAttribute(
      'data-focused',
      'false',
    );
  });

  it('leaves window buttons and the menu to macOS', () => {
    const state: WindowState = { ...DEFAULT_WINDOW_STATE, platform: 'darwin' };
    render(
      <WindowChrome state={state} menus={menus(() => undefined)} onAction={() => undefined} />,
    );
    expect(screen.queryByRole('button', { name: STRINGS.window.close })).toBeNull();
    expect(screen.queryByRole('menubar')).toBeNull();
  });
});

describe('WindowMenubar', () => {
  it('maps list keys', () => {
    expect(menuIndexForKey('ArrowDown', 2, 3)).toBe(0);
    expect(menuIndexForKey('ArrowUp', 0, 3)).toBe(2);
    expect(menuIndexForKey('Home', 2, 3)).toBe(0);
    expect(menuIndexForKey('End', 0, 3)).toBe(2);
    expect(menuIndexForKey('x', 0, 3)).toBeNull();
    expect(menuIndexForKey('ArrowDown', 0, 0)).toBeNull();
  });

  it('opens with the keyboard, moves between menus and activates items', async () => {
    const spy = vi.fn();
    render(<WindowMenubar label="Application menu" menus={menus(spy)} />);
    const file = screen.getByRole('menuitem', { name: 'File' });
    file.focus();
    await userEvent.keyboard('{Enter}');
    expect(file).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Open files…' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    const clear = screen.getByRole('menuitem', { name: 'Clear playlist' });
    expect(clear).toHaveFocus();
    expect(clear).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Enter}');
    expect(spy).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowRight}');
    const morgul = screen.getByRole('menuitemradio', { name: 'Morgul' });
    expect(screen.getByRole('menuitemradio', { name: 'Foundation' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await userEvent.keyboard('{End}');
    expect(morgul).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(spy).toHaveBeenCalledWith('b');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'View' })).toHaveFocus();
  });

  it('closes with Escape, opens upward with ArrowUp and by click', async () => {
    const spy = vi.fn();
    render(<WindowMenubar label="Application menu" menus={menus(spy)} />);
    const view = screen.getByRole('menuitem', { name: 'View' });
    view.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(screen.getByRole('menuitemradio', { name: 'Morgul' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(view).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(screen.getByRole('menuitem', { name: 'File' })).toHaveFocus();
    await userEvent.click(screen.getByRole('menuitem', { name: 'File' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Open files…' }));
    expect(spy).toHaveBeenCalledWith('open');
    await userEvent.click(screen.getByRole('menuitem', { name: 'File' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'File' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('window port and state', () => {
  it('runs actions and reads state through the bridge, parsing every reply', async () => {
    const bridge = {
      minimize: vi.fn(() => Promise.resolve({ ok: true, data: { applied: true } })),
      toggleMaximize: vi.fn(() => Promise.resolve({ ok: true, data: { applied: 'x' } })),
      close: vi.fn(() => Promise.reject(new Error('boom'))),
      getState: vi.fn(() =>
        Promise.resolve({ ok: true, data: { ...DEFAULT_WINDOW_STATE, maximized: true } }),
      ),
    };
    const port = createWindowPort({ necroamp: { window: bridge } });
    expect(await port.run('minimize')).toBe(true);
    expect(await port.run('toggleMaximize')).toBe(false);
    expect(await port.run('close')).toBe(false);
    expect((await port.getState())?.maximized).toBe(true);
    const missing = createWindowPort({});
    expect(await missing.run('close')).toBe(false);
    expect(await missing.getState()).toBeNull();
    expect(missing.onStateChanged(() => undefined)()).toBeUndefined();
  });

  it('follows pushes and ignores a late initial state', async () => {
    let push: ((state: unknown) => void) | undefined;
    let resolveInitial: ((value: WindowState | null) => void) | undefined;
    const port: WindowPort = {
      run: () => Promise.resolve(true),
      getState: () =>
        new Promise((resolve) => {
          resolveInitial = resolve;
        }),
      onStateChanged: (listener) => {
        push = (state) => {
          listener(state as WindowState);
        };
        return () => undefined;
      },
    };
    const { result } = renderHook(() => useWindowState(port));
    expect(result.current).toEqual(DEFAULT_WINDOW_STATE);
    act(() => {
      push?.({ ...DEFAULT_WINDOW_STATE, maximized: true });
    });
    expect(result.current.maximized).toBe(true);
    await act(async () => {
      resolveInitial?.({ ...DEFAULT_WINDOW_STATE, maximized: false });
      await Promise.resolve();
    });
    expect(result.current.maximized).toBe(true);
  });

  it('drops invalid pushes in the port', () => {
    let push: ((payload: unknown) => void) | undefined;
    const port = createWindowPort({
      necroamp: {
        window: {
          onStateChanged: (cb: (payload: unknown) => void) => {
            push = cb;
            return () => undefined;
          },
        },
      },
    });
    const listener = vi.fn();
    port.onStateChanged(listener);
    push?.({ maximized: 'yes' });
    push?.(DEFAULT_WINDOW_STATE);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
