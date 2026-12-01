import { createHash } from 'node:crypto';
import { closeSync, openSync, readSync, writeSync } from 'node:fs';

// Minimal ASAR reader for the packaged tests (no dependency). Format: a Chromium Pickle header of
// [u32 4][u32 headerPickleSize][u32 payloadSize][u32 jsonLength][json padded to 4], then file data at 8 + headerPickleSize.
// The embedded integrity value (Info.plist ElectronAsarIntegrity on macOS, the ElectronAsar resource on Windows) is the
// SHA-256 of the JSON header string, which is what @electron/asar getRawHeader returns.

export interface AsarHeader {
  readonly headerString: string;
  readonly headerHash: string;
  readonly dataOffset: number;
  readonly files: AsarNode;
}

export interface AsarNode {
  files?: Record<string, AsarNode>;
  size?: number;
  offset?: string;
}

function readAt(file: string, position: number, length: number): Buffer {
  const fd = openSync(file, 'r');
  try {
    const buf = Buffer.alloc(length);
    const n = readSync(fd, buf, 0, length, position);
    return buf.subarray(0, n);
  } finally {
    closeSync(fd);
  }
}

export function readAsarHeader(file: string): AsarHeader {
  const prefix = readAt(file, 0, 16);
  const headerPickleSize = prefix.readUInt32LE(4);
  const jsonLength = prefix.readUInt32LE(12);
  const headerString = readAt(file, 16, jsonLength).toString('utf8');
  return {
    headerString,
    headerHash: createHash('sha256').update(headerString).digest('hex'),
    dataOffset: 8 + headerPickleSize,
    files: JSON.parse(headerString) as AsarNode,
  };
}

/** Reads one file (slash-separated path inside the archive) or returns null when it is absent or packed outside. */
export function readAsarFile(file: string, inner: string): Buffer | null {
  const header = readAsarHeader(file);
  let node: AsarNode | undefined = header.files;
  for (const part of inner.split('/')) node = node?.files?.[part];
  if (node?.offset === undefined || node.size === undefined) return null;
  return readAt(file, header.dataOffset + Number(node.offset), node.size);
}

/**
 * Flips one hex digit of the first per-file integrity hash inside the JSON header. The header stays valid JSON, so the
 * only thing that can reject the archive is the integrity check against the embedded header hash.
 */
export function tamperAsarHeader(file: string): void {
  const header = readAsarHeader(file);
  const marker = '"hash":"';
  const at = header.headerString.indexOf(marker);
  if (at < 0) throw new Error('asar header has no integrity hash to tamper with');
  const position = 16 + Buffer.byteLength(header.headerString.slice(0, at + marker.length + 63));
  const current = readAt(file, position, 1).toString('latin1');
  const replacement = current === '0' ? '1' : '0';
  const fd = openSync(file, 'r+');
  try {
    writeSync(fd, Buffer.from(replacement, 'latin1'), 0, 1, position);
  } finally {
    closeSync(fd);
  }
}

/**
 * Replaces one space (0x20) inside the data of `inner` with a tab (0x09). The file stays valid JavaScript, so only the
 * per-file integrity check can reject it. The header (and therefore its embedded hash) is untouched.
 */
export function tamperAsarContent(file: string, inner: string): void {
  const header = readAsarHeader(file);
  let node: AsarNode | undefined = header.files;
  for (const part of inner.split('/')) node = node?.files?.[part];
  if (node?.offset === undefined || node.size === undefined)
    throw new Error(`${inner} is not packed in the asar`);
  const start = header.dataOffset + Number(node.offset);
  const data = readAt(file, start, node.size);
  const index = data.indexOf(0x20, Math.min(256, node.size >> 1));
  if (index < 0) throw new Error(`no space byte to alter in ${inner}`);
  const fd = openSync(file, 'r+');
  try {
    writeSync(fd, Buffer.from([0x09]), 0, 1, start + index);
  } finally {
    closeSync(fd);
  }
}
