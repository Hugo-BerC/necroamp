# ADR 0018: Official GitHub App Client ID as build-time configuration

- Status: Proposed. No human confirmation is recorded. Human acceptance is pending.
- Related: ADR 0012, ADR 0015, ADR 0016, ADR 0017 (item 5, NG-03); `docs/engineering/pre-release-hardening-plan.md` section 5; kiroween rules 11 and 13

## Context

`BUILT_IN_CLIENT_ID` in `src/main/github/config.ts` is a literal holding the Client ID of the official NecroAmp GitHub App. The same value appears in documentation and in git history. A Client ID is a public identifier of an OAuth/GitHub App. The value remains in earlier commits and this ADR does not reproduce it. The Device Authorization Flow used by NecroGit needs no client secret, and no client secret, private key or webhook secret exists in the project (ADR 0012). The value is visible to anyone who inspects a distributed binary or the device-code request, so it is not a secret at runtime. The goal is maintainability and a clean source tree, not secrecy: the official App can be replaced (fork, new App) without editing source, and docs stop embedding the literal.

ADR 0017 item 5 still says `BUILT_IN_CLIENT_ID` stays empty. That statement is stale and is corrected by this ADR once accepted.

## Decision (proposed)

1. **Classification.** The Client ID is a public identifier. It is not rotated, hidden or stored as a secret. Documentation says plainly that externalising it does not make it secret.
2. **Injection.** The main-process build reads `NECROAMP_GITHUB_CLIENT_ID` from the build environment and replaces an ambient constant through a Vite `define` in the main build of `electron.vite.config.ts`. The renderer build receives no such constant. In packaged builds the constant is the only source; `clientIdEnv` keeps ignoring the runtime environment (NG-03 unchanged).
3. **Validation.** One pure shared function checks `^[A-Za-z0-9._-]{8,64}$`, used by the build and the runtime so they agree. Malformed value: the build fails with a message naming the variable and the rule, never the value. Missing value: local and development builds succeed with one warning and an empty constant (sign-in shows `NOT_CONFIGURED`).
4. **Release-only guard (D3).** The release workflow sets `NECROAMP_RELEASE_BUILD=true` and passes the Secret in the package and harness build steps only for tag pushes (`github.event_name == 'push'`). `workflow_dispatch` and `pull_request` runs are rehearsals: flag false, Secret not passed. `electron.vite.config.ts` then fails the build if the value is missing, empty or malformed, before packaging. Pull request, ordinary CI and local builds do not set it, so they succeed without a value and show `NOT_CONFIGURED`. The pure rules live in `src/main/github/client-id-build.ts` with unit tests.
5. **Where the value lives in Actions (D1).** A GitHub Actions **Secret** named `NECROAMP_GITHUB_CLIENT_ID`, not a Variable. This supersedes the earlier proposal of a Variable. The reason is keeping the value out of the repository and its logs; the value stays public at runtime. It is passed only to the two build steps through `env`, never printed, and masked by Actions. `permissions` stay least-privilege.
6. **Reproducibility under ADR 0017.** The shipped build and the harness build receive the same secret, so they differ only by `necroampTestHarness`. The value is a build input: two builds from one commit with the same value give the same main bundle, and a different value gives a different bundle by design. The `reproducibility` job does not receive the secret and builds with the empty constant. It measures the build pipeline only and says nothing about the embedded value. Release notes state only that the official ID was configured, never the value.
7. **Never `pull_request_target`.** The secret is never made available to workflows triggered by `pull_request_target`, or by any trigger that runs untrusted code from forks with repository configuration. Fork pull requests build without the value.
8. **Template.** A committed example file with fictitious values documents the variable. It is `docs/engineering/github-client-id.example` (not named `.env` or `.env.*`, which are git-ignored). Local developers set the variable in the shell.
9. **No history rewrite.** Prior commits keep the value. Rewriting history is out of scope and forbidden by the task rules.

## Alternatives rejected

- Generated TypeScript file from a prebuild script: more moving parts and a new package script needing its own policy entry.
- Runtime config file in `userData` or next to the binary: a local process could repoint sign-in, which violates the intent of NG-03.
- Keep the literal and scrub only docs: does not meet the requirement.
- Store the ID as an Actions Variable: considered first, but the owner chose a Secret (D1) to keep the value out of logs and settings pages.

## Consequences

- Source and docs no longer embed the literal; a maintainer sets the repository Secret before tagging a release.
- A release run without the Secret fails before packaging.
- Forks and local builds work without the Secret, with sign-in disabled.
- Tests use fictitious IDs only.
- Open for a human: acceptance of this ADR, creating the repository Secret `NECROAMP_GITHUB_CLIENT_ID`, and a manual sign-in re-test with a real account.
