/**
 * Production command-line switch guard (PK-1, ADR 0017). A packaged build rejects Chromium and
 * Node switches that open a debugging endpoint or switch off a sandbox, unless the build carries
 * the test-harness flag (see build-flags.ts). `--user-data-dir` is deliberately not listed (PK-2).
 */
export const FORBIDDEN_PACKAGED_SWITCHES: readonly string[] = [
  '--remote-debugging-port',
  '--remote-debugging-pipe',
  '--remote-debugging-address',
  '--remote-allow-origins',
  '--inspect',
  '--inspect-brk',
  '--inspect-port',
  '--inspect-publish-uid',
  '--js-flags',
  '--no-sandbox',
  '--disable-gpu-sandbox',
  '--disable-web-security',
  '--disable-site-isolation-trials',
  '--allow-file-access-from-files',
  '--load-extension',
];

export type SwitchPolicyResult =
  { readonly status: 'allowed' } | { readonly status: 'rejected'; readonly switches: string[] };

export interface SwitchPolicyInput {
  readonly argv: readonly unknown[];
  readonly isPackaged: boolean;
  readonly allowDebugSwitches: boolean;
}

const FORBIDDEN_SET: ReadonlySet<string> = new Set(FORBIDDEN_PACKAGED_SWITCHES);

/** Returns the lower-cased switch name of `--name` or `--name=value`, or null. */
function switchName(arg: unknown): string | null {
  if (typeof arg !== 'string' || !arg.startsWith('--')) return null;
  const eq = arg.indexOf('=');
  return (eq === -1 ? arg : arg.slice(0, eq)).toLowerCase();
}

/** Pure and total: never throws, whatever `argv` contains. Reports names only, never values. */
export function evaluateSwitchPolicy(input: SwitchPolicyInput): SwitchPolicyResult {
  if (!input.isPackaged || input.allowDebugSwitches) return { status: 'allowed' };
  const found = new Set<string>();
  try {
    for (const arg of input.argv) {
      if (arg === '--') break;
      const name = switchName(arg);
      if (name !== null && FORBIDDEN_SET.has(name)) found.add(name);
    }
  } catch {
    // Hostile iterable: fail closed.
    return { status: 'rejected', switches: ['<unreadable-argv>'] };
  }
  return found.size === 0 ? { status: 'allowed' } : { status: 'rejected', switches: [...found] };
}
