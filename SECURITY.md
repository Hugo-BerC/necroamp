# Security policy

## Supported versions

Only the current beta (1.0.0-beta.x) receives security fixes.

## Reporting a vulnerability

Use GitHub private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue for a vulnerability. Include the version, platform, steps to reproduce and the impact you expect. Expect an acknowledgement on a best-effort basis; this is a volunteer project with no service-level commitment.

## Scope

NecroAmp is a local desktop application. The project operates no server, no telemetry and no account system. In scope: the Electron main, preload and renderer boundaries, the skin loader, local file handling, and the optional GitHub sign-in and read-only browsing (NecroGit). Out of scope: vulnerabilities in Electron or third-party dependencies that are not exploitable through NecroAmp, and attacks that already require control of the user's account.

## Known limits of this beta

- Installers are unsigned (Windows, Linux) or ad-hoc signed and not notarized (macOS). Your operating system will warn you. `SHA256SUMS.txt` proves transfer integrity only, because it is served from the same release page.
- Only Windows x64 has automated checks of the packaged build. macOS and Linux builds are unverified for fuses and package contents.
- ASAR integrity validation is supported by Electron on Windows and macOS only, and covers `app.asar` only.
- A process running as the same user can start the packaged app with `--remote-debugging-port` or `--user-data-dir` and drive it. This is treated as same-user risk and is tracked in `docs/engineering/backlog.md`.
- No auto-update exists. Download new versions manually.

See `docs/release/signing-assessment.md` and `docs/release/known-limitations.md`.
