import { describe, expect, it } from 'vitest';
import { resolvePackagedLayout } from './layout';

describe('resolvePackagedLayout', () => {
  it('resolves the Windows layout next to the executable', () => {
    const l = resolvePackagedLayout('C:\\app\\dist\\win-unpacked\\NecroAmp.exe', 'win32');
    expect(l.resourcesDir).toBe('C:\\app\\dist\\win-unpacked\\resources');
    expect(l.asarPath).toBe('C:\\app\\dist\\win-unpacked\\resources\\app.asar');
    expect(l.skinsDir).toBe('C:\\app\\dist\\win-unpacked\\resources\\skins');
    expect(l.fuseBinary).toBe('C:\\app\\dist\\win-unpacked\\NecroAmp.exe');
    expect(l.infoPlist).toBeNull();
    expect(l.appRoot).toBe('C:\\app\\dist\\win-unpacked');
  });

  it('resolves the Linux layout next to the executable', () => {
    const l = resolvePackagedLayout('/w/dist/linux-unpacked/necroamp', 'linux');
    expect(l.resourcesDir).toBe('/w/dist/linux-unpacked/resources');
    expect(l.asarPath).toBe('/w/dist/linux-unpacked/resources/app.asar');
    expect(l.skinsDir).toBe('/w/dist/linux-unpacked/resources/skins');
    expect(l.fuseBinary).toBe('/w/dist/linux-unpacked/necroamp');
    expect(l.infoPlist).toBeNull();
    expect(l.appRoot).toBe('/w/dist/linux-unpacked');
  });

  it.each(['mac-arm64', 'mac'])('resolves the macOS .app bundle layout under dist/%s', (dir) => {
    const l = resolvePackagedLayout(
      `/w/dist/${dir}/NecroAmp.app/Contents/MacOS/NecroAmp`,
      'darwin',
    );
    const contents = `/w/dist/${dir}/NecroAmp.app/Contents`;
    expect(l.resourcesDir).toBe(`${contents}/Resources`);
    expect(l.asarPath).toBe(`${contents}/Resources/app.asar`);
    expect(l.skinsDir).toBe(`${contents}/Resources/skins`);
    expect(l.fuseBinary).toBe(
      `${contents}/Frameworks/Electron Framework.framework/Versions/A/Electron Framework`,
    );
    expect(l.infoPlist).toBe(`${contents}/Info.plist`);
    expect(l.appRoot).toBe(`/w/dist/${dir}/NecroAmp.app`);
  });

  it('rejects unsupported platforms', () => {
    expect(() => resolvePackagedLayout('/x', 'freebsd')).toThrow(/Unsupported/);
  });
});
