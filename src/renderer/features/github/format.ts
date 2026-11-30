/** Pure display helpers for NecroGit. No locale-dependent output, so tests are deterministic. */

const pad = (value: number): string => String(value).padStart(2, '0');

/** `YYYY-MM-DD HH:mm` in local time, or `unknown` text for an unparsable value. */
export function formatTimestamp(iso: string, unknown: string): string {
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return unknown;
  const date = new Date(time);
  return `${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** `1.5 KiB` style size. Negative and non-finite values give `0 B`. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB'] as const;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = unit === 0 ? String(Math.round(value)) : value.toFixed(value >= 10 ? 0 : 1);
  return `${text} ${units[unit] ?? 'B'}`;
}

/** `1.2k` style count for stars and forks. */
export function formatCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count < 1000) return String(Math.floor(count));
  if (count < 1_000_000)
    return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}k`.replace('.0k', 'k');
  return `${(count / 1_000_000).toFixed(1)}M`.replace('.0M', 'M');
}

/** Whole seconds until `retryAt`, never negative. */
export function secondsUntil(retryAt: number, now: number): number {
  return Math.max(0, Math.ceil((retryAt - now) / 1000));
}

/** `m:ss` countdown for the device-code expiry and rate-limit reset. */
export function formatCountdown(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${String(Math.floor(safe / 60))}:${pad(safe % 60)}`;
}
