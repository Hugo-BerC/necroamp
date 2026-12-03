# Release checklist
Applies to the next release of NecroAmp (draft notes: `RELEASE_NOTES-1.0.0-beta.2-draft.md`). Nothing here has been done. Every step marked HUMAN needs a person. Tagging and publishing need explicit human authorization (kiroween rules 10, 11 and 13). The full procedure is in `release-process.md`.

## 0. Decisions that gate the release (D4)
- [ ] HUMAN: decide ADRs 0011 to 0014, 0017 and 0018 (all Proposed). Summary: `docs/adr/decision-summary-d4.md`. Do not mark an ADR Accepted without a human message.
- [ ] HUMAN: decide the version. `package.json` is `1.0.0-beta.1` and no tag exists. Either release `1.0.0-beta.1` or bump to `1.0.0-beta.2`. If bumping, change only `package.json` (and its lockfile entry if any), then rename and update the draft notes, `install.md`, `release-process.md` and the README status line.
- [ ] HUMAN: open decision 14 (AI-generated asset rights). `docs/assets.md` records the OpenAI terms note, with a re-check and date still to be recorded before release. The README has no AI disclosure yet.
- [ ] HUMAN: confirm the audio quality, skin and NecroGit acceptance wording in the notes. Agents must not claim acceptance.

## 1. GitHub Client ID Actions Secret
The official build embeds the public Client ID of the NecroAmp GitHub App (ADR 0018). It is a public identifier, not a credential, but it is still handled as a secret so it never appears in logs or documents.
- Secret name: `NECROAMP_GITHUB_CLIENT_ID` (read by `.github/workflows/release.yml`).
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

## 4. Demo music pack as a separate Release asset
The pack is not bundled in any installer and is not MIT licensed. It is built, not published.
- Build: `node scripts/demo-pack/build-pack.mjs`. It needs the original audio files under `dist-demo/originals` (untracked) and FFprobe. Output, all untracked in `dist-demo/`: `necroamp-demo-music.zip` and `necroamp-demo-music.zip.sha256`. The zip holds `pack/` with 12 tracks (3 each of MP3, WAV, FLAC and OGG), `necroamp-demo.m3u`, `README.md`, `LICENSES.md`, `provenance.json` and a `SHA256SUMS` file with 16 entries.
- Verified on the working branch (`.agents/tasks/pre-release-hardening/b-verification.md`): all 16 checksums match, the zip SHA-256 equals the sidecar, and `tests/e2e/demo-pack.spec.ts` opened the folder and played all 12 tracks. This was automated. Nobody listened to the audio.
- [ ] Rebuild if any source file changed, and record the zip SHA-256 from the build you upload. Do not reuse a hash from this document.
- [ ] HUMAN: independent licence review of the 12 tracks (each track's licence, credits, the CC BY-SA track, the weakest-licence track). `docs/engineering/demo-music-pack.md` lists known weak points.
- [ ] HUMAN: authorize publication of the pack. Upload it as its own asset on the Release (or a separate Release), not inside the installer bundle: `necroamp-demo-music.zip` plus its SHA256SUMS file (`necroamp-demo-music.zip.sha256`). Run `gh release upload` only after that authorization.
- [ ] Reference the pack from the release notes only after the upload exists.

## 5. After publication (HUMAN)
- [ ] Hand-test the AppImage, DEB, both DMGs and both Windows installers (`known-limitations.md`).
- [ ] Update README status and `known-limitations.md` so they match what was published.
