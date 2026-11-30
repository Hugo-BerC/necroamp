# Shared contract changes

Policy: `docs/engineering/shared-ownership-policy.md` 3.3. Newest entries last.

## 1. Baseline: `app:get-info` (Desktop Foundation, M3)

Initial contract, treated as the baseline per ADR 0005 review finding C-2. Later channels (library, playlist, skins, window, menu) were added with their own specs and reviews.

## 2. NecroGit contracts (proposed, not implemented)

- Status: PROPOSED. Becomes effective when T1 and T1a land and necro-architect reviews them.
- Additive. No existing channel or schema changes.
- New: `src/shared/github/**` (schemas, limits, errors), 15 request channels and one push event (`github:state-changed`), listed in `docs/requirements/necrogit/design.md` section 4. New `necroamp.github` preload group.
- Security impact: first network-capable feature. Security review required (T5.4). ADR 0013.
- Owners: github-engineer (schemas), desktop-engineer (channels, preload). Reviewer: necro-architect.
- Consumers: renderer adapter and `features/necrogit` (frontend-engineer).
- Test impact: preload key-set test, static source policy exemption for `src/main/github/transport/`, new property tests.
