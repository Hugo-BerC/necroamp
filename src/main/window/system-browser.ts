import { shell } from 'electron';

/**
 * The single `shell.openExternal` call site in the app (R6.5). Only
 * `createExternalLinkOpener` (external-link.ts) calls it, after it has checked the URL is a
 * plain `https:` URL and has confirmed non-GitHub hosts with the user.
 */
export function openInSystemBrowser(url: string): Promise<void> {
  // eslint-disable-next-line no-restricted-syntax -- the one allow-listed call site (R6.5).
  return shell.openExternal(url);
}
