import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppShell } from '@renderer/app/app-shell';
import { createAppInfoStore } from '@renderer/stores/app-info-store';

// R8 conformance of the visible shell against .kiro/specs/desktop-foundation/requirements.md.
// Defects 0002-0004 (docs/testing/defects/) are fixed, so these are normal tests. A test for a known
// open defect uses `it.fails` and must be switched to `it` in the same change as the fix.
async function shell() {
  const store = createAppInfoStore({
    getAppInfo: () =>
      Promise.resolve({
        ok: true as const,
        data: { name: 'NecroAmp', version: '1.0.0', platform: 'linux' as const },
      }),
  });
  render(<AppShell appInfoStore={store} />);
  await store.getState().load();
  return store;
}

// Skin Engine QA: the Foundation placeholders of R8 (inert transport, inert bands, GitHub and skin
// placeholder regions) were superseded by the Audio Engine and Skin Engine milestones. These tests
// assert the successor behaviour: the same controls now exist as real, named, interactive controls.
describe('R8 successor conformance (placeholders replaced by working controls)', () => {
  it('R8.4: Previous, Play, Stop and Next exist as named buttons and the empty state is announced', async () => {
    await shell();
    for (const name of ['Previous', 'Play', 'Stop', 'Next']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.getByText('No track loaded')).toBeInTheDocument();
  });
  it('R8.6: ten equalizer band sliders with frequency names, plus a preamp slider', async () => {
    await shell();
    for (const label of [
      '31 Hz gain',
      '62 Hz gain',
      '125 Hz gain',
      '250 Hz gain',
      '500 Hz gain',
      '1 kHz gain',
      '2 kHz gain',
      '4 kHz gain',
      '8 kHz gain',
      '16 kHz gain',
    ]) {
      expect(screen.getByRole('slider', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('slider', { name: 'Preamp' })).toBeInTheDocument();
  });
  it('R8.5: the playlist region contains a heading, an empty-state message and a list element', async () => {
    await shell();
    const playlist = within(screen.getByRole('region', { name: 'Playlist' }));
    expect(playlist.getByRole('heading')).toBeInTheDocument();
    expect(playlist.getByText(/empty/i)).toBeInTheDocument();
    expect(playlist.getByRole('list')).toBeInTheDocument();
  });
  it('R8.8: Foundation is the active skin and is identified on the root element', async () => {
    await shell();
    expect(document.querySelector('[data-part="skin-root"]')).toHaveAttribute(
      'data-skin',
      'foundation',
    );
  });
});
