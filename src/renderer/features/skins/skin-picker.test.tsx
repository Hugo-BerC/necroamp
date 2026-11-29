import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STRINGS } from '@renderer/app/strings/en';
import { FOUNDATION_RESOLVED } from '@renderer/app/skin/foundation-skin';
import {
  activeOf,
  fakeSkinPort,
  makeTestSkin,
  summaryOf,
} from '@renderer/app/skin/skin-fixtures.test.support';
import { createSkinStore } from '@renderer/app/skin/skin-store';
import { SkinPicker, nextEnabledIndex } from './skin-picker';

const MORGUL = makeTestSkin('morgul-revenant');
const BROKEN = makeTestSkin('broken');
const ANALOG = makeTestSkin('analog-1984');

function setup() {
  const port = fakeSkinPort({
    list: () =>
      Promise.resolve({
        ok: true,
        data: {
          skins: [
            summaryOf(FOUNDATION_RESOLVED),
            summaryOf(MORGUL),
            summaryOf(BROKEN, 'invalid'),
            summaryOf(ANALOG),
          ],
          activeId: 'foundation',
        },
      }),
    setActive: (id) =>
      Promise.resolve({
        ok: true,
        data: {
          applied: true,
          active: activeOf(id === 'analog-1984' ? ANALOG : MORGUL),
          persisted: true,
        },
      }),
  });
  const store = createSkinStore(port);
  let closed = 0;
  const opener = document.createElement('button');
  opener.textContent = 'opener';
  document.body.append(opener);
  opener.focus();
  const view = render(
    <SkinPicker
      store={store}
      onClose={() => {
        closed += 1;
      }}
    />,
  );
  return { port, store, closed: () => closed, opener, view };
}

afterEach(() => {
  for (const element of document.body.querySelectorAll(':scope > button')) {
    element.remove();
  }
});

async function allCards(): Promise<HTMLElement[]> {
  await vi.waitFor(() => {
    expect(screen.getAllByRole('radio')).toHaveLength(4);
  });
  return screen.getAllByRole('radio');
}

describe('nextEnabledIndex', () => {
  it('skips unusable skins and wraps', () => {
    const skins = [summaryOf(FOUNDATION_RESOLVED), summaryOf(BROKEN, 'invalid'), summaryOf(MORGUL)];
    expect(nextEnabledIndex(skins, 0, 1)).toBe(2);
    expect(nextEnabledIndex(skins, 2, 1)).toBe(0);
    expect(nextEnabledIndex(skins, 0, -1)).toBe(2);
    expect(nextEnabledIndex([summaryOf(BROKEN, 'invalid')], 0, 1)).toBe(0);
  });
});

describe('SkinPicker', () => {
  it('is a labelled modal dialog with a radio group of skins and the current one checked', async () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: STRINGS.skins.dialogTitle });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const cards = await allCards();
    expect(cards).toHaveLength(4);
    expect(screen.getByRole('radiogroup', { name: STRINGS.skins.groupLabel })).toBeInTheDocument();
    expect(cards[0]).toHaveAttribute('aria-checked', 'true');
    expect(cards[0]).toHaveFocus();
    expect(cards[2]).toHaveAttribute('aria-disabled', 'true');
    expect(cards[2]).toHaveTextContent(STRINGS.skins.issueCodes('SCHEMA'));
  });

  it('moves with arrows past unusable skins and applies with Enter', async () => {
    const { port, store } = setup();
    const cards = await allCards();
    await userEvent.keyboard('{ArrowDown}');
    expect(cards[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(cards[3]).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(port.calls).toContain('setActive:analog-1984');
    await settle(() => store.getState().activeId === 'analog-1984');
    await userEvent.keyboard('{ArrowUp}');
    expect(cards[1]).toHaveFocus();
  });

  it('does not apply an unusable skin on click', async () => {
    const { port } = setup();
    const cards = await allCards();
    await userEvent.click(cards[2] as HTMLElement);
    expect(port.calls.some((call) => call.startsWith('setActive'))).toBe(false);
  });

  it('closes with Escape and the close button, traps Tab and restores focus', async () => {
    const { closed, opener, view } = setup();
    await allCards();
    await userEvent.keyboard('{Escape}');
    expect(closed()).toBe(1);
    await userEvent.click(screen.getByRole('button', { name: STRINGS.skins.close }));
    expect(closed()).toBe(2);
    const close = screen.getByRole('button', { name: STRINGS.skins.close });
    close.focus();
    await userEvent.tab({ shift: true });
    expect(screen.getAllByRole('radio')[0]).toHaveFocus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    view.unmount();
    expect(opener).toHaveFocus();
  });

  it('shows the list failure and falls back to listing Foundation', async () => {
    const store = createSkinStore(
      fakeSkinPort({ list: () => Promise.resolve({ ok: false, reason: 'unavailable' }) }),
    );
    render(<SkinPicker store={store} onClose={() => undefined} />);
    expect(await screen.findByText(STRINGS.skins.listFailed)).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });
});

async function settle(check: () => boolean): Promise<void> {
  for (let i = 0; i < 20 && !check(); i += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
  expect(check()).toBe(true);
}
