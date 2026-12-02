# Pre-release hardening: QA review

- Date: 2026-12-02
- Baseline: 723e474
- HEAD: 8baf6f35ed4683997b8ad2059c3e24081207cfba

The review below is persisted verbatim from the independent reviewer.

---

**Verdict: PASS WITH CONDITIONS.** I found no blocking defects in code, tests, skins or pack integrity. Two documentation defects (HIGH and MEDIUM) should be fixed before the human licence review, because that review will read those documents. I ran everything read-only in the worktree `c:/Users/hberm/Desktop/necroamp/.worktrees/pre-release-hardening`, HEAD 8baf6f3, baseline 723e474. I did not re-run Vitest or e2e, so those results are the branch's own claims.

### Verified directly
- **Skins and art-src preserved.** `git diff 723e474 HEAD -- skins art-src` is empty, and `git status` shows nothing under those paths. The diff against the baseline has 36 files and touches no skin, art, renderer or audio source.
- **All 12 tracks match their records.** I hashed `dist-demo/pack/tracks/*`. Every distributed file equals `originalSha256`, every original under `dist-demo/originals` equals it too, and every size matches `originalSizeBytes`.
- **Zip checks out.** The zip SHA-256 `ffdf6a25…a86a` equals the `.sha256` sidecar. `SHA256SUMS` has 16 lines, as documented.
- **ffprobe on track 12** gives pcm_s24le and 147.14 s, which matches `b-verification.md`. I did not re-probe the other 11 tracks.
- **Licence evidence.** I scanned all 12 saved OpenGameArt page snapshots. Each links only to `creativecommons.org/publicdomain/zero/1.0`, and none contains a by-nc or by-nd string. Records have a title, artist, source URL, download URL, licence URL, evidence path, acquisition date and hashes for every track. `conversions` is `[]` for all 12, and README and `LICENSES.pack.md` consistently say "no audio modification, files renamed only". Every track has a dedicated `rightsScope` that names composition, recording and synchronisation/audiovisual use. That is the CC0 pack, so no NC, ND or ambiguous licence is present.
- **Playback.** `tests/e2e/demo-pack.spec.ts` opens the folder with a stubbed dialog and expects 12 rows. For each track it checks that there is no media error, that duration is within 1.5 s of the ffprobe duration, that `currentTime` passes 0.5 s, and that the element is not paused. It skips cleanly when the pack is absent and on macOS. That covers all 12 tracks across FLAC, OGG, MP3 and WAV. I did not re-run it, and the check is automated only, not a listening check.
- **Config tests are meaningful.** `config.test.ts` dropped the assertion that pinned the literal committed client ID. It now asserts these four things:
  - `BUILT_IN_CLIENT_ID` is `''` without injection.
  - `resolveClientId` returns `null` in that case.
  - An injected ID wins when packaged.
  - The environment cannot override it when packaged.

  `client-id-build.test.ts` is new and covers four behaviours:
  - It trims and accepts a good value.
  - It warns on a missing value in a non-release build.
  - It fails a missing value in a release build.
  - It fails a malformed value without echoing it.
- **NOT_CONFIGURED path is covered.** `auth-service.test.ts:195` checks that a missing client ID gives `NOT_CONFIGURED` and makes no request. The IPC handler, store and workspace tests cover the same error code.
- **Client ID scrub.** The release workflow passes the secret only when `github.event_name == 'push'`, and its trigger is tag pushes only. Rehearsal builds get an empty value.

### Findings

**HIGH — `docs/engineering/demo-music-pack.md` is stale and contradicts the shipped pack.**
- Its status line admits it is "superseded in part". The body still documents the first 10-track build: Kevin MacLeod CC BY 4.0, a Wikimedia CC BY-SA 3.0 track, a "Public domain" track, and a derived 30 s WAV.
- It lists zip `necroamp-demo-pack-1.0.0-beta.1.zip` with hash `ce3839e6…` and a `playlist.m3u`. The real pack has 12 CC0 OpenGameArt tracks, `necroamp-demo-music.zip`, a different hash and `necroamp-demo.m3u`. It also says "Not verified: not opened in NecroAmp", which is now false.
- This is the document the release checklist (line 36) points a human reviewer to for "known weak points". A reviewer would be shown licences, a conversion and a CC BY-SA track that are not in the pack.
- Owner: the author of the demo pack documents. Rewrite it for the 12-track CC0 build, or delete it.

