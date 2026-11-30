import { describe, expect, it } from 'vitest';
import { decodeBase64, decodeContent, mapDirEntries, mapRuns } from './mappers';

describe('content decoding', () => {
  it('decodes base64 with line breaks and rejects invalid input', () => {
    expect(decodeBase64('aGVs\nbG8=')).toEqual(new TextEncoder().encode('hello'));
    expect(decodeBase64('not base64!')).toBeNull();
    expect(decodeBase64('a')).toBeNull();
  });

  it('detects binary by NUL byte or invalid UTF-8', () => {
    expect(decodeContent(new TextEncoder().encode('héllo'))).toEqual({
      kind: 'text',
      text: 'héllo',
    });
    expect(decodeContent(new Uint8Array([0x61, 0x00, 0x62]))).toEqual({ kind: 'binary' });
    expect(decodeContent(new Uint8Array([0xff, 0xfe, 0xfd]))).toEqual({ kind: 'binary' });
  });
});

describe('mappers', () => {
  it('drops entries whose name does not match the path', () => {
    const { entries, dropped } = mapDirEntries([
      { type: 'file', name: 'a.ts', path: 'src/a.ts', sha: '1', size: 1 },
      { type: 'file', name: 'b.ts', path: 'src/other.ts', sha: '2', size: 1 },
      { type: 'file', name: 'c', path: 'src\\c', sha: '3', size: 1 },
    ]);
    expect(entries.map((e) => e.name)).toEqual(['a.ts']);
    expect(dropped).toBe(2);
  });

  it('nulls branches that are not valid refs', () => {
    const runs = mapRuns({
      total_count: 1,
      workflow_runs: [
        {
          id: 1,
          workflow_id: 2,
          name: null,
          head_branch: 'bad..ref',
          event: 'push',
          status: 'completed',
          conclusion: 'success',
          run_number: 3,
          created_at: 't',
          updated_at: 't',
        },
      ],
    });
    expect(runs[0]).toMatchObject({ branch: null, name: '', title: '', category: 'success' });
  });
});
