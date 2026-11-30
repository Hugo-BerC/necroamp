import type { Logger } from '../logging/logger';

/**
 * The only path to the system browser (tech.md "Block unexpected navigation", R6.5). It accepts
 * a URL that main already built or validated, re-validates it, and opens it only if it is a plain
 * `https:` URL. Hosts outside `github.com` need an explicit user confirmation first.
 *
 * `openSystemBrowser` is injected so this module is testable and so the Electron call exists in one
 * place only (`src/main/index.ts`).
 */
export interface ExternalLinkTarget {
  readonly url: string;
  /** Advisory only. The opener derives the host class itself. */
  readonly isGithubHost?: boolean;
}

export interface ExternalLinkDeps {
  readonly openSystemBrowser: (url: string) => Promise<void>;
  /** Shows a native confirm dialog naming the host. Resolves `true` only on explicit approval. */
  readonly confirmHost: (host: string) => Promise<boolean>;
  readonly log: Logger;
}

const MAX_URL_LENGTH = 2048;

/** Returns the normalized URL when it is a plain `https:` URL, otherwise `null`. */
export function parseExternalUrl(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_URL_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (url.username !== '' || url.password !== '') return null;
  if (url.hostname === '' || url.port !== '') return null;
  return url;
}

export function isGithubHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'github.com' || host.endsWith('.github.com');
}

export function createExternalLinkOpener(
  deps: ExternalLinkDeps,
): (target: ExternalLinkTarget) => Promise<boolean> {
  return async (target) => {
    const url = parseExternalUrl(target.url);
    if (url === null) {
      deps.log.warn('external.blocked', { reason: 'scheme-or-shape' });
      return false;
    }
    try {
      if (!isGithubHostname(url.hostname)) {
        const approved = await deps.confirmHost(url.hostname);
        if (!approved) return false;
      }
      await deps.openSystemBrowser(url.href);
      return true;
    } catch {
      deps.log.warn('external.open_failed');
      return false;
    }
  };
}
