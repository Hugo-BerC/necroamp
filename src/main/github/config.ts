/**
 * NecroGit configuration (ADR 0012 item 1). The GitHub App client ID is public and optional. No
 * client secret, private key or webhook secret is read or accepted anywhere.
 */
import { CLIENT_ID_PATTERN } from './client-id-build';

export const CLIENT_ID_ENV = 'NECROAMP_GITHUB_CLIENT_ID';

/**
 * Public client ID of the official NecroAmp GitHub App, injected at build time as
 * `__NECROAMP_GITHUB_CLIENT_ID__` (ADR 0018). Empty when the build had no value (local and
 * community builds: sign-in unavailable). A client ID is public by design and is still visible in
 * the shipped binary. Never put a client secret, private key or token here: none is used (ADR 0012).
 */
export const BUILT_IN_CLIENT_ID: string =
  typeof __NECROAMP_GITHUB_CLIENT_ID__ === 'string' ? __NECROAMP_GITHUB_CLIENT_ID__ : '';

/**
 * Environment visible to `resolveClientId` (NG-03, ADR 0017). A packaged build ignores
 * `NECROAMP_GITHUB_CLIENT_ID` so a launching process cannot point sign-in at another app.
 */
export function clientIdEnv(
  env: Readonly<Record<string, string | undefined>>,
  isPackaged: boolean,
): Readonly<Record<string, string | undefined>> {
  return isPackaged ? {} : { [CLIENT_ID_ENV]: env[CLIENT_ID_ENV] };
}

/** Returns a well-formed client ID or `null` (sign-in unavailable, browsing unaffected). */
export function resolveClientId(
  env: Readonly<Record<string, string | undefined>>,
  builtIn: string = BUILT_IN_CLIENT_ID,
): string | null {
  for (const candidate of [env[CLIENT_ID_ENV], builtIn]) {
    const value = candidate?.trim();
    if (value !== undefined && CLIENT_ID_PATTERN.test(value)) return value;
  }
  return null;
}
