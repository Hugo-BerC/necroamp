import { describe, expect, it } from 'vitest';
import { classifyRun } from './actions';
import { GITHUB_ERROR_CODES, GITHUB_ERROR_MESSAGES, createGithubError } from './errors';
import { authStateSchema } from './auth';
import {
  githubCancelRequestSchema,
  githubListDirRequestSchema,
  githubOpenExternalRequestSchema,
  githubSearchReposRequestSchema,
  githubStateSchema,
} from './requests';
import { EMPTY_RATE_LIMIT_STATE } from './rate-limit';

const id = '3f2b8c1e-6a4d-4b7e-9d21-0a1b2c3d4e5f';

describe('classifyRun', () => {
  it.each([
    ['queued', null, 'queued'],
    ['waiting', null, 'queued'],
    ['in_progress', null, 'inProgress'],
    ['completed', 'success', 'success'],
    ['completed', 'failure', 'failure'],
    ['completed', 'timed_out', 'failure'],
    ['completed', 'cancelled', 'cancelled'],
    ['completed', 'skipped', 'other'],
    ['completed', null, 'other'],
    [null, null, 'other'],
    ['unknown', 'success', 'other'],
  ] as const)('%s + %s -> %s', (status, conclusion, expected) => {
    expect(classifyRun(status, conclusion)).toBe(expected);
  });
});

describe('error contract', () => {
  it('has a fixed message for every code and no upstream text', () => {
    for (const code of GITHUB_ERROR_CODES) {
      expect(GITHUB_ERROR_MESSAGES[code].length).toBeGreaterThan(0);
    }
    expect(createGithubError('RATE_LIMITED', 5)).toEqual({
      code: 'RATE_LIMITED',
      message: GITHUB_ERROR_MESSAGES.RATE_LIMITED,
      retryAt: 5,
    });
  });
});

describe('request schemas', () => {
  it('accepts structured requests and rejects extra or invalid fields', () => {
    const ok = [{ requestId: id, owner: 'octocat', repo: 'hello', ref: 'main', path: 'src' }];
    expect(githubListDirRequestSchema.safeParse(ok).success).toBe(true);
    expect(githubListDirRequestSchema.safeParse([{ ...ok[0], path: '../x' }]).success).toBe(false);
    expect(githubListDirRequestSchema.safeParse([{ ...ok[0], token: 'x' }]).success).toBe(false);
    expect(githubListDirRequestSchema.safeParse([{ ...ok[0], requestId: 'nope' }]).success).toBe(
      false,
    );
    expect(githubListDirRequestSchema.safeParse([]).success).toBe(false);
  });

  it('bounds search query and page', () => {
    const base = { requestId: id, query: 'necroamp', page: 1 };
    expect(githubSearchReposRequestSchema.safeParse([base]).success).toBe(true);
    expect(
      githubSearchReposRequestSchema.safeParse([{ ...base, query: 'x'.repeat(257) }]).success,
    ).toBe(false);
    expect(githubSearchReposRequestSchema.safeParse([{ ...base, query: '   ' }]).success).toBe(
      false,
    );
    expect(githubSearchReposRequestSchema.safeParse([{ ...base, page: 6 }]).success).toBe(false);
    expect(githubSearchReposRequestSchema.safeParse([{ ...base, page: 0 }]).success).toBe(false);
  });

  it('allows only https urls without userinfo for open-external', () => {
    const parse = (value: unknown) => githubOpenExternalRequestSchema.safeParse([value]).success;
    expect(parse({ kind: 'url', url: 'https://github.com/a/b' })).toBe(true);
    expect(parse({ kind: 'url', url: 'http://github.com/a/b' })).toBe(false);
    expect(parse({ kind: 'url', url: 'javascript:alert(1)' })).toBe(false);
    expect(parse({ kind: 'url', url: 'https://user:pw@github.com/' })).toBe(false);
    expect(parse({ kind: 'url', url: 'file:///etc/passwd' })).toBe(false);
    expect(parse({ kind: 'run', owner: 'a', repo: 'b', runId: 1 })).toBe(true);
  });

  it('requires a uuid to cancel', () => {
    expect(githubCancelRequestSchema.safeParse([{ requestId: id }]).success).toBe(true);
    expect(githubCancelRequestSchema.safeParse([{ requestId: '1' }]).success).toBe(false);
  });
});

describe('state contract', () => {
  it('has no field that could carry a token', () => {
    expect(
      githubStateSchema.safeParse({
        auth: { status: 'signedIn', login: 'octocat', persistence: 'secure' },
        rateLimit: EMPTY_RATE_LIMIT_STATE,
        online: true,
      }).success,
    ).toBe(true);
    expect(
      authStateSchema.safeParse({
        status: 'signedIn',
        login: 'octocat',
        persistence: 'secure',
        token: 'x',
      }).success,
    ).toBe(false);
    expect(
      authStateSchema.safeParse({
        status: 'pending',
        prompt: {
          userCode: 'ABCD-1234',
          verificationUri: 'https://evil.example/login/device',
          expiresAt: 1,
          intervalSeconds: 5,
        },
      }).success,
    ).toBe(false);
  });
});
