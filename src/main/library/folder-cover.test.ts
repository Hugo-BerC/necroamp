import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import fsp from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAX_ARTWORK_BYTES } from './artwork';
import { createFolderCoverFinder } from './folder-cover';

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 7]);
const find = createFolderCoverFinder({ fs: fsp, path });

let root: string;
let n = 0;
function folder(files: Record<string, Uint8Array>): string {
  const dir = path.join(root, `d${String((n += 1))}`);
  mkdirSync(dir);
  for (const [name, bytes] of Object.entries(files)) writeFileSync(path.join(dir, name), bytes);
  return path.join(dir, 'song.mp3');
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), 'necroamp-cover-'));
});
afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('createFolderCoverFinder', () => {
  it('finds a cover case-insensitively', async () => {
    expect(Array.from((await find(folder({ 'Folder.JPG': JPEG }))) ?? [])).toEqual(
      Array.from(JPEG),
    );
  });
  it('prefers cover over folder and jpg over png', async () => {
    expect(
      Array.from((await find(folder({ 'folder.jpg': JPEG, 'cover.png': PNG }))) ?? []),
    ).toEqual(Array.from(PNG));
    expect(Array.from((await find(folder({ 'cover.png': PNG, 'cover.jpg': JPEG }))) ?? [])).toEqual(
      Array.from(JPEG),
    );
  });
  it('ignores other names, non-image bytes and oversized files', async () => {
    expect(await find(folder({ 'photo.jpg': JPEG }))).toBeNull();
    expect(await find(folder({ 'cover.jpg': Uint8Array.from([1, 2, 3]) }))).toBeNull();
    expect(await find(folder({ 'cover.png': new Uint8Array(0) }))).toBeNull();
    const big = new Uint8Array(MAX_ARTWORK_BYTES + 1);
    big.set(PNG);
    expect(
      Array.from((await find(folder({ 'cover.png': big, 'folder.jpg': JPEG }))) ?? []),
    ).toEqual(Array.from(JPEG));
  });
  it('ignores symlinks', async () => {
    const audio = folder({});
    const dir = path.dirname(audio);
    writeFileSync(path.join(root, 'target.png'), PNG);
    try {
      symlinkSync(path.join(root, 'target.png'), path.join(dir, 'cover.png'));
    } catch {
      return; // Symlinks need privileges on some Windows setups.
    }
    expect(await find(audio)).toBeNull();
  });
  it('returns null for a missing directory', async () => {
    expect(await find(path.join(root, 'missing', 'song.mp3'))).toBeNull();
  });
});
