import { skinManifestSchema, type ResolvedSkin, type SkinManifest } from '@shared/skins';

/**
 * Embedded Foundation skin: the neutral, asset-free fallback that is always available.
 *
 * Contract note: the contract places `FOUNDATION_SKIN` in `@shared/skins`. That module does not
 * export it yet and `src/shared` is not in the renderer write scope, so the renderer keeps this
 * copy. It is parsed by `skinManifestSchema` at module load and cannot drift from the schema
 * silently. When the shared constant lands, main and renderer should both import it.
 */
export const FOUNDATION_SKIN_ID = 'foundation';

const state = { brightness: 1, offsetY: 0, glow: 0 };
const hover = { brightness: 1.2, offsetY: 0, glow: 0 };
const pressed = { brightness: 0.85, offsetY: 1, glow: 0 };
const disabled = { brightness: 0.6, offsetY: 0, glow: 0 };
const checked = { brightness: 1.1, offsetY: 0, glow: 0.45 };

const button = (
  shape: 'rect' | 'rounded-rect' | 'circle',
  width: number,
  height: number,
  iconScale = 0.55,
) => ({
  shape,
  width,
  height,
  iconScale,
  states: { normal: state, hover, pressed, disabled, checked },
});

const slider = (orientation: 'horizontal' | 'vertical', thickness: number) => ({
  orientation,
  thickness,
  fill: 'solid' as const,
  fillColor: 'accent' as const,
  thumb:
    orientation === 'vertical'
      ? { shape: 'bar' as const, width: 18, height: 8 }
      : { shape: 'circle' as const, width: 14, height: 14 },
  ticks: false,
});

const display = (font: 'ui' | 'mono', fontSize: number, color: 'text' | 'textMuted' = 'text') => ({
  kind: 'text' as const,
  font,
  fontSize,
  color,
  glowRadius: 0,
  letterSpacing: 0,
  uppercase: false,
  scanlines: false,
});

const frame = (heading: 'visible' | 'visually-hidden', surface = 'panel') => ({
  surface,
  inset: 6,
  heading,
});

const RESPONSIVE_ROWS = [
  { kind: 'px', value: 52 },
  { kind: 'px', value: 52 },
  { kind: 'px', value: 36 },
  { kind: 'px', value: 156 },
  { kind: 'minmax', min: 120, maxFr: 1 },
  { kind: 'px', value: 22 },
];

