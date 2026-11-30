import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ButtonStyleDef } from '@renderer/components/skin-types';
import { GraphicButton, buttonVars } from './graphic-button';

const URL_A = 'media://skin/11111111-1111-4111-8111-111111111111';

const STYLE: ButtonStyleDef = {
  shape: 'diamond',
  width: 40,
  height: 36,
  face: 'face',
  iconScale: 0.5,
  states: {
    normal: { brightness: 1, offsetY: 0, glow: 0 },
    hover: { brightness: 1.3, offsetY: -1, glow: 0.5, face: 'hot' },
  },
};

describe('GraphicButton', () => {
  it('is a native button with an accessible name, its shape and an icon', async () => {
    const onActivate = vi.fn();
    render(
      <GraphicButton
        look={STYLE}
        assetUrls={{}}
        label="Play"
        icon="play"
        onActivate={onActivate}
      />,
    );
    const button = screen.getByRole('button', { name: 'Play' });
    expect(button).toHaveAttribute('data-shape', 'diamond');
    expect(button.querySelector('svg[data-icon="play"]')).not.toBeNull();
    // The label is real text, so `textContent` equals the accessible name.
    expect(button).toHaveTextContent('Play');
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it('stays focusable when unavailable and exposes pressed state', () => {
    render(
      <>
        <GraphicButton
          look={STYLE}
          assetUrls={{}}
          label="Next"
          unavailable
          onActivate={() => undefined}
        />
        <GraphicButton
          look={STYLE}
          assetUrls={{}}
          label="Shuffle"
          pressed
          onActivate={() => undefined}
        />
      </>,
    );
    const next = screen.getByRole('button', { name: 'Next' });
    expect(next).toHaveAttribute('aria-disabled', 'true');
    expect(next).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Shuffle' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('uses a visible text as its name and a skin icon asset when given', () => {
    render(
      <GraphicButton
        look={STYLE}
        assetUrls={{ icon: URL_A }}
        label="Rock"
        text="Rock"
        icon="play"
        iconAsset="icon"
        onActivate={() => undefined}
      />,
    );
    const button = screen.getByRole('button', { name: 'Rock' });
    expect(button).not.toHaveAttribute('aria-label');
    expect(button.querySelector('svg')).toBeNull();
    const icon = button.querySelector<HTMLElement>('[data-part="icon"]');
    expect(icon?.style.getPropertyValue('--na-icon-image')).toBe(`url("${URL_A}")`);
  });

  it('builds per-state variables from validated values and URLs only', () => {
    const vars = buttonVars(STYLE, { face: URL_A, hot: 'https://evil.example/x.png' });
    expect(vars['--na-btn-w']).toBe('40px');
    expect(vars['--na-btn-face']).toBe(`url("${URL_A}")`);
    expect(vars['--na-btn-b-hover']).toBe('1.3');
    expect(vars['--na-btn-y-hover']).toBe('-1');
    // Missing states inherit `normal`; a URL that fails the schema is dropped.
    expect(vars['--na-btn-b-pressed']).toBe('1');
    expect(vars['--na-btn-face-hover']).toBeUndefined();
  });

  it('writes the variables with CSSOM, not a style attribute string', () => {
    render(<GraphicButton look={STYLE} assetUrls={{}} label="Stop" onActivate={() => undefined} />);
    const button = screen.getByRole('button', { name: 'Stop' });
    expect(button.style.getPropertyValue('--na-btn-h')).toBe('36px');
  });
});
