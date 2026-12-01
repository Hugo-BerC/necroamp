import type { PlatformPath } from 'node:path';

/**
 * Test-harness build flag (PK-1, ADR 0017). The harness build differs from the shipped build by
 * one `package.json` field inside `app.asar`. The field is read from the integrity-checked
 * archive, never from argv or the environment, so a local attacker cannot forge it.
 */
export const HARNESS_FLAG_FIELD = 'necroampTestHarness';

export function readHarnessFlag(
  readFileSync: (path: string, encoding: 'utf8') => string,
  appPath: string,
  pathApi: Pick<PlatformPath, 'join'>,
): boolean {
  try {
    const parsed: unknown = JSON.parse(readFileSync(pathApi.join(appPath, 'package.json'), 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) return false;
    return (parsed as Record<string, unknown>)[HARNESS_FLAG_FIELD] === true;
  } catch {
    return false;
  }
}
