// Renders resources/icons/icon.svg (original NecroAmp art) into the build icons
// electron-builder expects: resources/icon.png (1024), icon.ico, icon.icns.
// Run with: pnpm.cmd exec electron scripts/generate-icons.mjs
// Uses only the existing Electron devDependency; no third-party image tooling.
import { app, BrowserWindow, nativeImage } from 'electron';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const svg = readFileSync(join(root, 'resources/icons/icon.svg'), 'utf8');
const SIZE = 1024;

function buildIco(pngs) {
  // ICO with PNG-compressed entries (supported since Windows Vista).
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  const dir = Buffer.alloc(16 * pngs.length);
  let offset = 6 + dir.length;
  pngs.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...pngs.map((p) => p.data)]);
}

function buildIcns(entries) {
  // ICNS with PNG payloads: ic07=128, ic08=256, ic09=512, ic10=1024.
  const chunks = entries.map(({ type, data }) => {
    const h = Buffer.alloc(8);
    h.write(type, 0, 'ascii');
    h.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([h, data]);
  });
  const body = Buffer.concat(chunks);
  const h = Buffer.alloc(8);
  h.write('icns', 0, 'ascii');
  h.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([h, body]);
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: SIZE,
    height: SIZE,
    show: false,
    frame: false,
    transparent: true,
    useContentSize: true,
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true, javascript: false },
  });
  const html = `<html><body style="margin:0;background:transparent">${svg.replace(
    '<svg',
    `<svg width="${SIZE}" height="${SIZE}"`,
  )}</body></html>`;
  await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  await new Promise((r) => setTimeout(r, 300));
  let image = await win.webContents.capturePage({ x: 0, y: 0, width: SIZE, height: SIZE });
  if (image.getSize().width !== SIZE)
    image = image.resize({ width: SIZE, height: SIZE, quality: 'best' });

  const png = (s) =>
    (s === SIZE ? image : image.resize({ width: s, height: s, quality: 'best' })).toPNG();
  writeFileSync(join(root, 'resources/icon.png'), png(1024));
  for (const s of [16, 32, 48, 64, 128, 256, 512])
    writeFileSync(join(root, `resources/icons/${s}x${s}.png`), png(s));
  writeFileSync(
    join(root, 'resources/icon.ico'),
    buildIco([16, 24, 32, 48, 64, 128, 256].map((size) => ({ size, data: png(size) }))),
  );
  writeFileSync(
    join(root, 'resources/icon.icns'),
    buildIcns([
      { type: 'ic07', data: png(128) },
      { type: 'ic08', data: png(256) },
      { type: 'ic09', data: png(512) },
      { type: 'ic10', data: png(1024) },
    ]),
  );
  console.log('icons written', nativeImage.createFromBuffer(png(1024)).getSize());
  app.quit();
});
