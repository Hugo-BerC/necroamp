import { Lexer } from 'marked';
import { normalizeRepoPath } from '@shared/github';
import { languageFromFence, type LanguageId } from './language';

/**
 * Markdown to a small, inert tree. Repository content is untrusted (requirements R5.5):
 *  - Raw HTML, block or inline, is never interpreted. It becomes literal text.
 *  - Images are never loaded. The viewer shows the alt text.
 *  - Only `https:` links open outside the app, and only through the validated preload API.
 *  - Relative links stay inside the repository and never leave its root.
 * `marked` is used as a tokenizer only. Its HTML renderer is never called, so the output cannot
 * contain markup. The tree is rendered as React elements from a fixed element set.
 */
export type Inline =
  | { readonly type: 'text'; readonly text: string }
  | { readonly type: 'strong' | 'em' | 'del'; readonly children: readonly Inline[] }
  | { readonly type: 'code'; readonly text: string }
  | { readonly type: 'br' }
  | { readonly type: 'link'; readonly href: string; readonly children: readonly Inline[] }
  | { readonly type: 'image'; readonly alt: string; readonly href: string };

export type TableAlign = 'left' | 'center' | 'right' | null;

export interface ListItem {
  /** `null` for a normal item, otherwise the task-list checkbox state. */
  readonly checked: boolean | null;
  readonly blocks: readonly Block[];
}

