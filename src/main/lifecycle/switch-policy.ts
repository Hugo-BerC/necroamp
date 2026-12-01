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
  '--ignore-certificate-errors',
  '--ignore-certificate-errors-spki-list',
  '--host-rules',
  '--host-resolver-rules',
  '--disable-setuid-sandbox',
  '--no-zygote',
  '--unsafely-treat-insecure-origin-as-secure',
  '--allow-running-insecure-content',
  '--renderer-cmd-prefix',
  '--utility-cmd-prefix',
  '--gpu-launcher',
  '--browser-subprocess-path',
  '--remote-debugging-targets',
];

export type SwitchPolicyResult =
  { readonly status: 'allowed' } | { readonly status: 'rejected'; readonly switches: string[] };

export interface SwitchPolicyInput {
  readonly argv: readonly unknown[];
  readonly isPackaged: boolean;
  readonly allowDebugSwitches: boolean;
}

const FORBIDDEN_SET: ReadonlySet<string> = new Set(FORBIDDEN_PACKAGED_SWITCHES);

/**
 * Returns the lower-cased canonical --name of a switch written `--name`, `-name` or `/name`,
 * with or without `=value`, or null. Chromium accepts the single-dash form on every platform and
 * the slash form on Windows, so all three are normalized (SEC-RC-01). The slash form is applied on
 * every platform to fail closed.
 */
function switchName(arg: unknown): string | null {
  if (typeof arg !== 'string') return null;
  const prefix = arg.startsWith('--') ? 2 : arg.startsWith('-') || arg.startsWith('/') ? 1 : 0;
  if (prefix === 0) return null;
  const eq = arg.indexOf('=');
  const bare = (eq === -1 ? arg : arg.slice(0, eq)).slice(prefix);
  return `--${bare.toLowerCase()}`;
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
