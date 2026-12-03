// Rebuilds the NecroAmp demo music pack from docs/demo-music/provenance.json.
// Usage: node scripts/demo-pack/build-pack.mjs [--ffprobe <path>]
// Needs dist-demo/originals/ and dist-demo/evidence/ (gitignored, see docs/demo-music/README.md).
// The pack is a plain folder for File > Open Folder. It is never committed.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  createReadStream,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  cpSync,
} from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const fi = args.indexOf('--ffprobe');
const ffprobe = fi >= 0 ? args[fi + 1] : 'ffprobe';
const root = process.cwd();
const packDir = join(root, 'dist-demo', 'pack');
const zipPath = join(root, 'dist-demo', 'necroamp-demo-music.zip');
const prov = JSON.parse(readFileSync(join(root, 'docs/demo-music/provenance.json'), 'utf8'));

const sha256 = (p) =>
  new Promise((res, rej) => {
    const h = createHash('sha256');
    createReadStream(p)
      .on('data', (d) => h.update(d))
      .on('error', rej)
      .on('end', () => res(h.digest('hex')));
  });
const probe = (p) => {
  const o = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', p], {
      encoding: 'utf8',
    }),
  );
  const a = o.streams.find((s) => s.codec_type === 'audio');
  return {
    container: o.format.format_name,
    codec: a.codec_name,
    sampleRateHz: Number(a.sample_rate),
    channels: a.channels,
    bitsPerSample: Number(a.bits_per_raw_sample || a.bits_per_sample) || null,
    bitRate: Number(o.format.bit_rate) || null,
    durationSeconds: Math.round(Number(o.format.duration) * 10) / 10,
  };
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

rmSync(packDir, { recursive: true, force: true });
mkdirSync(join(packDir, 'tracks'), { recursive: true });
mkdirSync(join(packDir, 'evidence'), { recursive: true });
cpSync(join(root, 'dist-demo/evidence'), join(packDir, 'evidence'), { recursive: true });

const out = [];
for (const t of prov.tracks) {
  const src = join(root, t.originalFile);
  const dst = join(packDir, 'tracks', t.distributedFileName);
  if ((await sha256(src)) !== t.originalSha256) throw new Error(`original hash mismatch: ${t.id}`);
  copyFileSync(src, dst);
  const distributedSha256 = await sha256(dst);
  const modifications = t.conversions.length
    ? t.conversions
    : [
        {
          kind: 'rename-only',
          description: `File copied byte-for-byte; renamed from ${t.originalFileName} to ${t.distributedFileName}. Audio and tags untouched.`,
          ffmpegCommand: null,
        },
      ];
  out.push({
    ...t,
    distributedSha256,
    distributedSizeBytes: statSync(dst).size,
    probe: probe(dst),
    modifications,
  });
}

const m3u =
  [
    '#EXTM3U',
    '# For interoperability with other players only.',
    '# NecroAmp itself uses File > Open Folder on this folder; it does not import this file.',
    '# Paths are relative to this file.',
    ...out.flatMap((t) => [
      `#EXTINF:${Math.round(t.probe.durationSeconds)},${t.artist} - ${t.title}`,
      `tracks/${t.distributedFileName}`,
    ]),
  ].join('\r\n') + '\r\n';
writeFileSync(join(packDir, 'necroamp-demo.m3u'), m3u);

writeFileSync(
  join(packDir, 'provenance.json'),
  JSON.stringify({ ...prov, builtBy: 'scripts/demo-pack/build-pack.mjs', tracks: out }, null, 2) +
    '\n',
);

