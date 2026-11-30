import { describe, expect, it } from 'vitest';
import { CLIENT_ID_ENV, resolveClientId } from './config';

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
