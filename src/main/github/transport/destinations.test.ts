import { describe, expect, it } from 'vitest';
import { checkDestination } from './destinations';

describe('checkDestination', () => {
  it.each([
    ['https://api.github.com/repos/a/b', 'GET'],
    ['https://api.github.com/repos/a/b/contents/x?ref=main', 'GET'],
    ['https://api.github.com/search/repositories?q=x', 'GET'],
    ['https://api.github.com/user', 'GET'],
    ['https://api.github.com/user/repos?page=1', 'GET'],
    ['https://github.com/login/device/code', 'POST'],
    ['https://github.com/login/oauth/access_token', 'POST'],
  ])('allows %s %s', (url, method) => {
    expect(checkDestination(url, method).allowed).toBe(true);
  });

  it.each([
    ['http://api.github.com/repos/a/b', 'GET'],
    ['https://api.github.com:8443/repos/a/b', 'GET'],
    ['https://user:pw@api.github.com/repos/a/b', 'GET'],
    ['https://api.github.com.evil.example/repos/a/b', 'GET'],
    ['https://evil.example/repos/a/b', 'GET'],
    ['https://raw.githubusercontent.com/a/b/main/x', 'GET'],
    ['https://api.github.com/repos/a/b', 'POST'],
    ['https://api.github.com/repos/a/b', 'DELETE'],
    ['https://api.github.com/repos/', 'GET'],
    ['https://api.github.com/users/a', 'GET'],
    ['https://api.github.com/orgs/a', 'GET'],
    ['https://api.github.com/graphql', 'GET'],
    ['https://github.com/login/device/code', 'GET'],
    ['https://github.com/login/device/code?x=1', 'POST'],
    ['https://github.com/a/b', 'POST'],
    ['https://github.com/login/oauth/authorize', 'POST'],
    ['not a url', 'GET'],
    ['file:///etc/passwd', 'GET'],
  ])('blocks %s %s', (url, method) => {
    expect(checkDestination(url, method).allowed).toBe(false);
  });

  it('never throws for non-string input', () => {
    expect(checkDestination(undefined, 'GET').allowed).toBe(false);
    expect(checkDestination('https://api.github.com/user', 7).allowed).toBe(false);
  });
});
