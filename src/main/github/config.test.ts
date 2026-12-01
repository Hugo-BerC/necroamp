import { describe, expect, it } from 'vitest';
import { BUILT_IN_CLIENT_ID, CLIENT_ID_ENV, clientIdEnv, resolveClientId } from './config';

describe('clientIdEnv', () => {
  const env = { [CLIENT_ID_ENV]: 'Iv1.abcdef123', OTHER: 'x' };
  it('ignores the variable when packaged', () => {
    expect(clientIdEnv(env, true)).toEqual({});
    expect(resolveClientId(clientIdEnv(env, true), '')).toBeNull();
  });
  it('cannot be redirected by the environment when packaged (NG-03)', () => {
    expect(resolveClientId(clientIdEnv(env, true))).toBe(BUILT_IN_CLIENT_ID);
    expect(resolveClientId(clientIdEnv(env, true))).not.toBe('Iv1.abcdef123');
  });
  it('honors only the client ID variable when unpackaged', () => {
    expect(clientIdEnv(env, false)).toEqual({ [CLIENT_ID_ENV]: 'Iv1.abcdef123' });
    expect(resolveClientId(clientIdEnv(env, false), '')).toBe('Iv1.abcdef123');
  });
  it('resolves to the committed NecroAmp GitHub App client ID when packaged', () => {
    expect(BUILT_IN_CLIENT_ID).toBe('Iv23lion6tLtCujLgv1X');
    expect(resolveClientId(clientIdEnv(env, true))).toBe('Iv23lion6tLtCujLgv1X');
    expect(resolveClientId({})).toBe('Iv23lion6tLtCujLgv1X');
  });
  it('falls back to the built-in ID when the unpackaged variable is malformed', () => {
    expect(resolveClientId(clientIdEnv({ [CLIENT_ID_ENV]: 'bad id' }, false))).toBe(
      BUILT_IN_CLIENT_ID,
    );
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
