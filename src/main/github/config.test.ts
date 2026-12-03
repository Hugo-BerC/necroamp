import { describe, expect, it } from 'vitest';
import { BUILT_IN_CLIENT_ID, CLIENT_ID_ENV, clientIdEnv, resolveClientId } from './config';

describe('clientIdEnv', () => {
  const env = { [CLIENT_ID_ENV]: 'Iv1.abcdef123', OTHER: 'x' };
  it('ignores the variable when packaged', () => {
    expect(clientIdEnv(env, true)).toEqual({});
    expect(resolveClientId(clientIdEnv(env, true), '')).toBeNull();
  });
  it('cannot be redirected by the environment when packaged (NG-03)', () => {
    expect(resolveClientId(clientIdEnv(env, true), 'Iv23liBuiltIn')).toBe('Iv23liBuiltIn');
    expect(resolveClientId(clientIdEnv(env, true), 'Iv23liBuiltIn')).not.toBe('Iv1.abcdef123');
  });
  it('honors only the client ID variable when unpackaged', () => {
    expect(clientIdEnv(env, false)).toEqual({ [CLIENT_ID_ENV]: 'Iv1.abcdef123' });
    expect(resolveClientId(clientIdEnv(env, false), '')).toBe('Iv1.abcdef123');
  });
  it('has no built-in ID unless the build injected one (ADR 0018)', () => {
    expect(BUILT_IN_CLIENT_ID).toBe('');
    expect(resolveClientId(clientIdEnv(env, true))).toBeNull();
    expect(resolveClientId({})).toBeNull();
  });
  it('resolves to an injected built-in ID when packaged', () => {
    expect(resolveClientId(clientIdEnv(env, true), 'Iv23liBuiltIn')).toBe('Iv23liBuiltIn');
  });
  it('falls back to the built-in ID when the unpackaged variable is malformed', () => {
    expect(
      resolveClientId(clientIdEnv({ [CLIENT_ID_ENV]: 'bad id' }, false), 'Iv23liBuiltIn'),
    ).toBe('Iv23liBuiltIn');
  });
});

describe('resolveClientId', () => {
  it('prefers a well-formed environment value', () => {
    expect(resolveClientId({ [CLIENT_ID_ENV]: ' Iv1.abcdef123 ' }, '')).toBe('Iv1.abcdef123');
    expect(resolveClientId({}, 'Iv23liBuiltIn')).toBe('Iv23liBuiltIn');
  });
  it('returns null when nothing valid is configured', () => {
    expect(resolveClientId({}, '')).toBeNull();
    expect(resolveClientId({ [CLIENT_ID_ENV]: 'bad id with spaces' }, '')).toBeNull();
    expect(resolveClientId({ [CLIENT_ID_ENV]: 'x' }, '')).toBeNull();
  });
});
