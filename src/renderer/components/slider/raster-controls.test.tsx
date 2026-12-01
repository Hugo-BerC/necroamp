import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ButtonStyleDef, SliderStyleDef } from '@renderer/components/skin-types';
import { GraphicButton, buttonVars } from '@renderer/components/button/graphic-button';
import { Slider } from './slider';

const URL_A = 'media://skin/11111111-1111-4111-8111-111111111111';
const URL_B = 'media://skin/22222222-2222-4222-8222-222222222222';
const URLS = { track: URL_A, fill: URL_B, thumb: URL_A, face: URL_A, live: URL_B };
const SPEC = { min: 0, max: 10, keyStep: 1, pageStep: 3 };
const FRAME = {
  asset: 'track',
  slice: { top: 12, right: 12, bottom: 12, left: 12 },
  width: { top: 6, right: 6, bottom: 6, left: 6 },
  fill: false,
  repeat: 'round' as const,
  outset: { top: 1, right: 1, bottom: 1, left: 1 },
};
const RASTER: SliderStyleDef = {
  orientation: 'horizontal',
  thickness: 12,
  trackFrame: FRAME,
  fillAsset: 'fill',
  trackBorder: false,
  fill: 'solid',
  fillColor: 'accent',
  thumb: { shape: 'rect', width: 20, height: 20, asset: 'thumb', fit: 'contain', border: false },
  ticks: false,
};

function renderSlider(look: SliderStyleDef, onChange = vi.fn()) {
  const view = render(
    <Slider look={look} assetUrls={URLS} label="Seek" value={4} onChange={onChange} {...SPEC} />,
  );
  return { ...view, onChange, root: view.container.firstElementChild as HTMLElement };
}

describe('slider raster rendering', () => {
  it('exposes frame, fill art, fit and border switches as validated custom properties', () => {
    const { root } = renderSlider(RASTER);
    expect(root.dataset.hasFrame).toBe('true');
    expect(root.dataset.hasFillArt).toBe('true');
    expect(root.dataset.trackBorder).toBe('none');
    expect(root.dataset.thumbBorder).toBe('none');
    expect(root.style.getPropertyValue('--na-slider-frame-slice')).toBe('12 12 12 12');
    expect(root.style.getPropertyValue('--na-slider-frame-width')).toBe('6px 6px 6px 6px');
    expect(root.style.getPropertyValue('--na-slider-frame-repeat')).toBe('round');
    expect(root.style.getPropertyValue('--na-slider-frame-outset')).toBe('1px 1px 1px 1px');
    expect(root.style.getPropertyValue('--na-slider-fill-art')).toBe(`url("${URL_B}")`);
    expect(root.style.getPropertyValue('--na-slider-thumb-size')).toBe('contain');
  });
  it('leaves a plain slider unchanged', () => {
    const { root } = renderSlider({
      ...RASTER,
      trackFrame: undefined,
      fillAsset: undefined,
      trackBorder: undefined,
      thumb: { shape: 'rect', width: 20, height: 20 },
    });
    expect(root.dataset.hasFrame).toBeUndefined();
    expect(root.dataset.trackBorder).toBeUndefined();
    expect(root.style.getPropertyValue('--na-slider-thumb-size')).toBe('100% 100%');
  });
  it('ignores a frame whose asset URL is missing', () => {
    const view = render(
      <Slider look={RASTER} assetUrls={{}} label="Seek" value={4} onChange={vi.fn()} {...SPEC} />,
    );
    const root = view.container.firstElementChild as HTMLElement;
    expect(root.dataset.hasFrame).toBeUndefined();
    expect(root.dataset.hasFillArt).toBeUndefined();
  });
  it.each(['horizontal', 'vertical'] as const)(
    'keeps one real range input per %s slider',
    (orientation) => {
      const { root } = renderSlider({ ...RASTER, orientation });
      const input = screen.getByRole('slider', { name: 'Seek' });
      expect(root.querySelectorAll('input[type="range"]')).toHaveLength(1);
      expect(input).toHaveAttribute('aria-orientation', orientation);
      expect(root.dataset.orientation).toBe(orientation);
    },
  );
  it('handles arrow keys and focus on the real input', async () => {
    const onChange = vi.fn();
    renderSlider(RASTER, onChange);
    const input = screen.getByRole('slider', { name: 'Seek' });
    await userEvent.tab();
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(input, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith(3);
  });
  it('keeps the input as a transparent full-size hit area and honours reduced motion', () => {
    const css = readFileSync(
      path.resolve('src/renderer/components/slider/slider.module.css'),
      'utf8',
    );
    expect(css).toMatch(
      /\.input \{[^}]*inset: 0;[^}]*width: 100%;[^}]*height: 100%;[^}]*opacity: 0;/s,
    );
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.thumb \{\s*transition: none/);
  });
});

const BUTTON: ButtonStyleDef = {
  shape: 'free',
  width: 48,
  height: 48,
  face: 'face',
  playingFace: 'live',
  faceFit: 'contain',
  border: false,
  iconOffset: { x: 2, y: -3 },
  iconScale: 0.5,
  states: {
    normal: { brightness: 1, offsetY: 0, glow: 0 },
    hover: { brightness: 1.2, offsetY: 0, glow: 0, face: 'live' },
    pressed: { brightness: 0.9, offsetY: 1, glow: 0, face: 'live' },
    disabled: { brightness: 0.6, offsetY: 0, glow: 0, face: 'face' },
    checked: { brightness: 1, offsetY: 0, glow: 1, face: 'live' },
  },
};

describe('raster button rendering', () => {
  it('emits every state face, the playing face, fit and icon offset', () => {
    const vars = buttonVars(BUTTON, URLS);
    for (const name of ['hover', 'pressed', 'disabled', 'checked']) {
      expect(vars[`--na-btn-face-${name}`]).toMatch(/^url\("media:\/\/skin\//);
    }
    expect(vars['--na-btn-face-playing']).toBe(`url("${URL_B}")`);
    expect(vars['--na-btn-face-size']).toBe('contain');
    expect(vars['--na-btn-icon-x']).toBe('2px');
    expect(vars['--na-btn-icon-y']).toBe('-3px');
  });
  it('marks the playing state, free shape and removed border while staying a real button', async () => {
    const onActivate = vi.fn();
    render(
      <GraphicButton
        look={BUTTON}
        assetUrls={URLS}
        label="Pause"
        icon="pause"
        playing
        onActivate={onActivate}
      />,
    );
    const button = screen.getByRole('button', { name: 'Pause' });
    expect(button.dataset.playing).toBe('true');
    expect(button.dataset.shape).toBe('free');
    expect(button.dataset.border).toBe('none');
    expect(button.style.getPropertyValue('--na-btn-face-playing')).toBe(`url("${URL_B}")`);
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onActivate).toHaveBeenCalledOnce();
  });
  it('has no playing marker when not playing and keeps a visible focus rule', () => {
    render(
      <GraphicButton
        look={BUTTON}
        assetUrls={URLS}
        label="Play"
        icon="play"
        onActivate={vi.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Play' }).dataset.playing).toBeUndefined();
    const css = readFileSync(
      path.resolve('src/renderer/components/button/graphic-button.module.css'),
      'utf8',
    );
    expect(css).toMatch(/\.button:focus-visible \{\s*outline: var\(--na-focus-ring-width\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.button \{\s*transition: none/);
  });
});
