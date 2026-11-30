import type { HighlighterCore, LanguageInput } from 'shiki/core';
import type { HighlightLanguage, LanguageId } from './language';

/**
 * Syntax highlighting with Shiki (MIT). Output is token data, never an HTML string, so the viewer
 * renders React text nodes only. Grammars are loaded on demand from the app bundle (no network).
 * The JavaScript regex engine is used, so no WebAssembly is needed under the CSP.
 */
export type TokenKind =
  | 'constant'
  | 'string'
  | 'comment'
  | 'keyword'
  | 'parameter'
  | 'function'
  | 'string-expression'
  | 'punctuation'
  | 'link';

export interface HighlightToken {
  readonly text: string;
  /** `null` is the default foreground color. */
  readonly kind: TokenKind | null;
}

export type HighlightedLine = readonly HighlightToken[];

/** Above these bounds the viewer shows plain text, so a large file never stalls the UI. */
export const MAX_HIGHLIGHT_CHARS = 200_000;
export const MAX_HIGHLIGHT_LINES = 5_000;
const TOKENIZE_TIME_LIMIT_MS = 500;

const THEME_NAME = 'necroamp-css';
const VARIABLE_PREFIX = '--na-code-';
const TOKEN_KINDS: ReadonlySet<string> = new Set<TokenKind>([
  'constant',
  'string',
  'comment',
  'keyword',
  'parameter',
  'function',
  'string-expression',
  'punctuation',
  'link',
]);
const COLOR_PATTERN = /^var\(--na-code-token-([a-z-]+)\)$/;

const GRAMMARS: Readonly<Record<HighlightLanguage, () => LanguageInput>> = {
  bash: () => import('shiki/langs/bash.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  diff: () => import('shiki/langs/diff.mjs'),
  dockerfile: () => import('shiki/langs/dockerfile.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  ini: () => import('shiki/langs/ini.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  lua: () => import('shiki/langs/lua.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  powershell: () => import('shiki/langs/powershell.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  scss: () => import('shiki/langs/scss.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
};

/** Splits text into lines. A trailing line break does not add an empty last line. */
export function splitLines(text: string): readonly string[] {
  const lines = text.split(/\r\n|\r|\n/);
  if (lines.length > 1 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/** Plain lines without highlighting. Used for unknown languages and as the failure fallback. */
export function plainLines(text: string): readonly HighlightedLine[] {
  return splitLines(text).map((line): HighlightedLine => [{ text: line, kind: null }]);
}

/** Maps a Shiki css-variables color such as `var(--na-code-token-keyword)` to a token kind. */
export function kindFromColor(color: string | undefined): TokenKind | null {
  if (color === undefined) return null;
  const match = COLOR_PATTERN.exec(color);
  const name = match?.[1];
  return name !== undefined && TOKEN_KINDS.has(name) ? (name as TokenKind) : null;
}

let highlighterPromise: Promise<HighlighterCore> | null = null;
const loadedLanguages = new Set<HighlightLanguage>();

async function getHighlighter(): Promise<HighlighterCore> {
  highlighterPromise ??= (async () => {
    const [{ createHighlighterCore, createCssVariablesTheme }, { createJavaScriptRegexEngine }] =
      await Promise.all([import('shiki/core'), import('shiki/engine/javascript')]);
    const theme = createCssVariablesTheme({
      name: THEME_NAME,
      variablePrefix: VARIABLE_PREFIX,
      variableDefaults: {},
      fontStyle: false,
    });
    return createHighlighterCore({
      themes: [theme],
      langs: [],
      engine: createJavaScriptRegexEngine(),
    });
  })();
  try {
    return await highlighterPromise;
  } catch (error) {
    highlighterPromise = null;
    throw error;
  }
}

/**
 * Highlights `text`. It never rejects: any failure, an unknown language or an over-bound input
 * returns plain lines.
 */
export async function highlightCode(
  text: string,
  language: LanguageId,
): Promise<readonly HighlightedLine[]> {
  if (language === 'text') return plainLines(text);
  if (text.length > MAX_HIGHLIGHT_CHARS) return plainLines(text);
  const lines = splitLines(text);
  if (lines.length > MAX_HIGHLIGHT_LINES) return plainLines(text);
  try {
    const highlighter = await getHighlighter();
    if (!loadedLanguages.has(language)) {
      await highlighter.loadLanguage(GRAMMARS[language]());
      loadedLanguages.add(language);
    }
    const tokens = highlighter.codeToTokensBase(lines.join('\n'), {
      lang: language,
      theme: THEME_NAME,
      tokenizeTimeLimit: TOKENIZE_TIME_LIMIT_MS,
    });
    return tokens.map((line): HighlightedLine =>
      line.map((token) => ({ text: token.content, kind: kindFromColor(token.color) })),
    );
  } catch {
    // The grammar or engine failed: show the text without colors.
    return plainLines(text);
  }
}
