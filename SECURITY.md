# Security policy

## Supported versions

Only the current beta (1.0.0-beta.x) receives security fixes.

## Reporting a vulnerability

Use GitHub private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue for a vulnerability. Include the version, platform, steps to reproduce and the impact you expect. Expect an acknowledgement on a best-effort basis; this is a volunteer project with no service-level commitment.

## Scope

NecroAmp is a local desktop application. The project operates no server, no telemetry and no account system. In scope: the Electron main, preload and renderer boundaries, the skin loader, local file handling, and the optional GitHub sign-in and read-only browsing (NecroGit). Out of scope: vulnerabilities in Electron or third-party dependencies that are not exploitable through NecroAmp, and attacks that already require control of the user's account.

## Known limits of this beta

- Installers are unsigned (Windows, Linux) or ad-hoc signed and not notarized (macOS). Your operating system will warn you. `SHA256SUMS.txt` proves transfer integrity only, because it is served from the same release page.
- CI checks the packaged build on Windows x64, macOS arm64, macOS x64 and Linux x64: fuses read from the binary, package contents, license notices, icons, ASAR integrity metadata, the switch guard and installer contents. The ASAR tamper tests (header and file content) run on Windows and macOS. Nobody has installed or run the installers by hand.
- ASAR integrity validation is supported by Electron on Windows and macOS only, and covers `app.asar` only.
- Packaged builds reject debugging and sandbox-disabling switches such as `--remote-debugging-port`, `--inspect` and `--no-sandbox` (exit code 78). Test-only harness builds, never distributed, are the exception. `--user-data-dir` stays allowed: it moves only the invoking user's own data (ADR 0017, Proposed). `NECROAMP_GITHUB_CLIENT_ID` is ignored by packaged builds. A process running as the same user can still read that user's files, which is outside this threat model.
- A packaged macOS update is ad-hoc signed with a new identity, so the Keychain may ask again or fail to decrypt a stored GitHub token. The app then asks you to sign in again (sign-in is unavailable in this beta anyway).
- No auto-update exists. Download new versions manually.

See `docs/release/signing-assessment.md` and `docs/release/known-limitations.md`.
