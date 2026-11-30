import { z } from 'zod';
import { GITHUB_LIMITS } from './limits';

/** GitHub account and organization names: alphanumeric and single hyphens, up to 39 characters. */
export const ownerSchema = z
  .string()
  .min(1)
  .max(GITHUB_LIMITS.maxOwnerLength)
  .regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/);

/** Repository names: letters, digits, `.`, `_` and `-`. `.` and `..` are not names. */
export const repoNameSchema = z
  .string()
  .min(1)
  .max(GITHUB_LIMITS.maxRepoLength)
  .regex(/^[A-Za-z0-9._-]+$/)
  .refine((value) => value !== '.' && value !== '..');

// Characters git forbids in ref names, plus every control character and space.
// eslint-disable-next-line no-control-regex -- the point is to reject control characters.
const FORBIDDEN_REF_CHARS = /[\u0000-\u0020\u007f~^:?*[\\]/;

/** Branch, tag or commit ref. Sent only as an encoded query value, never as a path. */
export const refSchema = z
  .string()
  .min(1)
  .max(GITHUB_LIMITS.maxRefLength)
  .refine(
    (value) =>
      !FORBIDDEN_REF_CHARS.test(value) &&
      !value.includes('..') &&
      !value.includes('//') &&
      !value.includes('@{') &&
      !value.startsWith('/') &&
      !value.startsWith('-') &&
      !value.endsWith('/') &&
      !value.endsWith('.') &&
      !value.endsWith('.lock') &&
      value !== '@',
  );

export type RepoPathResult =
  | { readonly ok: true; readonly path: string; readonly segments: readonly string[] }
  | { readonly ok: false };

const INVALID: RepoPathResult = { ok: false };

// eslint-disable-next-line no-control-regex -- the point is to reject control characters.
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function decodesToDot(segment: string): boolean {
  if (!segment.includes('%')) return false;
  try {
    const decoded = decodeURIComponent(segment);
    return decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\');
  } catch {
    // A malformed escape is never a legitimate repository path.
    return true;
  }
}

/**
 * Validates a repository-relative path. The empty string is the repository root. A path is
 * rejected when it is absolute, has an empty, `.` or `..` segment (also percent-encoded), contains
 * a NUL, other control character or backslash, or exceeds the length and depth bounds. It never
 * throws and never rewrites the input, so a caller cannot be handed a path different from the one
 * that was validated.
 */
export function normalizeRepoPath(input: unknown): RepoPathResult {
  if (typeof input !== 'string') return INVALID;
  if (input === '') return { ok: true, path: '', segments: [] };
  if (input.length > GITHUB_LIMITS.maxPathLength) return INVALID;
  if (input.startsWith('/') || input.includes('\\') || CONTROL_CHARS.test(input)) return INVALID;
  const segments = input.split('/');
  if (segments.length > GITHUB_LIMITS.maxPathSegments) return INVALID;
  for (const segment of segments) {
    if (segment === '' || segment === '.' || segment === '..') return INVALID;
    if (segment.length > GITHUB_LIMITS.maxSegmentLength) return INVALID;
    if (decodesToDot(segment)) return INVALID;
  }
  return { ok: true, path: input, segments };
}

export const repoPathSchema = z
  .string()
  .max(GITHUB_LIMITS.maxPathLength)
  .refine((value) => normalizeRepoPath(value).ok);

/** Parent directory of a validated path (`''` for the root). */
export function parentPath(path: string): string {
  const index = path.lastIndexOf('/');
  return index < 0 ? '' : path.slice(0, index);
}

export const searchQuerySchema = z.string().trim().min(1).max(GITHUB_LIMITS.maxQueryLength);

export const pageSchema = z.number().int().min(1).max(GITHUB_LIMITS.maxPages);