**MEDIUM — `docs/release/release-checklist.md` section 4 is partly wrong.**
- Line 33 says the pack contains `playlist.m3u`. The actual file is `necroamp-demo.m3u`.
- Line 36 asks the reviewer to check "the CC BY-SA track, the weakest-licence track". There is no such track in the CC0 pack.
- Line 36 also points to the stale document above.

**MEDIUM — `docs/assets.md` has no entry for the demo pack (Workstream G gap).**
- Workstream G coverage was added only for the three AI reference images. The `## Sounds` section still says "No sound files are bundled" and has no pointer to the demo pack. `grep -i demo` in `docs/assets.md` returns nothing.
- The statement is technically true, because the pack is not bundled. A one-line cross-reference to `docs/demo-music/LICENSES.pack.md` would still prevent an auditor from missing the 12 CC0 tracks.
- A second wording issue is in the new OpenAI note. It says "the `MIT (rights in the AI-generated reference pending author confirmation)` wording in the rows above stays". The three new rows say "Not shipped" and do not contain that text, so the reference is confusing. Please verify it points at the right rows.

**MEDIUM — Rights evidence rests on the uploader's declaration.**
- The records do disclose this in `residualRisks` and `rightsScope`. What they do not record per track:
  - whether the uploader is also the composer and performer;
  - whether the track uses third-party sample libraries, which matters for the orchestral track by MintoDog and for the "abandoned project" track by JaggedStone;
  - any Content ID check.
- This is not provable offline, and the checklist already makes the human licence review a gate. I record it as a known risk and recommend the reviewer look at the source pages directly.

**LOW — Evidence is outside the repository.**
- `provenance.json` and the pack's `LICENSES.md` reference `dist-demo/evidence/*.html` and `dist-demo/originals/*`. Those files are gitignored and exist only locally, so a reviewer cannot verify the evidence from a clone.
- The committed `provenance.json` has `originalSha256` and size but no `distributedSha256`. That lives in `provenance.built.json`.
- Suggestion: commit the 12 small page snapshots and the CC0 legal code, or state in the README that they are shipped only inside the zip.

**LOW — Duplicate sizes need no action.**
- Tracks 3 and 11 are both 4,800,260 bytes. Their hashes differ, so they are different files. This is most likely a constant bitrate at 120 s, and I flag it only because it looks odd.

**LOW — Untracked and modified screenshots.**
- `git status` shows modified `docs/screenshots/*` files from the e2e run. They are uncommitted and outside the diff. Do not stage them in the PR.

**INFO**
- No PR exists for the branch, so no PR CI has run. `validation-final.md` records one successful `workflow_dispatch` rehearsal of `release.yml` (run 46929787221, success) as the cross-platform evidence, and I could not check that run from here.
- `electron.vite.config.ts` injects the client ID with `define` but has no test. The pure function is tested and the packaged e2e run passed. Effective check: a release build without the secret should fail, and I did not exercise that.
- The `tar` override to 8.0.5 in `pnpm-workspace.yaml` and the lockfile changed. The branch reports the audit as cleared. I did not re-run `pnpm audit`.
- Cross-platform gap: playback of the pack was verified on Windows only. macOS is skipped because it has no in-app menu, and Linux was not run.

Files reviewed: `docs/demo-music/provenance.json`, `LICENSES.pack.md`, `README.md`, `README.pack.md`, `docs/engineering/demo-music-pack.md`, `docs/release/release-checklist.md`, `docs/assets.md`, `tests/e2e/demo-pack.spec.ts`, `src/main/github/config.test.ts`, `src/main/github/client-id-build.test.ts`, and `.agents/tasks/pre-release-hardening/validation-final.md` and `b-verification.md`.

## Fix pass

- HIGH (stale `docs/engineering/demo-music-pack.md`): fixed. The document was rewritten to describe the shipped 12-track CC0 pack (OpenGameArt, originals renamed only, `necroamp-demo-music.zip`, `necroamp-demo.m3u`) and its known weak points. The release checklist now names `necroamp-demo.m3u` instead of `playlist.m3u`. No code changed.

