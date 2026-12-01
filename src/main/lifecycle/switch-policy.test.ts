import { describe, expect, it } from 'vitest';
import { FORBIDDEN_PACKAGED_SWITCHES, evaluateSwitchPolicy } from './switch-policy';

const packaged = { isPackaged: true, allowDebugSwitches: false };

describe('evaluateSwitchPolicy', () => {
  it('rejects a forbidden switch with and without a value when packaged', () => {
    expect(evaluateSwitchPolicy({ argv: ['--remote-debugging-port=0'], ...packaged })).toEqual({
      status: 'rejected',
      switches: ['--remote-debugging-port'],
    });
    expect(evaluateSwitchPolicy({ argv: ['--inspect'], ...packaged }).status).toBe('rejected');
  });

  it('matches the switch name case-insensitively and reports names only', () => {
    expect(evaluateSwitchPolicy({ argv: ['--No-Sandbox'], ...packaged })).toEqual({
      status: 'rejected',
      switches: ['--no-sandbox'],
    });
    const result = evaluateSwitchPolicy({ argv: ['--js-flags=--secret-value'], ...packaged });
    expect(JSON.stringify(result)).not.toContain('secret-value');
  });

  it('rejects the single-dash and slash prefix forms of every forbidden switch (SEC-RC-01)', () => {
    for (const name of FORBIDDEN_PACKAGED_SWITCHES) {
      const bare = name.slice(2);
      for (const arg of [`-${bare}`, `/${bare}=0`, `-${bare.toUpperCase()}=x`]) {
        expect(evaluateSwitchPolicy({ argv: [arg], ...packaged })).toEqual({
          status: 'rejected',
          switches: [name],
        });
      }
    }
  });
  it('ignores everything after a bare double dash', () => {
    expect(evaluateSwitchPolicy({ argv: ['--', '--inspect'], ...packaged }).status).toBe('allowed');
  });

  it('allows benign arguments, including --user-data-dir (PK-2)', () => {
    expect(
      evaluateSwitchPolicy({
        argv: ['--user-data-dir=C:\\x', 'song.mp3', '--inspectfoo'],
        ...packaged,
      }).status,
    ).toBe('allowed');
  });

  it('allows every switch when unpackaged or when the harness flag is set', () => {
    const argv = [...FORBIDDEN_PACKAGED_SWITCHES];
    expect(
      evaluateSwitchPolicy({ argv, isPackaged: false, allowDebugSwitches: false }).status,
    ).toBe('allowed');
    expect(evaluateSwitchPolicy({ argv, isPackaged: true, allowDebugSwitches: true }).status).toBe(
      'allowed',
    );
  });

  it('does not throw on non-string arguments', () => {
    expect(evaluateSwitchPolicy({ argv: [undefined, 1, null, {}], ...packaged }).status).toBe(
      'allowed',
    );
  });
});
