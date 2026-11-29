import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { KnobStyleDef } from '@renderer/components/skin-types';
import { Knob, knobAngle } from './knob';

const URL_A = 'media://skin/11111111-1111-4111-8111-111111111111';
const STYLE: KnobStyleDef = {
  size: 56,
  capAsset: 'cap',
  indicator: 'line',
  indicatorColor: 'warning',
  sweepStart: -135,
  sweepEnd: 135,
  ticks: true,
};
const SPEC = { min: 0, max: 100, keyStep: 1, pageStep: 10 };

describe('Knob', () => {
  it('maps the value onto the sweep', () => {
    expect(knobAngle(0, SPEC, STYLE)).toBe(-135);
    expect(knobAngle(50, SPEC, STYLE)).toBe(0);
    expect(knobAngle(100, SPEC, STYLE)).toBe(135);
  });

  it('exposes the slider contract and rotates the cap art', () => {
    const onChange = vi.fn();
    render(
      <Knob
        id="vol"
        look={STYLE}
        assetUrls={{ cap: URL_A }}
        label="Volume"
        value={50}
        valueText="50%"
        onChange={onChange}
        {...SPEC}
      />,
    );
    const knob = screen.getByRole('slider', { name: 'Volume' });
    expect(knob).toHaveAttribute('aria-valuetext', '50%');
    const control = document.querySelector<HTMLElement>('[data-part="knob-control"]');
    expect(control?.style.getPropertyValue('--na-knob-angle')).toBe('0deg');
    expect(control?.style.getPropertyValue('--na-knob-cap')).toBe(`url("${URL_A}")`);
    expect(control?.querySelectorAll('span[class]').length).toBeGreaterThan(10);
    fireEvent.keyDown(knob, { key: 'ArrowUp' });
    fireEvent.keyDown(knob, { key: 'PageDown' });
    fireEvent.change(knob, { target: { value: '80' } });
    expect(onChange.mock.calls.map((call) => call[0])).toEqual([51, 40, 80]);
  });

  it('omits a cap URL that is not a skin asset URL', () => {
    render(
      <Knob
        look={STYLE}
        assetUrls={{ cap: 'file:///etc/passwd' }}
        label="Gain"
        value={0}
        onChange={() => undefined}
        disabled
        {...SPEC}
      />,
    );
    const control = document.querySelector<HTMLElement>('[data-part="knob-control"]');
    expect(control?.style.getPropertyValue('--na-knob-cap')).toBe('');
    expect(screen.getByRole('slider', { name: 'Gain' })).toBeDisabled();
  });
});
