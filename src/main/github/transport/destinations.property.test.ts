import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { API_HOST, LOGIN_HOST, checkDestination } from './destinations';

describe('checkDestination (property)', () => {
  it('is total and only allows https GitHub hosts without userinfo or port', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.string(), fc.webUrl(), fc.anything()),
        fc.oneof(fc.constantFrom('GET', 'POST', 'PUT', 'DELETE'), fc.anything()),
        (url, method) => {
          const decision = checkDestination(url, method);
          if (!decision.allowed) return;
          expect(decision.url.protocol).toBe('https:');
          expect([API_HOST, LOGIN_HOST]).toContain(decision.url.hostname);
          expect(decision.url.username).toBe('');
          expect(decision.url.password).toBe('');
          expect(decision.url.port).toBe('');
          expect(method).toBe(decision.kind === 'api' ? 'GET' : 'POST');
        },
      ),
      { numRuns: 500 },
    );
  });

  it('rejects every non-https scheme and foreign host', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('http', 'ftp', 'file', 'ws', 'data'),
        fc.constantFrom('api.github.com', 'github.com', 'example.com'),
        (scheme, host) => {
          expect(checkDestination(`${scheme}://${host}/user`, 'GET').allowed).toBe(false);
        },
      ),
    );
    fc.assert(
      fc.property(fc.domain(), (host) => {
        fc.pre(host !== API_HOST && host !== LOGIN_HOST);
        expect(checkDestination(`https://${host}/user`, 'GET').allowed).toBe(false);
      }),
    );
  });
});
