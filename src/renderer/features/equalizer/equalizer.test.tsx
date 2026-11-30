import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ResolvedSkin } from '@shared/skins';
import { STRINGS } from '@renderer/app/strings/en';
import { FOUNDATION_RESOLVED } from '@renderer/app/skin/foundation-skin';
import { SkinContext } from '@renderer/app/skin/skin-context';
import { makeTestSkin } from '@renderer/app/skin/skin-fixtures.test.support';
import { createEqStore } from '@renderer/stores/eq-store';
import { EqStoreProvider } from '@renderer/stores/eq-store-context';
import { EqualizerRegion } from './equalizer-region';

function bandSliders(): HTMLElement[] {
  return within(screen.getByRole('group', { name: STRINGS.equalizer.bands })).getAllByRole(
    'slider',
  );
}

function setup(skin: ResolvedSkin = FOUNDATION_RESOLVED) {
  const setEq = vi.fn();
  const store = createEqStore({ setEq });
  render(
    <SkinContext.Provider value={skin}>
      <EqStoreProvider store={store}>
        <EqualizerRegion />
      </EqStoreProvider>
    </SkinContext.Provider>,
  );
  return { store, setEq };
}

/** A skin with knob bands, a knob preamp, a lever bypass and a cycling preset button. */
function hardwareSkin(): ResolvedSkin {
  const base = makeTestSkin('hifi');
  const knob = {
    size: 40,
    capAsset: 'cap',
    indicator: 'line' as const,
    indicatorColor: 'warning' as const,
    sweepStart: -135,
    sweepEnd: 135,
    ticks: true,
  };
  return {
    manifest: {
      ...base.manifest,
      controls: {
        ...base.manifest.controls,
        knobs: { gain: knob },
        switches: {
          lever: { kind: 'lever', width: 32, height: 32, ledColor: 'warning', label: 'below' },
        },
      },
      components: {
        ...base.manifest.components,
        equalizer: {
          arrangement: 'bands-then-preamp',
          band: { kind: 'knob', style: 'gain' },
          preamp: { kind: 'knob', style: 'gain' },
          bypass: 'lever',
          presets: 'cycle-button',
          presetButton: 'toolbar',
          showGainScale: true,
          showFrequencyLabels: false,
          showValues: false,
        },
      },
    },
    assetUrls: {},
  };
}

describe('equalizer region', () => {
  it('renders inert controls without a store', () => {
    render(<EqualizerRegion />);
    expect(bandSliders()).toHaveLength(10);
    fireEvent.change(bandSliders()[0] as HTMLElement, { target: { value: '5' } });
    expect(bandSliders()[0]).toHaveAttribute('aria-valuetext', '0 dB');
  });

  it('renders ten labelled band sliders plus the preamp', () => {
    setup();
    const sliders = bandSliders();
    expect(sliders).toHaveLength(10);
    expect(sliders[0]).toHaveAccessibleName('31 Hz gain');
    expect(sliders[9]).toHaveAccessibleName('16 kHz gain');
    expect(sliders[0]).toHaveAttribute('aria-valuetext', '0 dB');
    expect(sliders[0]).toHaveAttribute('min', '-12');
    expect(sliders[0]).toHaveAttribute('max', '12');
    expect(sliders[0]).toHaveAttribute('aria-orientation', 'vertical');
    expect(screen.getByRole('slider', { name: STRINGS.equalizer.preamp })).toHaveAttribute(
      'id',
      'eq-preamp-slider',
    );
  });

  it('changes a band with the native input and shows Custom', () => {
    const { store, setEq } = setup();
    const slider = bandSliders()[2] as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '5' } });
    expect(store.getState().settings.bands[2]).toBe(5);
    expect(bandSliders()[2]).toHaveAttribute('aria-valuetext', '+5 dB');
    expect(setEq).toHaveBeenLastCalledWith(store.getState().settings);
    const select = screen.getByRole('combobox', { name: STRINGS.equalizer.preset });
    expect(select).toHaveValue('Custom');
    expect(screen.getByRole('option', { name: STRINGS.equalizer.custom })).toBeDisabled();
  });

  it('uses 0.5 dB arrows, 3 dB pages and the clamp limits on Home and End', () => {
    const { store } = setup();
    const band = () => bandSliders()[4] as HTMLElement;
    fireEvent.keyDown(band(), { key: 'ArrowUp' });
    expect(store.getState().settings.bands[4]).toBe(0.5);
    fireEvent.keyDown(band(), { key: 'PageUp' });
    expect(store.getState().settings.bands[4]).toBe(3.5);
    fireEvent.keyDown(band(), { key: 'End' });
    expect(store.getState().settings.bands[4]).toBe(12);
    fireEvent.keyDown(band(), { key: 'Home' });
    expect(store.getState().settings.bands[4]).toBe(-12);
    expect(band()).toHaveAttribute('aria-valuetext', '-12 dB');
  });

  it('selects a preset', async () => {
    const { store } = setup();
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: STRINGS.equalizer.preset }),
      'Bass Boost',
    );
    expect(store.getState().settings.preset).toBe('Bass Boost');
    expect(bandSliders()[0]).toHaveAttribute('aria-valuetext', '+8 dB');
    expect(screen.queryByRole('option', { name: STRINGS.equalizer.custom })).toBeNull();
  });

  it('toggles bypass with the keyboard and keeps band values', async () => {
    const { store } = setup();
    await userEvent.selectOptions(
      screen.getByRole('combobox', { name: STRINGS.equalizer.preset }),
      'Rock',
    );
    const toggle = screen.getByRole('switch', { name: STRINGS.equalizer.bypass });
    expect(toggle).toHaveAttribute('id', 'eq-bypass-toggle');
    toggle.focus();
    await userEvent.keyboard(' ');
    expect(store.getState().settings.bypass).toBe(true);
    expect(toggle).toBeChecked();
    expect(bandSliders()[0]).toHaveAttribute('aria-valuetext', '+5 dB');
  });

  it('changes the preamp', () => {
    const { store } = setup();
    fireEvent.change(screen.getByRole('slider', { name: STRINGS.equalizer.preamp }), {
      target: { value: '-4' },
    });
    expect(store.getState().settings.preampDb).toBe(-4);
    expect(screen.getByRole('slider', { name: STRINGS.equalizer.preamp })).toHaveAttribute(
      'aria-valuetext',
      '-4 dB',
    );
  });

  it('renders knobs, a lever, a gain scale and a cycling preset button for a hardware skin', async () => {
    const { store } = setup(hardwareSkin());
    expect(
      document.querySelectorAll('[data-part="eq-band-slider-control"][data-indicator="line"]'),
    ).toHaveLength(10);
    expect(screen.getByRole('switch', { name: STRINGS.equalizer.bypass })).toHaveAttribute(
      'data-kind',
      'lever',
    );
    expect(document.querySelector('[data-part="eq-scale"]')).not.toBeNull();
    expect(document.querySelector('[data-part="eq-band-gain"]')).toBeNull();
    // Preamp comes after the bands in this arrangement.
    const board = document.querySelector('[data-part="eq-board"]');
    expect(board?.lastElementChild).toHaveAttribute('data-part', 'eq-preamp');
    const cycle = screen.getByRole('button', { name: STRINGS.equalizer.presetCycle('Flat') });
    await userEvent.click(cycle);
    expect(store.getState().settings.preset).toBe('Rock');
    fireEvent.change(bandSliders()[0] as HTMLElement, { target: { value: '2' } });
    expect(
      screen.getByRole('button', { name: STRINGS.equalizer.presetCycle(STRINGS.equalizer.custom) }),
    ).toBeInTheDocument();
  });
});
