import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SliderStyleDef } from '@renderer/components/skin-types';
import { Slider } from './slider';
import { fractionToValue, snapToRange, valueForKey, valueToFraction } from './slider-math';

const SPEC = { min: -12, max: 12, keyStep: 0.5, pageStep: 3 };

const VERTICAL: SliderStyleDef = {
  orientation: 'vertical',
  thickness: 8,
  fill: 'segmented',
  fillColor: 'accent',
  segments: 12,
  thumb: { shape: 'diamond', width: 16, height: 16 },
  ticks: true,
};

describe('slider math', () => {
  it('clamps, snaps and maps fractions', () => {
    expect(snapToRange(13, SPEC)).toBe(12);
    expect(snapToRange(-20, SPEC)).toBe(-12);
    expect(snapToRange(1.26, SPEC)).toBe(1.5);
    expect(snapToRange(Number.NaN, SPEC)).toBe(-12);
    expect(valueToFraction(0, SPEC)).toBe(0.5);
    expect(valueToFraction(5, { min: 1, max: 1 })).toBe(0);
    expect(fractionToValue(1, SPEC)).toBe(12);
    expect(fractionToValue(Number.NaN, SPEC)).toBe(-12);
  });

  it('maps keys to steps and ends', () => {
    expect(valueForKey('ArrowUp', 0, SPEC)).toBe(0.5);
    expect(valueForKey('ArrowRight', 0, SPEC)).toBe(0.5);
    expect(valueForKey('ArrowDown', 0, SPEC)).toBe(-0.5);
    expect(valueForKey('ArrowLeft', 0, SPEC)).toBe(-0.5);
    expect(valueForKey('PageUp', 0, SPEC)).toBe(3);
    expect(valueForKey('PageDown', 0, SPEC)).toBe(-3);
    expect(valueForKey('Home', 0, SPEC)).toBe(-12);
    expect(valueForKey('End', 0, SPEC)).toBe(12);
    expect(valueForKey('PageUp', 11, SPEC)).toBe(12);
    expect(valueForKey('a', 0, SPEC)).toBeNull();
  });
});

describe('Slider', () => {
  function setup(value = 0, disabled = false) {
    const onChange = vi.fn();
    render(
      <Slider
        id="band"
        look={VERTICAL}
        assetUrls={{}}
        label="31 Hz gain"
        value={value}
        valueText={`${String(value)} dB`}
        onChange={onChange}
        disabled={disabled}
        {...SPEC}
      />,
    );
    return { onChange, slider: screen.getByRole('slider', { name: '31 Hz gain' }) };
  }

  it('is a labelled native range with value text and orientation', () => {
    const { slider } = setup(3);
    expect(slider).toHaveAttribute('id', 'band');
    expect(slider).toHaveAttribute('min', '-12');
    expect(slider).toHaveAttribute('max', '12');
    expect(slider).toHaveAttribute('aria-valuetext', '3 dB');
    expect(slider).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('applies the contract key steps', () => {
    const { slider, onChange } = setup(0);
    fireEvent.keyDown(slider, { key: 'ArrowUp' });
    fireEvent.keyDown(slider, { key: 'PageDown' });
    fireEvent.keyDown(slider, { key: 'End' });
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([0.5, -3, 12, -12]);
    // Modified keys and other keys are left to the browser.
    fireEvent.keyDown(slider, { key: 'ArrowUp', ctrlKey: true });
    fireEvent.keyDown(slider, { key: 'x' });
    expect(onChange).toHaveBeenCalledTimes(4);
  });

  it('commits pointer and native input changes snapped to the range', () => {
    const { slider, onChange } = setup(0);
    fireEvent.change(slider, { target: { value: '4' } });
    expect(onChange).toHaveBeenLastCalledWith(4);
  });

  it('lights segments up to the value and draws ticks', () => {
    setup(12);
    const control = document.querySelector('[data-part="slider-control"]');
    expect(control?.querySelectorAll('[data-lit="true"]')).toHaveLength(12);
    expect(control).toHaveAttribute('data-thumb', 'diamond');
    expect((control as HTMLElement).style.getPropertyValue('--na-slider-pos')).toBe('1');
  });

  it('is disabled as a whole', () => {
    const { slider } = setup(0, true);
    expect(slider).toBeDisabled();
  });
});