const FOUNDATION_CANDIDATE = {
  schemaVersion: 1,
  id: FOUNDATION_SKIN_ID,
  name: 'Foundation',
  version: '1.1.0',
  author: 'NecroAmp',
  description: 'The neutral built-in skin. Always available as the fallback.',
  license: 'MIT',
  assets: {},
  icons: {},
  tokens: {
    color: {
      appBg: '#121417',
      surface: '#1a1d21',
      surfaceRaised: '#232830',
      surfaceInset: '#0d1012',
      borderSubtle: '#2c323b',
      borderControl: '#6b7482',
      text: '#e6e9ee',
      textMuted: '#9aa3ae',
      textDisabled: '#7a8391',
      accent: '#5cc8c0',
      onAccent: '#0d1012',
      focus: '#7fb4ff',
      danger: '#ff8a80',
      warning: '#f0c674',
      glow: '#5cc8c0',
      displayBg: '#0d1012',
      displayText: '#5cc8c0',
      rowAlt: '#171a1e',
      rowSelected: '#2c323b',
      onRowSelected: '#e6e9ee',
    },
    space: { s1: 2, s2: 4, s3: 8, s4: 12, s5: 16, s6: 24 },
    shape: {
      radius1: 2,
      radius2: 4,
      borderWidth: 1,
      focusRingWidth: 2,
      focusRingOffset: 2,
      controlSize: 36,
    },
    font: {
      size1: 11,
      size2: 12,
      size3: 14,
      size4: 20,
      ui: { families: ['Segoe UI', 'Roboto'], generic: 'system-ui' },
      mono: { families: ['Cascadia Mono', 'Consolas'], generic: 'monospace' },
      display: { families: ['Segoe UI', 'Roboto'], generic: 'system-ui' },
      displayTransform: 'none',
      displayTracking: 0,
    },
    motion: { durationFast: 100, durationSlow: 250 },
  },
  surfaces: {
    app: { color: '#121417', layers: [], shadow: 'none' },
    panel: { color: '#1a1d21', layers: [], radius: 4, shadow: 'none' },
    inset: { color: '#0d1012', layers: [], radius: 2, shadow: 'inset' },
    titlebar: { color: '#1a1d21', layers: [], shadow: 'none' },
  },
  controls: {
    buttons: {
      transport: button('rounded-rect', 38, 32),
      play: button('circle', 40, 40, 0.5),
      toolbar: button('rounded-rect', 28, 26),
      titlebar: button('rect', 40, 28, 0.45),
    },
    sliders: {
      seek: slider('horizontal', 6),
      volume: slider('horizontal', 6),
      band: slider('vertical', 6),
    },
    knobs: {},
    switches: {
      bypass: {
        kind: 'led-button',
        width: 56,
        height: 26,
        ledColor: 'accent',
        label: 'inline',
      },
    },
    displays: {
      time: display('mono', 13),
      info: display('ui', 14),
      status: display('ui', 12, 'textMuted'),
    },
  },
  layout: {
    variants: [
      {
        minWidth: 0,
        columns: [
          { kind: 'px', value: 104 },
          { kind: 'fr', value: 1 },
          { kind: 'px', value: 280 },
        ],
        rows: RESPONSIVE_ROWS,
        areas: [
          ['artwork', 'track-info', 'visualization'],
          ['artwork', 'transport', 'visualization'],
          ['seek', 'seek', 'volume'],
          ['equalizer', 'equalizer', 'equalizer'],
          ['playlist', 'playlist', 'playlist'],
          ['status', 'status', 'status'],
        ],
        gap: 6,
        padding: 8,
      },
      {
        minWidth: 1000,
        columns: [
          { kind: 'px', value: 112 },
          { kind: 'fr', value: 1 },
          { kind: 'px', value: 340 },
        ],
        rows: [
          { kind: 'px', value: 56 },
          { kind: 'px', value: 56 },
          { kind: 'px', value: 36 },
          { kind: 'minmax', min: 150, maxFr: 1 },
          { kind: 'px', value: 22 },
        ],
        areas: [
          ['artwork', 'track-info', 'visualization'],
          ['artwork', 'transport', 'visualization'],
          ['seek', 'seek', 'volume'],
          ['playlist', 'playlist', 'equalizer'],
          ['status', 'status', 'status'],
        ],
        gap: 8,
        padding: 10,
      },
    ],
    decor: [],
  },
  components: {
    regions: {
      'track-info': frame('visually-hidden'),
      artwork: frame('visually-hidden'),
      transport: frame('visually-hidden'),
      seek: frame('visually-hidden'),
      volume: frame('visually-hidden'),
      visualization: frame('visually-hidden', 'inset'),
      equalizer: frame('visible'),
      playlist: frame('visible'),
      status: frame('visually-hidden', 'app'),
    },
    transport: {
      arrangement: 'row',
      button: 'transport',
      playButton: 'play',
      toggleButton: 'toolbar',
      gap: 6,
    },
    seek: { control: 'seek', time: 'time', timePlacement: 'inline-end' },
    volume: { control: { kind: 'slider', style: 'volume' }, muteButton: 'toolbar' },
    trackInfo: { variant: 'stacked', display: 'info', showAlbum: true },
    artwork: { variant: 'plain' },
    equalizer: {
      arrangement: 'preamp-first',
      band: { kind: 'slider', style: 'band' },
      preamp: { kind: 'slider', style: 'band' },
      bypass: 'bypass',
      presets: 'select',
      showGainScale: false,
      showFrequencyLabels: true,
      showValues: true,
    },
    playlist: {
      rowVariant: 'compact',
      rowHeight: 24,
      columns: { index: true, duration: true, thumbnail: false },
      header: true,
      toolbarButton: 'toolbar',
      scrollbarWidth: 10,
    },
    status: { display: 'status' },
  },
  visualization: {
    defaultMode: 'spectrum',
    allowToggle: true,
    spectrum: {
      style: 'bars',
      bars: 32,
      barGap: 1,
      segmentHeight: 4,
      peakHold: false,
      mirror: false,
      stops: [
        { at: 0, color: 'accent' },
        { at: 1, color: 'text' },
      ],
    },
    waveform: { style: 'line', lineWidth: 1, color: 'accent', glowRadius: 0 },
    surface: 'inset',
    grid: false,
    scanlines: false,
    frameRate: 60,
  },
  window: {
    decoration: 'custom',
    minSize: { width: 800, height: 600 },
    preferredSize: { width: 1100, height: 720 },
    titleBar: {
      height: 32,
      surface: 'titlebar',
      align: 'start',
      controlsSide: 'end',
      buttonStyle: 'titlebar',
      menu: 'inline',
      titleVisible: true,
    },
    resizeGrip: false,
  },
};

export const FOUNDATION_SKIN: SkinManifest = skinManifestSchema.parse(FOUNDATION_CANDIDATE);

/** Foundation as a resolved skin: it declares no assets, so there are no asset URLs. */
export const FOUNDATION_RESOLVED: ResolvedSkin = Object.freeze({
  manifest: FOUNDATION_SKIN,
  assetUrls: Object.freeze({}),
});
