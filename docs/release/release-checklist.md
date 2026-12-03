# Release checklist
Applies to the next release of NecroAmp (`1.0.0-beta.2`, notes: `RELEASE_NOTES-1.0.0-beta.2.md`). `package.json` is at `1.0.0-beta.2`. No tag exists and nothing is published. Boxes stay empty until a human or a CI run produces the evidence. Every step marked HUMAN needs a person. Tagging and publishing need explicit human authorization (kiroween rules 10, 11 and 13). The full procedure is in `release-process.md`.

## 0. Decisions that gate the release (D4)
- [ ] HUMAN: decide ADRs 0011 to 0014, 0017 and 0018 (all Proposed). Summary: `docs/adr/decision-summary-d4.md`. Do not mark an ADR Accepted without a human message.
- [ ] HUMAN: confirm the version. `package.json`, `RELEASE_NOTES-1.0.0-beta.2.md`, `install.md`, `release-process.md` and `known-limitations.md` now say `1.0.0-beta.2`. The README status line is updated by the README step of the readiness work; check it before tagging.
- [ ] HUMAN: open decision 14 (AI-generated asset rights). `docs/assets.md` records the OpenAI terms note, with a re-check and date still to be recorded before release. The README has no AI disclosure yet.
- [ ] HUMAN: confirm the audio quality, skin and NecroGit acceptance wording in the notes. Agents must not claim acceptance.

## 1. GitHub Client ID Actions Secret
The official build embeds the public Client ID of the NecroAmp GitHub App (ADR 0018). It is a public identifier, not a credential, but it is still handled as a secret so it never appears in logs or documents.
- Secret name: `NECROAMP_GITHUB_CLIENT_ID` (read by `.github/workflows/release.yml`). The name exists in the repository (checked with `gh secret list`, which does not show values). What it holds, whether the App has Device Flow enabled and whether another account can authorize it is not verified.
- [ ] HUMAN: confirm the Secret holds the official Client ID, the App has Device Flow enabled and any GitHub account can authorize it. Do not print the value.
- [ ] HUMAN: create it. In GitHub: repository Settings, Secrets and variables, Actions, New repository secret. Or run `gh secret set NECROAMP_GITHUB_CLIENT_ID --repo Hugo-BerC/necroamp` and paste the value at the prompt. Do not put the value in a command line, a file in the repository or an issue.
- The value is the Client ID of the NecroAmp GitHub App from its settings page. It must pass the format rules in `src/main/github/client-id-build.ts`.
- The workflow passes it only on tag pushes (`NECROAMP_RELEASE_BUILD=true`) and only to the package and harness build steps. `workflow_dispatch` and `pull_request` rehearsals build with it empty and the guard off.
- Official builds fail without it. `electron.vite.config.ts` throws before packaging if the flag is true and the value is missing, empty or malformed. A failed tag build is the expected result of a missing secret. Fix the secret and re-tag as described in `release-process.md`.
- Never printed in logs. Error messages name the variable and the rule, never the value. The workflow has no `set -x` and never echoes it, Actions masks secret values, and the workflow never uses `pull_request_target`.
- Historical exposure: the value was committed as `BUILT_IN_CLIENT_ID` in earlier commits and appeared in earlier documents before ADR 0018. Those commits remain in git history. The tracked tree at the current head no longer contains it. History was not rewritten. Because a Client ID is public and no client secret exists, the exposure carries no credential risk, and this checklist does not reproduce the value. Details: ADR 0018.
- [ ] Verify without printing: after tagging, confirm the build log shows no warning about a missing Client ID, and that the packaged app offers sign-in. Do not paste the value anywhere.

## 2. Build verification before tagging
- [ ] Merge the release pull request into `main` (HUMAN, naming the pull request).
- [ ] Optional rehearsal: Actions, "Release build", Run workflow on `main`, `expected_version` set to the version. Expect the "not set up" warning, since the Secret is withheld on rehearsals.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` and `pnpm audit --audit-level high` pass on the release commit. Linux and macOS packaging with the `tar` 8.0.5 override is proven only by CI, so read those jobs.
- [ ] Remove the `tar` override in `pnpm-workspace.yaml` once `electron-builder` ships a release depending on `tar >=8`.

## 3. Tag and publish (HUMAN only)
- [ ] Explicit written authorization to tag and publish.
- [ ] Follow `release-process.md` for the tag, the bundle download, checksum verification and `gh release create --prerelease`. No agent runs these.

## 4. Demo music: bundled in the installers and as a separate Release asset
The 12 tracks are bundled in every installer (`resources/demo-music`) and are also built as `necroamp-demo-music.zip` by the `demo-zip` job in the release workflow (originals fetched and SHA-256 verified from `docs/demo-music/provenance.json`). The audio is not MIT licensed. Everything is built, nothing is published.
- [ ] CI rehearsal on the three operating systems has built the six installers, the demo ZIP and a bundle that passes `scripts/verify-release-bundle.mjs`. Not run yet, see `final-readiness-validation.md`.
- Build locally: `node scripts/demo-pack/fetch-originals.mjs` then `node scripts/demo-pack/build-pack.mjs` (needs `ffprobe`). It needs the original audio files under `dist-demo/originals` (untracked) and FFprobe. Output, all untracked in `dist-demo/`: `necroamp-demo-music.zip` and `necroamp-demo-music.zip.sha256`. The zip holds `pack/` with 12 tracks (3 each of MP3, WAV, FLAC and OGG), `necroamp-demo.m3u`, `README.md`, `LICENSES.md`, `provenance.json` and a `SHA256SUMS` file with 16 entries.
- Verified on the working branch (`.agents/tasks/pre-release-hardening/b-verification.md`): all 16 checksums match, the zip SHA-256 equals the sidecar, and `tests/e2e/demo-pack.spec.ts` opened the folder and played all 12 tracks. This was automated. Nobody listened to the audio.
- [ ] Upload the ZIP and sidecar from the verified `release-bundle-<version>` artifact (not a local build) and compare with `SHA256SUMS.txt`. Do not reuse a hash from this document.
- [ ] HUMAN: independent licence review of the 12 tracks (each track's licence, credits, the CC BY-SA track, the weakest-licence track). `docs/engineering/demo-music-pack.md` lists known weak points.
- [ ] HUMAN: authorize publication of the pack. Upload it as its own asset on the Release: `necroamp-demo-music.zip` plus `necroamp-demo-music.zip.sha256` (both are in the release bundle). Run `gh release upload` only after that authorization.
- [ ] Reference the pack from the release notes only after the upload exists.

## 5. After publication (HUMAN)
- [ ] Hand-test the AppImage, DEB, both DMGs and both Windows installers (`known-limitations.md`).
- [ ] Update README status and `known-limitations.md` so they match what was published.
