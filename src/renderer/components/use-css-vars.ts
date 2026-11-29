import { useLayoutEffect, useRef, type RefObject } from 'react';

export type CssVarMap = Readonly<Record<string, string | undefined>>;

/**
 * Writes CSS custom properties (and plain properties) onto an element through CSSOM
 * (`style.setProperty`). The lint rule `react/forbid-dom-props` bans the JSX `style` prop because
 * it can serialize to a style attribute. CSSOM writes are allowed by `style-src 'self'`.
 * Names that disappear from the map are removed again. Values must be built from validated data.
 */
export function useCssVars(ref: RefObject<HTMLElement | null>, vars: CssVarMap): void {
  const applied = useRef<ReadonlySet<string>>(new Set());
  const signature = Object.entries(vars)
    .map(([name, value]) => `${name}\u0000${value ?? ''}`)
    .join('\u0001');
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const next = new Set<string>();
    for (const [name, value] of Object.entries(vars)) {
      if (value !== undefined) {
        element.style.setProperty(name, value);
        next.add(name);
      }
    }
    for (const name of applied.current) {
      if (!next.has(name)) {
        element.style.removeProperty(name);
      }
    }
    applied.current = next;
    // `signature` captures every entry of `vars`; the object identity is deliberately ignored.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, signature]);
}
