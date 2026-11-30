import { describe, expect, it, vi } from 'vitest';
import {
  GITHUB_NET_PARTITION,
  createSessionFetch,
  isEphemeralPartition,
} from './github-net-session';

describe('github net session', () => {
  it('uses an in-memory partition', () => {
    expect(isEphemeralPartition(GITHUB_NET_PARTITION)).toBe(true);
    expect(isEphemeralPartition('persist:necrogit')).toBe(false);
    expect(isEphemeralPartition('')).toBe(false);
  });

  it('forwards the request without cookies and with manual redirects', async () => {
    const fetch = vi.fn((_url: string, _init?: Record<string, unknown>) =>
      Promise.resolve(new Response('{}')),
    );
    const signal = new AbortController().signal;
    await createSessionFetch({ fetch })('https://api.github.com/x', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal,
    });
    expect(fetch).toHaveBeenCalledWith('https://api.github.com/x', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal,
      credentials: 'omit',
      bypassCustomProtocolHandlers: true,
    });
  });

  it('passes a body only when present', async () => {
    const fetch = vi.fn((_url: string, _init?: Record<string, unknown>) =>
      Promise.resolve(new Response('{}')),
    );
    const signal = new AbortController().signal;
    await createSessionFetch({ fetch })('https://github.com/login/device/code', {
      method: 'POST',
      headers: {},
      body: 'a=b',
      redirect: 'manual',
      signal,
    });
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ body: 'a=b' });
  });
});
