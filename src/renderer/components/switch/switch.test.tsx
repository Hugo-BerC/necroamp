import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SwitchStyleDef } from '@renderer/components/skin-types';
import { Switch } from './switch';

const STYLE: SwitchStyleDef = {
  kind: 'lever',
  width: 40,
  height: 32,
  ledColor: 'warning',
  label: 'below',
};

describe('Switch', () => {
  it('is a labelled switch toggled with Space and Enter', async () => {
    const onChange = vi.fn();
    render(
      <Switch
        id="bypass"
        look={STYLE}
        assetUrls={{}}
        label="Bypass"
        checked={false}
        onChange={onChange}
      />,
    );
    const control = screen.getByRole('switch', { name: 'Bypass' });
    expect(control).toHaveAttribute('aria-checked', 'false');
    expect(control).toHaveAttribute('data-kind', 'lever');
    control.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{Enter}');
    expect(onChange.mock.calls).toEqual([[true], [true]]);
  });

  it('reports the checked state and works without an id', async () => {
    const onChange = vi.fn();
    render(<Switch look={STYLE} assetUrls={{}} label="Power" checked onChange={onChange} />);
    const control = screen.getByRole('switch', { name: 'Power' });
    expect(control).toBeChecked();
    await userEvent.click(control);
    expect(onChange).toHaveBeenCalledWith(false);
  });
});
