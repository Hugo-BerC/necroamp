# Dependency audit: node-tar advisories (tar <8.0.0)

Status: remediated by a pnpm override. No risk acceptance is requested.

## Finding

`pnpm audit --audit-level high` reported 17 advisories (16 high) against `tar` 7.5.x, reached only through `electron-builder > app-builder-lib > tar` (and `node-gyp`/`@electron/rebuild` inside the same chain). Examples: GHSA-25mm-r35j-6hgm, GHSA-mhqm-9wj8-w7r4, GHSA-jmj2-9c5q-vw73, GHSA-hqgx-p3r3-2cfg, GHSA-gvrf-jx37-rjv5, GHSA-6wwr-g865-f46r. All are patched in `tar >=8.0.0`.

## Execution path

Build time only. `tar` is a transitive dependency of a devDependency (`electron-builder`). It is not bundled into the app, and the packaged application does not call it. In `app-builder-lib` it is used by `out/targets/archive.js` (`create`, for tar.* targets) and `out/util/electronGet.js` (`extract`, for toolchain archives downloaded by the builder).

## Upstream status

`electron-builder` and `app-builder-lib` 26.18.0 are the latest releases (checked against the registry) and still depend on `tar ^7.5.7`. No upstream update is available.

## Remediation

`pnpm-workspace.yaml` override `'tar@<8.0.0': 8.0.5` (latest `tar`, BlueOak-1.0.0, Node >=22, no dependencies; this project uses Node 24).

Verification: `pnpm audit --audit-level high` reports no known vulnerabilities. `pnpm build` succeeds. `electron-builder --dir` produces `win-unpacked/NecroAmp.exe`. A direct `tar.create` then `tar.extract` with `strip` against the resolved 8.0.5 succeeds. Linux and macOS packaging proof comes from CI.

## Residual risk

`tar` 8.0.5 was published shortly before this change and `app-builder-lib` has not been released against tar 8. The two APIs it uses (`create`, `extract`) work. Revisit and remove the override when electron-builder ships a release that depends on `tar >=8`.