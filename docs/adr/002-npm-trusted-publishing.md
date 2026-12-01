# ADR-002: Use OIDC for npm release publication

**Date**: 2026-12-02
**Status**: Proposed
**Technology Radar**: ADOPT
**Supersedes**: None
**Superseded by**: None

## Context and Problem Statement

The release workflow used `bun publish` with a stored npm token. Publishing 1.2.1 reached an interactive
account challenge, and an earlier GHCR permission failure had already prevented the npm step from running.
The publisher therefore depended on both a long-lived credential and an unrelated registry's availability.

npm recommends trusted publishing through OpenID Connect (OIDC), or staged publishing with maintainer 2FA.
The July 2026 announcement targets January 2027 for removing direct publishing with granular access tokens.
Our GitHub-hosted runner supports OIDC. npm's trusted publisher configuration requires an interactive,
2FA-authenticated setup by a package maintainer.

## Decision Drivers

- **Authentication**: Use short-lived, workflow-specific credentials for automated releases.
- **Availability**: npm publication must not depend on Docker/GHCR publication succeeding.
- **Verification**: Publish the exact tarball that passed the installed-package smoke test.
- **Recovery**: Finish an existing tagged release without moving its tag or rebuilding other channels.
- **Attribution**: A provenance statement must identify the source actually used to build the artifact.

## Considered Options

### Option 1: npm CLI with GitHub Actions OIDC (Chosen)

- **Pros**: Supported automation, no stored publish token, automatic provenance for normal tagged releases.
- **Cons**: Requires a GitHub-hosted runner and a maintainer's one-time trusted publisher setup.

### Option 2: Stage a publish for human 2FA approval

- **Pros**: Maintainer reviews each version; suitable when trusted publishing is unavailable.
- **Cons**: Every release waits for interactive approval and an additional promotion step.

### Option 3: Continue direct token publication

- **Pros**: Reuses the existing credential and tooling.
- **Cons**: Can prompt for interactive authentication and is being deprecated for automation.

## Decision

We will publish through a separate npm job in `release.yml`. It depends on release verification, uses
`id-token: write` on a GitHub-hosted runner, and publishes with npm CLI on Node 24. Bun continues to build,
package, smoke-test and run the application. The npm job has no publish-token secret or dependency on the
binary/container publication job.

Tag pushes publish automatically after verification. A manual dispatch accepts an existing stable tag,
verifies it, checks that its version matches package.json, builds and smoke-tests it, and publishes its tarball.
Manual recovery skips the binary/container job, preserving an already published release and its immutable tag.

npm's automatic provenance uses the workflow's `GITHUB_SHA`. During manual recovery that identifies the
newer workflow revision rather than the older checked-out release tag, so recovery disables that attestation.
Normal tag-triggered publication retains automatic provenance.

## Consequences

### Positive Consequences

- Automation no longer needs a reusable npm publishing credential.
- A Docker registry failure cannot prevent an otherwise verified npm release.
- The workflow can recover the unpublished npm 1.2.1 artifact from its existing source tag.

### Negative Consequences

- A maintainer must authorize `salir-se/prompt-studio`, workflow `release.yml`, on npm before publication.
- Self-hosted runners are unsupported by npm trusted publishing.
- Recovering a tag older than this workflow does not produce npm's automatic provenance attestation.

### Neutral Consequences

- Application runtime requirements and the packaged JavaScript API remain unchanged.
- Docker credentials and registry permissions are managed independently.

## Implementation Requirements

### Immediate Tasks

- [x] Add an independent OIDC npm job and a manual existing-tag recovery path.
- [x] Keep version validation and tarball smoke testing before publication.
- [x] Document the exact npm trusted publisher settings and provenance limitation.
- [ ] Configure the trusted publisher with maintainer 2FA and verify a successful registry publication.

### Future Considerations

Retire the old automation token after the trusted publisher has been verified.

## Related Decisions

This is the repository's first npm publication decision; it does not change the prompt storage decision.

## References

- [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/)
- [npm publishing deprecation announcement](https://blog.github.com/changelog/2026-07-08-npm-install-time-security-and-gat-bypass2fa-deprecation/)
- [Release workflow](../../.github/workflows/release.yml)
- [Maintainer publishing guide](../publishing.md)

---

Bun produces the application; the verified release workflow authenticates npm publication through OIDC.
