import { describe, expect, it } from 'vitest';
import { CLIENT_ID_ENV, clientIdEnv, resolveClientId } from './config';

describe('clientIdEnv', () => {
  const env = { [CLIENT_ID_ENV]: 'Iv1.abcdef123', OTHER: 'x' };
  it('ignores the variable when packaged', () => {
    expect(clientIdEnv(env, true)).toEqual({});
    expect(resolveClientId(clientIdEnv(env, true), '')).toBeNull();
  });
  it('honors only the client ID variable when unpackaged', () => {
    expect(clientIdEnv(env, false)).toEqual({ [CLIENT_ID_ENV]: 'Iv1.abcdef123' });
    expect(resolveClientId(clientIdEnv(env, false), '')).toBe('Iv1.abcdef123');
  });
  it('resolves to null when packaged and the built-in constant is empty', () => {
    expect(resolveClientId(clientIdEnv(env, true))).toBeNull();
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
