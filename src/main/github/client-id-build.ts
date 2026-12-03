/**
 * Pure build-time rules for the official GitHub App client ID (ADR 0018). Used by
 * `electron.vite.config.ts` and by `config.ts` so the build and the runtime agree on one pattern.
 * A client ID is a public identifier, not a secret. No function here ever returns or logs the
 * rejected input in a message.
 */
export const CLIENT_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;

export type ClientIdBuildResult =
  | { readonly ok: true; readonly value: string; readonly warning: string | null }
  | { readonly ok: false; readonly error: string };

/**
 * Decides the constant embedded in the main bundle. A missing value gives an empty constant (local
 * and community builds, sign-in unavailable) and fails only for an official release build (D3). A
 * malformed value always fails. Messages name the variable and the rule, never the value.
 */
export function resolveBuildClientId(
  raw: string | undefined,
  releaseBuild: boolean,
  variableName: string,
): ClientIdBuildResult {
  const value = raw?.trim() ?? '';
  if (value === '') {
    if (releaseBuild) {
      return {
        ok: false,
        error: `${variableName} is required for an official release build and is missing or empty.`,
      };
    }
    return {
      ok: true,
      value: '',
      warning: `${variableName} is not set: GitHub sign-in will be unavailable in this build.`,
    };
  }
  if (!CLIENT_ID_PATTERN.test(value)) {
    return {
      ok: false,
      error: `${variableName} is malformed: expected 8 to 64 characters from A-Z, a-z, 0-9, ".", "_" and "-".`,
    };
  }
  return { ok: true, value, warning: null };
}
