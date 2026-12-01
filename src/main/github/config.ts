/**
 * NecroGit configuration (ADR 0012 item 1). The GitHub App client ID is public and optional. No
 * client secret, private key or webhook secret is read or accepted anywhere.
 */
export const CLIENT_ID_ENV = 'NECROAMP_GITHUB_CLIENT_ID';

/**
 * Public client ID of the dedicated NecroAmp GitHub App (Device Authorization Flow, read-only
 * permissions). A client ID is public by design. Never put a client secret, private key or token
 * here: none is used (ADR 0012, ADR 0017).
 */
export const BUILT_IN_CLIENT_ID = 'Iv23lion6tLtCujLgv1X';

const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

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
