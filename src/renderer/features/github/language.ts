/**
 * Language detection for the source viewer. Pure: it looks at the file name only and never at the
 * content. `text` means "no grammar", and the viewer then shows plain text.
 */
export const HIGHLIGHT_LANGUAGES = [
  'bash',
  'c',
  'cpp',
  'csharp',
  'css',
  'diff',
  'dockerfile',
  'go',
  'html',
  'ini',
  'java',
  'javascript',
  'json',
  'jsx',
  'kotlin',
  'lua',
  'markdown',
  'php',
  'powershell',
  'python',
  'ruby',
  'rust',
  'scss',
  'sql',
  'swift',
  'toml',
  'tsx',
  'typescript',
  'xml',
  'yaml',
] as const;

export type HighlightLanguage = (typeof HIGHLIGHT_LANGUAGES)[number];
export type LanguageId = HighlightLanguage | 'text';

const BY_EXTENSION: Readonly<Record<string, HighlightLanguage>> = {
  sh: 'bash',
  bash: 'bash',
  zsh: 'bash',
  c: 'c',
  h: 'c',
  cc: 'cpp',
  cpp: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  cs: 'csharp',
  css: 'css',
  diff: 'diff',
  patch: 'diff',
  go: 'go',
  html: 'html',
  htm: 'html',
  ini: 'ini',
  cfg: 'ini',
  java: 'java',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  json: 'json',
  jsonc: 'json',
  jsx: 'jsx',
  kt: 'kotlin',
  kts: 'kotlin',
  lua: 'lua',
  md: 'markdown',
  markdown: 'markdown',
  php: 'php',
  ps1: 'powershell',
  psm1: 'powershell',
  py: 'python',
  rb: 'ruby',
  rs: 'rust',
  scss: 'scss',
  sql: 'sql',
  swift: 'swift',
  toml: 'toml',
  tsx: 'tsx',
  ts: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  xml: 'xml',
  svg: 'xml',
  yml: 'yaml',
  yaml: 'yaml',
};

const BY_NAME: Readonly<Record<string, HighlightLanguage>> = {
  dockerfile: 'dockerfile',
  makefile: 'bash',
  '.bashrc': 'bash',
  '.zshrc': 'bash',
  '.gitignore': 'ini',
  '.editorconfig': 'ini',
  '.npmrc': 'ini',
};

/** Own-property lookup so names such as `constructor` never reach the prototype chain. */
function lookup<T>(table: Readonly<Record<string, T>>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

export function detectLanguage(fileName: string): LanguageId {
  const lower = fileName.toLowerCase();
  const byName = lookup(BY_NAME, lower);
  if (byName !== undefined) return byName;
  if (lower.startsWith('dockerfile.')) return 'dockerfile';
  const dot = lower.lastIndexOf('.');
  if (dot <= 0 && !lower.startsWith('.')) return 'text';
  const extension = dot < 0 ? '' : lower.slice(dot + 1);
  return lookup(BY_EXTENSION, extension) ?? 'text';
}

/** Maps a fenced-code info string (for example `ts` or `js`) to a language. */
export function languageFromFence(info: string | undefined): LanguageId {
  const word = (info ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (word === '') return 'text';
  if ((HIGHLIGHT_LANGUAGES as readonly string[]).includes(word)) {
    return word as HighlightLanguage;
  }
  return lookup(BY_EXTENSION, word) ?? (word === 'shell' || word === 'console' ? 'bash' : 'text');
}
