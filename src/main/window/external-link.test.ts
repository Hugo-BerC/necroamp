import { describe, expect, it, vi } from 'vitest';
import { createExternalLinkOpener, isGithubHostname, parseExternalUrl } from './external-link';

const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };

function setup(approve = true) {
  const openSystemBrowser = vi.fn(() => Promise.resolve());
  const confirmHost = vi.fn(() => Promise.resolve(approve));
  const open = createExternalLinkOpener({ openSystemBrowser, confirmHost, log });
  return { open, openSystemBrowser, confirmHost };
}

describe('parseExternalUrl', () => {
  it.each([
    'http://github.com/x',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'https://user:pw@github.com/',
    'https://github.com:8443/',
    'not a url',
    '',
    `https://github.com/${'a'.repeat(3000)}`,
  ])('rejects %s', (value) => {
    expect(parseExternalUrl(value)).toBeNull();
  });
  it('rejects non-strings', () => {
    expect(parseExternalUrl(undefined)).toBeNull();
    expect(parseExternalUrl(42)).toBeNull();
  });
  it('accepts a plain https URL', () => {
    expect(parseExternalUrl('https://github.com/octocat/hello')?.hostname).toBe('github.com');
  });
});

describe('isGithubHostname', () => {
  it('matches github.com and subdomains only', () => {
    expect(isGithubHostname('github.com')).toBe(true);
    expect(isGithubHostname('GitHub.com')).toBe(true);
    expect(isGithubHostname('docs.github.com')).toBe(true);
    expect(isGithubHostname('evilgithub.com')).toBe(false);
    expect(isGithubHostname('github.com.evil.example')).toBe(false);
  });
});

describe('createExternalLinkOpener', () => {
  it('opens a github.com URL without a prompt', async () => {
    const { open, openSystemBrowser, confirmHost } = setup();
    expect(await open({ url: 'https://github.com/o/r' })).toBe(true);
    expect(openSystemBrowser).toHaveBeenCalledWith('https://github.com/o/r');
    expect(confirmHost).not.toHaveBeenCalled();
  });

  it('ignores a forged isGithubHost flag and still confirms other hosts', async () => {
    const { open, openSystemBrowser, confirmHost } = setup(false);
    expect(await open({ url: 'https://evil.example/', isGithubHost: true })).toBe(false);
    expect(confirmHost).toHaveBeenCalledWith('evil.example');
    expect(openSystemBrowser).not.toHaveBeenCalled();
  });

  it('opens other hosts only after approval', async () => {
    const { open, openSystemBrowser } = setup(true);
    expect(await open({ url: 'https://example.org/page' })).toBe(true);
    expect(openSystemBrowser).toHaveBeenCalledTimes(1);
  });

  it('never opens a non-https URL', async () => {
    const { open, openSystemBrowser, confirmHost } = setup();
    expect(await open({ url: 'http://github.com/' })).toBe(false);
    expect(await open({ url: 'file:///C:/Windows' })).toBe(false);
    expect(openSystemBrowser).not.toHaveBeenCalled();
    expect(confirmHost).not.toHaveBeenCalled();
  });

  it('returns false when the system call fails', async () => {
    const openSystemBrowser = vi.fn(() => Promise.reject(new Error('nope')));
    const open = createExternalLinkOpener({
      openSystemBrowser,
      confirmHost: () => Promise.resolve(true),
      log,
    });
    expect(await open({ url: 'https://github.com/' })).toBe(false);
  });
});
