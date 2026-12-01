import path from 'node:path';

// Per-platform layout of a packaged NecroAmp build. Pure string logic (no filesystem access) so it can be unit tested for
// all three layouts on any host. `exe` is the executable the tests launch:
//   win32:  <dir>/NecroAmp.exe                      (dist/win-unpacked or an NSIS install directory)
//   linux:  <dir>/necroamp                          (dist/linux-unpacked or an extracted AppImage/DEB)
//   darwin: <X>.app/Contents/MacOS/NecroAmp         (dist/mac-arm64 for arm64, dist/mac for x64)

export interface PackagedLayout {
  readonly platform: 'win32' | 'linux' | 'darwin';
  /** Directory that holds app.asar and the skins directory. */
  readonly resourcesDir: string;
  readonly asarPath: string;
  readonly skinsDir: string;
  /** Binary that carries the Electron fuse wire (the exe, or the Electron Framework binary on macOS). */
  readonly fuseBinary: string;
  /** macOS only: Contents/Info.plist (carries ElectronAsarIntegrity and CFBundleIconFile). */
  readonly infoPlist: string | null;
  /** Directory to copy for the tamper test: the unpacked app directory, or the .app bundle. */
  readonly appRoot: string;
}

export function resolvePackagedLayout(
  exe: string,
  platform: NodeJS.Platform = process.platform,
): PackagedLayout {
  if (platform === 'darwin') {
    const p = path.posix;
    const contents = p.dirname(p.dirname(exe));
    const resourcesDir = p.join(contents, 'Resources');
    return {
      platform,
      resourcesDir,
      asarPath: p.join(resourcesDir, 'app.asar'),
      skinsDir: p.join(resourcesDir, 'skins'),
      fuseBinary: p.join(
        contents,
        'Frameworks',
        'Electron Framework.framework',
        'Versions',
        'A',
        'Electron Framework',
      ),
      infoPlist: p.join(contents, 'Info.plist'),
      appRoot: p.dirname(contents),
    };
  }
  if (platform === 'win32' || platform === 'linux') {
    const p = platform === 'win32' ? path.win32 : path.posix;
    const dir = p.dirname(exe);
    const resourcesDir = p.join(dir, 'resources');
    return {
      platform,
      resourcesDir,
      asarPath: p.join(resourcesDir, 'app.asar'),
      skinsDir: p.join(resourcesDir, 'skins'),
      fuseBinary: exe,
      infoPlist: null,
      appRoot: dir,
    };
  }
  throw new Error(`Unsupported platform for packaged layout: ${platform}`);
}