const licences = [
  '# Licences and credits',
  '',
  'Every track in this pack is dedicated to the public domain under CC0 1.0 Universal',
  `(${out[0].licenceUrl}) by its uploader on OpenGameArt.org. CC0 requires no attribution; the credits below are a courtesy.`,
  "The CC0 label is the uploader's declaration; OpenGameArt does not verify authorship. See `provenance.json` and `evidence/`.",
  '',
  '| # | Title | Artist | Licence | Licence URL | Source | Attribution required | Modifications |',
  '|---|---|---|---|---|---|---|---|',
  ...out.map(
    (t) =>
      `| ${t.order} | ${t.title} | ${t.artist} | CC0 1.0 | ${t.licenceUrl} | ${t.sourceUrl} | No (credit given as courtesy) | ${t.modifications[0].kind === 'rename-only' ? 'None to audio; file renamed only' : t.modifications.map((m) => m.kind).join(', ')} |`,
  ),
  '',
  'Note: track 12 is published on OpenGameArt as "Ambience of a Fallen Age"; its audio file is named "The Abyss".',
  '',
  '## Residual risks',
  '',
  ...prov.residualRisks.map((r) => `- ${r}`),
  '',
].join('\n');
writeFileSync(join(packDir, 'LICENSES.md'), licences);

const readme = [
  '# NecroAmp demo music pack',
  '',
  `${out.length} instrumental dark-ambient and dark-fantasy tracks, all CC0 1.0, in MP3, FLAC, WAV and OGG so every format NecroAmp plays can be tried.`,
  "Files are the authors' originals, unconverted. Only the file names were changed.",
  '',
  '## How to open',
  '',
  '1. Unzip this archive anywhere.',
  '2. In NecroAmp choose **File > Open Folder** and select the unzipped folder (or its `tracks` folder).',
  '',
  '`necroamp-demo.m3u` is included for interoperability with other players only. NecroAmp does not import it.',
  '',
  '## Tracks',
  '',
  '| # | Title | Artist | Format | Duration |',
  '|---|---|---|---|---|',
  ...out.map(
    (t) =>
      `| ${t.order} | ${t.title} | ${t.artist} | ${t.format} | ${fmt(t.probe.durationSeconds)} |`,
  ),
  '',
  'No album artwork exists for these tracks.',
  '',
  '## Credits and licences',
  '',
  'See `LICENSES.md`, `provenance.json`, `evidence/` and `SHA256SUMS`. Verify with `sha256sum -c SHA256SUMS` (Linux/macOS) or compare hashes manually.',
  '',
].join('\n');
writeFileSync(join(packDir, 'README.md'), readme);

const files = [
  'necroamp-demo.m3u',
  'README.md',
  'LICENSES.md',
  'provenance.json',
  ...out.map((t) => `tracks/${t.distributedFileName}`),
];
const sums = [];
for (const f of files) sums.push(`${await sha256(join(packDir, f))}  ${f}`);
writeFileSync(join(packDir, 'SHA256SUMS'), sums.join('\n') + '\n');

// Committed copies of the small text metadata.
for (const f of ['README.md', 'LICENSES.md'])
  copyFileSync(join(packDir, f), join(root, 'docs/demo-music', f.replace('.md', '.pack.md')));
copyFileSync(join(packDir, 'provenance.json'), join(root, 'docs/demo-music/provenance.built.json'));

rmSync(zipPath, { force: true });
// bsdtar (Windows, macOS) writes a zip with "tar -a"; GNU tar (Linux runners) cannot, so use the standard zip tool there.
if (process.platform === 'linux') {
  execFileSync('zip', ['-q', '-r', '-X', zipPath, 'pack'], { cwd: join(root, 'dist-demo') });
} else {
  execFileSync('tar', ['-a', '-cf', zipPath, '-C', join(root, 'dist-demo'), 'pack']);
}
const zsha = await sha256(zipPath);
writeFileSync(`${zipPath}.sha256`, `${zsha}  necroamp-demo-music.zip\n`);
console.log(
  JSON.stringify(
    {
      packDir,
      zipPath,
      zipSha256: zsha,
      zipBytes: statSync(zipPath).size,
      tracks: out.map((t) => [t.order, t.title, t.artist, t.format, t.probe.durationSeconds]),
    },
    null,
    1,
  ),
);