export type Block =
  | {
      readonly type: 'heading';
      readonly depth: 1 | 2 | 3 | 4 | 5 | 6;
      readonly children: readonly Inline[];
    }
  | { readonly type: 'paragraph'; readonly children: readonly Inline[] }
  | { readonly type: 'code'; readonly language: LanguageId; readonly text: string }
  | {
      readonly type: 'list';
      readonly ordered: boolean;
      readonly start: number;
      readonly items: readonly ListItem[];
    }
  | { readonly type: 'quote'; readonly blocks: readonly Block[] }
  | { readonly type: 'rule' }
  | {
      readonly type: 'table';
      readonly align: readonly TableAlign[];
      readonly header: readonly (readonly Inline[])[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    };

export interface MarkdownDocument {
  readonly blocks: readonly Block[];
  /** `true` when the node bound was reached and the rest was dropped. */
  readonly truncated: boolean;
}

export const MAX_MARKDOWN_CHARS = 512 * 1024;
export const MAX_MARKDOWN_NODES = 20_000;
export const MAX_MARKDOWN_DEPTH = 12;
const MAX_TABLE_COLUMNS = 40;

/** The token fields this module reads. `marked` types its generic token with `any`. */
interface Tok {
  readonly type: string;
  readonly raw?: string;
  readonly text?: string;
  readonly tokens?: readonly Tok[];
  readonly depth?: number;
  readonly lang?: string;
  readonly href?: string;
  readonly ordered?: boolean;
  readonly start?: number | '';
  readonly items?: readonly Tok[];
  readonly task?: boolean;
  readonly checked?: boolean;
  readonly header?: readonly Tok[];
  readonly rows?: readonly (readonly Tok[])[];
  readonly align?: readonly (string | null)[];
}

interface Budget {
  nodes: number;
  truncated: boolean;
}

function spend(budget: Budget): boolean {
  if (budget.nodes >= MAX_MARKDOWN_NODES) {
    budget.truncated = true;
    return false;
  }
  budget.nodes += 1;
  return true;
}

/** Visible text of a token tree. Used where structure is dropped (depth bound, image alt). */
function plainText(tokens: readonly Tok[] | undefined, fallback: string | undefined): string {
  if (tokens === undefined || tokens.length === 0) return fallback ?? '';
  return tokens.map((token) => plainText(token.tokens, token.text ?? token.raw)).join('');
}

function inlines(tokens: readonly Tok[] | undefined, depth: number, budget: Budget): Inline[] {
  const out: Inline[] = [];
  for (const token of tokens ?? []) {
    if (!spend(budget)) break;
    if (depth >= MAX_MARKDOWN_DEPTH) {
      out.push({ type: 'text', text: plainText([token], token.raw) });
      continue;
    }
    switch (token.type) {
      case 'strong':
      case 'em':
      case 'del':
        out.push({ type: token.type, children: inlines(token.tokens, depth + 1, budget) });
        break;
      case 'codespan':
        out.push({ type: 'code', text: token.text ?? '' });
        break;
      case 'br':
        out.push({ type: 'br' });
        break;
      case 'link':
        out.push({
          type: 'link',
          href: token.href ?? '',
          children: inlines(token.tokens, depth + 1, budget),
        });
        break;
      case 'image':
        out.push({
          type: 'image',
          alt: plainText(token.tokens, token.text),
          href: token.href ?? '',
        });
        break;
      case 'html':
        // Raw inline HTML is shown as literal text, never parsed.
        out.push({ type: 'text', text: token.raw ?? token.text ?? '' });
        break;
      case 'escape':
      case 'text':
        if (token.tokens !== undefined && token.tokens.length > 0) {
          out.push(...inlines(token.tokens, depth + 1, budget));
        } else {
          out.push({ type: 'text', text: token.text ?? token.raw ?? '' });
        }
        break;
      default:
        out.push({ type: 'text', text: token.text ?? token.raw ?? '' });
    }
  }
  return out;
}

function tableAlign(value: string | null | undefined): TableAlign {
  return value === 'left' || value === 'center' || value === 'right' ? value : null;
}

function blocks(tokens: readonly Tok[] | undefined, depth: number, budget: Budget): Block[] {
  const out: Block[] = [];
  for (const token of tokens ?? []) {
    if (!spend(budget)) break;
    if (depth >= MAX_MARKDOWN_DEPTH) {
      out.push({ type: 'paragraph', children: [{ type: 'text', text: token.raw ?? '' }] });
      continue;
    }
    switch (token.type) {
      case 'space':
      case 'def':
        break;
      case 'heading': {
        const level = Math.min(6, Math.max(1, token.depth ?? 1)) as 1 | 2 | 3 | 4 | 5 | 6;
        out.push({ type: 'heading', depth: level, children: inlines(token.tokens, depth, budget) });
        break;
      }
      case 'paragraph':
        out.push({ type: 'paragraph', children: inlines(token.tokens, depth, budget) });
        break;
      case 'text':
        // A block-level text token appears inside tight list items.
        out.push({
          type: 'paragraph',
          children:
            token.tokens !== undefined
              ? inlines(token.tokens, depth, budget)
              : [{ type: 'text', text: token.text ?? token.raw ?? '' }],
        });
        break;
      case 'code':
        out.push({
          type: 'code',
          language: languageFromFence(token.lang),
          text: token.text ?? '',
        });
        break;
      case 'hr':
        out.push({ type: 'rule' });
        break;
      case 'blockquote':
        out.push({ type: 'quote', blocks: blocks(token.tokens, depth + 1, budget) });
        break;
      case 'list': {
        const items = (token.items ?? []).map((item): ListItem => {
          spend(budget);
          return {
            checked: item.task === true ? item.checked === true : null,
            blocks: blocks(item.tokens, depth + 1, budget),
          };
        });
        out.push({
          type: 'list',
          ordered: token.ordered === true,
          start: typeof token.start === 'number' ? token.start : 1,
          items,
        });
        break;
      }
      case 'table': {
        const header = (token.header ?? [])
          .slice(0, MAX_TABLE_COLUMNS)
          .map((cell) => inlines(cell.tokens, depth + 1, budget));
        const rows = (token.rows ?? []).map((row) =>
          row.slice(0, MAX_TABLE_COLUMNS).map((cell) => inlines(cell.tokens, depth + 1, budget)),
        );
        out.push({
          type: 'table',
          align: (token.align ?? []).slice(0, MAX_TABLE_COLUMNS).map(tableAlign),
          header,
          rows,
        });
        break;
      }
      case 'html':
        // Raw block HTML is shown as literal text, never parsed.
        out.push({
          type: 'code',
          language: 'text',
          text: (token.raw ?? token.text ?? '').replace(/\n+$/, ''),
        });
        break;
      default:
        out.push({ type: 'paragraph', children: [{ type: 'text', text: token.raw ?? '' }] });
    }
  }
  return out;
}

/** Parses Markdown into the inert tree. Never throws. Input over the bound is cut. */
export function parseMarkdown(source: string): MarkdownDocument {
  const bounded = source.length > MAX_MARKDOWN_CHARS ? source.slice(0, MAX_MARKDOWN_CHARS) : source;
  const budget: Budget = { nodes: 0, truncated: bounded.length < source.length };
  try {
    const tokens = Lexer.lex(bounded, { gfm: true, breaks: false }) as unknown as readonly Tok[];
    return { blocks: blocks(tokens, 0, budget), truncated: budget.truncated };
  } catch {
    // A tokenizer failure falls back to the literal text.
    return {
      blocks: [{ type: 'code', language: 'text', text: bounded }],
      truncated: budget.truncated,
    };
  }
}

export type LinkTarget =
  /** Opens outside the app, through the validated external-navigation policy. */
  | { readonly kind: 'external'; readonly url: string }
  /** A file in the same repository, opened in the viewer. */
  | { readonly kind: 'repo-file'; readonly path: string }
  /** A directory in the same repository, opened in the tree. */
  | { readonly kind: 'repo-dir'; readonly path: string }
  /** Anchors, other schemes and anything unsafe. Shown as text. */
  | { readonly kind: 'inert' };

const INERT: LinkTarget = { kind: 'inert' };
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/**
 * Classifies a Markdown link. Pure and total. `dir` is the repository directory of the document,
 * `''` for the root.
 */
export function classifyLink(href: string, dir: string): LinkTarget {
  const value = href.trim();
  if (value === '' || value.length > 2048 || value.startsWith('#')) return INERT;
  // eslint-disable-next-line no-control-regex -- the point is to reject control characters.
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return INERT;
  if (SCHEME.test(value) || value.startsWith('//')) {
    if (!/^https:\/\//i.test(value)) return INERT;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return INERT;
      return { kind: 'external', url: url.href };
    } catch {
      return INERT;
    }
  }
  const withoutSuffix = value.split(/[?#]/)[0] ?? '';
  if (withoutSuffix === '') return INERT;
  let decoded: string;
  try {
    decoded = decodeURIComponent(withoutSuffix);
  } catch {
    return INERT;
  }
  const lastPart = decoded.slice(decoded.lastIndexOf('/') + 1);
  const isDir = decoded.endsWith('/') || lastPart === '.' || lastPart === '..';
  const base = decoded.startsWith('/') ? [] : dir === '' ? [] : dir.split('/');
  const segments = [...base];
  for (const part of decoded.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (segments.length === 0) return INERT;
      segments.pop();
      continue;
    }
    segments.push(part);
  }
  const path = segments.join('/');
  const checked = normalizeRepoPath(path);
  if (!checked.ok) return INERT;
  if (path === '') return { kind: 'repo-dir', path: '' };
  return isDir ? { kind: 'repo-dir', path } : { kind: 'repo-file', path };
}
