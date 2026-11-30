/** Segments of one digit on a 10 by 18 grid: a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle. */
const SEGMENT_RECTS = {
  a: { x: 1.5, y: 0, w: 7, h: 2 },
  b: { x: 8, y: 1.5, w: 2, h: 7 },
  c: { x: 8, y: 9.5, w: 2, h: 7 },
  d: { x: 1.5, y: 16, w: 7, h: 2 },
  e: { x: 0, y: 9.5, w: 2, h: 7 },
  f: { x: 0, y: 1.5, w: 2, h: 7 },
  g: { x: 1.5, y: 8, w: 7, h: 2 },
} as const;

type SegmentId = keyof typeof SEGMENT_RECTS;
const SEGMENT_IDS = Object.keys(SEGMENT_RECTS) as readonly SegmentId[];

const DIGIT_SEGMENTS: Readonly<Record<string, string>> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
};

/** True when every character can be drawn as a seven-segment glyph (digits, `:`, `-`, space). */
export function isSevenSegmentText(text: string): boolean {
  return text.length > 0 && [...text].every((char) => char === ':' || char in DIGIT_SEGMENTS);
}

export interface SevenSegmentProps {
  readonly text: string;
}

/** Decorative glyph row. The text alternative is rendered separately by `Display`. */
export function SevenSegment({ text }: SevenSegmentProps) {
  return (
    <span data-part="seven-segment" aria-hidden="true">
      {[...text].map((char, index) =>
        char === ':' ? (
          <svg key={index} viewBox="0 0 4 18" data-glyph="colon" focusable="false">
            <rect x="1" y="4" width="2" height="2" fill="currentColor" />
            <rect x="1" y="12" width="2" height="2" fill="currentColor" />
          </svg>
        ) : (
          <svg key={index} viewBox="0 0 10 18" data-glyph="digit" focusable="false">
            {SEGMENT_IDS.map((id) => {
              const lit = (DIGIT_SEGMENTS[char] ?? '').includes(id);
              const rect = SEGMENT_RECTS[id];
              return (
                <rect
                  key={id}
                  x={rect.x}
                  y={rect.y}
                  width={rect.w}
                  height={rect.h}
                  fill="currentColor"
                  opacity={lit ? 1 : 0.12}
                />
              );
            })}
          </svg>
        ),
      )}
    </span>
  );
}
