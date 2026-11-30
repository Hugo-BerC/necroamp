import { skinToCssVariables, type ResolvedSkin } from '@shared/skins';

/** Font budget: a font that does not load within this time is skipped (contract section 11). */
export const FONT_LOAD_TIMEOUT_MS = 1000;

/**
 * Writes the skin's custom properties onto `root` through CSSOM (`style.setProperty`), and removes
 * names a previous skin set that the new one does not. Returns the applied names so the caller can
 * remove them later. Never uses `setAttribute('style', ...)`, so the CSP `style-src` stays strict.
 */
export function applySkinVariables(
  root: HTMLElement,
  skin: ResolvedSkin,
  previousNames: ReadonlySet<string>,
): ReadonlySet<string> {
  const vars = skinToCssVariables(skin.manifest, skin.assetUrls);
  const next = new Set<string>();
  for (const [name, value] of Object.entries(vars)) {
    root.style.setProperty(name, value);
    next.add(name);
  }
  for (const name of previousNames) {
    if (!next.has(name)) {
      root.style.removeProperty(name);
    }
  }
  return next;
}

export function clearSkinVariables(root: HTMLElement, names: ReadonlySet<string>): void {
  for (const name of names) {
    root.style.removeProperty(name);
  }
}

/** The subset of `FontFaceSet` the loader uses. Tests pass a fake. */
export interface FontHost {
  readonly add: (face: FontFace) => unknown;
  readonly delete: (face: FontFace) => unknown;
}

export interface FontFaceFactory {
  (family: string, source: string): FontFace;
}

const defaultFactory: FontFaceFactory = (family, source) => new FontFace(family, source);

/** Family names a manifest asks for: `na-skin-<id>-<assetKey>` with the asset URL. */
export function skinFontRequests(
  skin: ResolvedSkin,
): readonly { readonly family: string; readonly url: string }[] {
  const { manifest, assetUrls } = skin;
  const out: { family: string; url: string }[] = [];
  const seen = new Set<string>();
  for (const stack of [
    manifest.tokens.font.ui,
    manifest.tokens.font.mono,
    manifest.tokens.font.display,
  ]) {
    const key = stack.fontAsset;
    const url = key === undefined ? undefined : assetUrls[key];
    if (key === undefined || url === undefined || seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push({ family: `na-skin-${manifest.id}-${key}`, url });
  }
  return out;
}

/**
 * Loads the skin's fonts, never rejecting. Resolves after every font loaded or after the budget,
 * whichever is first. The returned `release` removes the faces again when the skin is replaced.
 */
export async function loadSkinFonts(
  skin: ResolvedSkin,
  host: FontHost | undefined = typeof document === 'undefined' ? undefined : document.fonts,
  factory: FontFaceFactory | undefined = typeof FontFace === 'undefined'
    ? undefined
    : defaultFactory,
  timeoutMs: number = FONT_LOAD_TIMEOUT_MS,
): Promise<{ readonly release: () => void }> {
  const requests = skinFontRequests(skin);
  if (requests.length === 0 || host === undefined || factory === undefined) {
    return { release: () => undefined };
  }
  const faces: FontFace[] = [];
  const loading = requests.map(async ({ family, url }) => {
    try {
      const face = factory(family, `url("${url}") format("woff2")`);
      await face.load();
      host.add(face);
      faces.push(face);
    } catch {
      // A font that fails to load leaves the fallback families in the stack.
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const budget = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  await Promise.race([Promise.all(loading).then(() => undefined), budget]);
  clearTimeout(timer);
  return {
    release: () => {
      for (const face of faces) {
        host.delete(face);
      }
    },
  };
}
