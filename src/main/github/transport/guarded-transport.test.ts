import { describe, expect, it, vi } from 'vitest';
import { createFakeFetch, hangingFetch } from '../__fixtures__/fake-fetch';
import { TransportError, createGuardedTransport, type HttpFetch } from './guarded-transport';

const limits = { maxBytes: 1024, timeoutMs: 1000 };

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    return error instanceof TransportError ? error.code : 'other';
  }
}

describe('guarded transport', () => {
  it('passes allowed requests with manual redirects and the abort signal', async () => {
    const fake = createFakeFetch(() => ({ body: { ok: 1 } }));
    const transport = createGuardedTransport({ fetch: fake.fetch });
    const response = await transport.fetchWith(limits)('https://api.github.com/repos/a/b', {
      method: 'GET',
      headers: { authorization: 'Bearer t' },
    });
    expect(await response.json()).toEqual({ ok: 1 });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.init.redirect).toBe('manual');
    expect(fake.calls[0]?.init.signal).toBeInstanceOf(AbortSignal);
  });

  it('blocks disallowed destinations without calling the network', async () => {
    const fake = createFakeFetch(() => ({ body: {} }));
    const transport = createGuardedTransport({ fetch: fake.fetch });
    const send = transport.fetchWith(limits);
    expect(await codeOf(send('https://evil.example/x', { method: 'GET' }))).toBe(
      'BLOCKED_DESTINATION',
    );
    expect(await codeOf(send('https://api.github.com/repos/a/b', { method: 'PUT' }))).toBe(
      'BLOCKED_DESTINATION',
    );
    expect(fake.calls).toHaveLength(0);
  });

  it('follows one allow-listed redirect and refuses others', async () => {
    const fake = createFakeFetch((url) =>
      url.pathname === '/repos/old/name'
        ? { status: 301, headers: { location: 'https://api.github.com/repositories/42' } }
        : url.pathname === '/repos/evil/redirect'
          ? { status: 302, headers: { location: 'https://evil.example/steal' } }
          : { body: { id: 42 } },
    );
    const transport = createGuardedTransport({ fetch: fake.fetch });
    const send = transport.fetchWith(limits);
    const ok = await send('https://api.github.com/repos/old/name', { method: 'GET' });
    expect(await ok.json()).toEqual({ id: 42 });
    expect(
      await codeOf(send('https://api.github.com/repos/evil/redirect', { method: 'GET' })),
    ).toBe('BLOCKED_DESTINATION');
  });

  it('refuses a redirect chain longer than one hop', async () => {
    const fake = createFakeFetch(() => ({
      status: 302,
      headers: { location: 'https://api.github.com/repos/a/loop' },
    }));
    const send = createGuardedTransport({ fetch: fake.fetch }).fetchWith(limits);
    expect(await codeOf(send('https://api.github.com/repos/a/loop', { method: 'GET' }))).toBe(
      'BLOCKED_DESTINATION',
    );
    expect(fake.calls).toHaveLength(2);
  });

  it('never forwards the authorization header outside api.github.com', async () => {
    const fake = createFakeFetch(() => ({ body: {} }));
    const transport = createGuardedTransport({ fetch: fake.fetch });
    await transport
      .fetchWith(limits)('https://github.com/login/device/code', {
        method: 'POST',
        headers: { Authorization: 'Bearer t', accept: 'application/json' },
        body: 'client_id=x',
      })
      .catch(() => undefined);
    expect(fake.calls[0]?.init.headers).toEqual({ accept: 'application/json' });
  });

  it('caps the body by content-length and by streamed size', async () => {
    const declared = createFakeFetch(() => ({
      body: 'x'.repeat(10),
      headers: { 'content-length': '999999' },
    }));
    const sendDeclared = createGuardedTransport({ fetch: declared.fetch }).fetchWith(limits);
    expect(await codeOf(sendDeclared('https://api.github.com/user', { method: 'GET' }))).toBe(
      'TOO_LARGE',
    );

    const streamed = createFakeFetch(() => ({ body: 'x'.repeat(2048) }));
    const sendStreamed = createGuardedTransport({ fetch: streamed.fetch }).fetchWith(limits);
    expect(await codeOf(sendStreamed('https://api.github.com/user', { method: 'GET' }))).toBe(
      'TOO_LARGE',
    );
  });

  it('maps network failures to OFFLINE and reports them', async () => {
    const onNetworkFailure = vi.fn();
    const fake = createFakeFetch(() => 'offline');
    const send = createGuardedTransport({ fetch: fake.fetch, onNetworkFailure }).fetchWith(limits);
    expect(await codeOf(send('https://api.github.com/user', { method: 'GET' }))).toBe('OFFLINE');
    expect(onNetworkFailure).toHaveBeenCalledWith('OFFLINE');
  });

  it('times out', async () => {
    vi.useFakeTimers();
    try {
      const send = createGuardedTransport({ fetch: hangingFetch }).fetchWith({
        maxBytes: 10,
        timeoutMs: 50,
      });
      const pending = codeOf(send('https://api.github.com/user', { method: 'GET' }));
      await vi.advanceTimersByTimeAsync(60);
      expect(await pending).toBe('TIMEOUT');
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels through the caller signal, also before sending', async () => {
    const send = createGuardedTransport({ fetch: hangingFetch }).fetchWith(limits);
    const controller = new AbortController();
    const pending = codeOf(
      send('https://api.github.com/user', { method: 'GET', signal: controller.signal }),
    );
    controller.abort();
    expect(await pending).toBe('CANCELLED');

    const spy = vi.fn<HttpFetch>();
    const sendSpy = createGuardedTransport({ fetch: spy }).fetchWith(limits);
    expect(
      await codeOf(
        sendSpy('https://api.github.com/user', { method: 'GET', signal: AbortSignal.abort() }),
      ),
    ).toBe('CANCELLED');
    expect(spy).not.toHaveBeenCalled();
  });

  it('observes every response for rate-limit accounting', async () => {
    const onResponse = vi.fn();
    const fake = createFakeFetch(() => ({ status: 404, body: { message: 'Not Found' } }));
    const send = createGuardedTransport({ fetch: fake.fetch, onResponse }).fetchWith(limits);
    const response = await send('https://api.github.com/repos/a/b', { method: 'GET' });
    expect(response.status).toBe(404);
    expect(onResponse).toHaveBeenCalledTimes(1);
  });

  it('posts form bodies for the device flow', async () => {
    const fake = createFakeFetch(() => ({ body: { device_code: 'd' } }));
    const transport = createGuardedTransport({ fetch: fake.fetch });
    const result = await transport.postForm(
      'https://github.com/login/device/code',
      { client_id: 'abc' },
      new AbortController().signal,
    );
    expect(result).toEqual({ status: 200, json: { device_code: 'd' } });
    expect(fake.calls[0]?.init.body).toBe('client_id=abc');
    expect(fake.calls[0]?.init.method).toBe('POST');
  });
});
