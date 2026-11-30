import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DisplayStyleDef } from '@renderer/components/skin-types';
import { TrackInfo, marqueeShift } from '@renderer/components/track-info';
import { Display } from './display';
import { isSevenSegmentText } from './seven-segment';

const SEGMENT: DisplayStyleDef = {
  kind: 'seven-segment',
  font: 'mono',
  fontSize: 20,
  color: 'displayText',
  glowRadius: 4,
  letterSpacing: 0.1,
  uppercase: false,
  scanlines: true,
};

describe('Display', () => {
  it('accepts only digits, colon, dash and space for seven segments', () => {
    expect(isSevenSegmentText('1:05')).toBe(true);
    expect(isSevenSegmentText('--:--')).toBe(true);
    expect(isSevenSegmentText('')).toBe(false);
    expect(isSevenSegmentText('1:0a')).toBe(false);
  });

  it('draws seven-segment glyphs and keeps the text for assistive technology', () => {
    render(<Display look={SEGMENT} text="1:05" part="elapsed" />);
    const display = document.querySelector('[data-part="elapsed"]');
    expect(display).toHaveAttribute('data-kind', 'seven-segment');
    expect(display?.querySelectorAll('svg[data-glyph="digit"]')).toHaveLength(3);
    expect(display?.querySelector('[data-part="seven-segment"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(display).toHaveTextContent('1:05');
  });

  it('falls back to plain text for other characters and supports an accessible text', () => {
    render(<Display look={SEGMENT} text="Rock" accessibleText="Preset Rock" />);
    const display = document.querySelector('[data-part="display"]');
    expect(display).toHaveAttribute('data-kind', 'text');
    expect(screen.getByText('Preset Rock')).toBeInTheDocument();
  });
});

describe('TrackInfo', () => {
  const labels = { group: 'Now playing', title: 'Title', artist: 'Artist', album: 'Album' };
  const info = SEGMENT;

  it('renders title, artist and album as a labelled description list', () => {
    render(
      <TrackInfo
        variant="plaque"
        display={{ ...info, kind: 'text' }}
        title="Song"
        artist="Band"
        album="Record"
        showAlbum
        labels={labels}
      />,
    );
    const group = screen.getByRole('group', { name: 'Now playing' });
    expect(group).toHaveAttribute('data-variant', 'plaque');
    expect(group.querySelector('[data-part="now-playing-title"] dd')).toHaveTextContent('Song');
    expect(group.querySelector('[data-part="now-playing-artist"] dd')).toHaveTextContent('Band');
    expect(group.querySelector('[data-part="now-playing-album"] dd')).toHaveTextContent('Record');
  });

  it('hides the album when the skin says so and wraps a marquee line', () => {
    render(
      <TrackInfo
        variant="marquee-line"
        display={{ ...info, kind: 'text' }}
        title="Song"
        artist="Band"
        album="Record"
        showAlbum={false}
        labels={labels}
      />,
    );
    expect(document.querySelector('[data-part="now-playing-album"]')).toBeNull();
    expect(screen.getByText('Song')).toBeInTheDocument();
  });

  it('scrolls a marquee only by its overflow', () => {
    expect(marqueeShift(300, 200)).toBe(100);
    expect(marqueeShift(100, 200)).toBe(0);
  });
});
