import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readHarnessFlag } from './build-flags';

const read = (content: string | Error) => (): string => {
  if (content instanceof Error) throw content;
  return content;
};

describe('readHarnessFlag', () => {
  it('is true only for a boolean true', () => {
    expect(readHarnessFlag(read('{"necroampTestHarness":true}'), '/app', path)).toBe(true);
  });

  it.each([
    '{}',
    '{"necroampTestHarness":false}',
    '{"necroampTestHarness":"true"}',
    '{"necroampTestHarness":1}',
    'null',
    '[]',
    '"x"',
  ])('is false for %s', (json) => {
    expect(readHarnessFlag(read(json), '/app', path)).toBe(false);
  });

  it('is false for malformed JSON and read errors', () => {
    expect(readHarnessFlag(read('{not json'), '/app', path)).toBe(false);
    expect(readHarnessFlag(read(new Error('ENOENT')), '/app', path)).toBe(false);
  });

  it('reads package.json under the app path', () => {
    let seen = '';
    readHarnessFlag(
      (p) => {
        seen = p;
        return '{}';
      },
      '/app',
      path,
    );
    expect(seen).toBe(path.join('/app', 'package.json'));
  });
});
