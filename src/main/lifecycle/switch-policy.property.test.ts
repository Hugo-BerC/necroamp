import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { FORBIDDEN_PACKAGED_SWITCHES, evaluateSwitchPolicy } from './switch-policy';

const forbidden = fc.constantFrom(...FORBIDDEN_PACKAGED_SWITCHES);
const caseMix = (s: string, flips: boolean[]): string =>
  [...s].map((c, i) => (flips[i % Math.max(flips.length, 1)] ? c.toUpperCase() : c)).join('');

describe('evaluateSwitchPolicy (properties)', () => {
  it('rejects every forbidden name in every form when packaged', () => {
    fc.assert(
      fc.property(
        forbidden,
        fc.option(fc.string(), { nil: undefined }),
        fc.array(fc.boolean(), { maxLength: 8 }),
        fc.array(fc.string().filter((s) => s !== '--')),
        fc.constantFrom('--', '-', '/'),
        (name, value, flips, noise, prefix) => {
          const arg =
            prefix + caseMix(name, flips).slice(2) + (value === undefined ? '' : `=${value}`);
          const result = evaluateSwitchPolicy({
            argv: [...noise.map((n) => `x${n}`), arg],
            isPackaged: true,
            allowDebugSwitches: false,
          });
          expect(result.status).toBe('rejected');
          if (result.status === 'rejected') expect(result.switches).toContain(name);
        },
      ),
    );
  });

  it('never rejects when unpackaged or when debug switches are allowed', () => {
    fc.assert(
      fc.property(fc.array(fc.oneof(forbidden, fc.string())), fc.boolean(), (argv, packaged) => {
        const a = evaluateSwitchPolicy({ argv, isPackaged: false, allowDebugSwitches: packaged });
        const b = evaluateSwitchPolicy({ argv, isPackaged: packaged, allowDebugSwitches: true });
        expect(a.status).toBe('allowed');
        expect(b.status).toBe('allowed');
      }),
    );
  });

  it('allows benign arguments', () => {
    fc.assert(
      fc.property(
        fc.array(fc.string().map((s) => `--user-data-dir=${s}`)),
        fc.array(fc.string().filter((s) => !s.startsWith('--'))),
        (a, b) => {
          expect(
            evaluateSwitchPolicy({
              argv: [...a, ...b],
              isPackaged: true,
              allowDebugSwitches: false,
            }).status,
          ).toBe('allowed');
        },
      ),
    );
  });

  it('never throws on arbitrary input', () => {
    fc.assert(
      fc.property(fc.array(fc.anything()), fc.boolean(), fc.boolean(), (argv, p, d) => {
        expect(() =>
          evaluateSwitchPolicy({ argv, isPackaged: p, allowDebugSwitches: d }),
        ).not.toThrow();
      }),
    );
  });
});
