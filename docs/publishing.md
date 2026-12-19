# Publishing Prompt Studio

[Back to README](../README.md) · [Development](development.md) · [Release workflow](../.github/workflows/release.yml)

Stable releases publish `@salir/prompt-studio` to npm, binaries to GitHub Releases, and images to
`ghcr.io/salir-se/prompt-studio` and `docker.io/salirse/prompt-studio`. Bun builds, tests and runs the
application. The npm CLI publishes the tested tarball using GitHub Actions OpenID Connect (OIDC).

## Pull request previews

Install the [pkg.pr.new GitHub App](https://github.com/apps/pkg-pr-new/installations/new) for
`salir-se/prompt-studio` once. The [CI workflow](../.github/workflows/ci.yml) needs only read access
to repository contents. The app posts and updates the PR comment.

After the `check` job passes, `preview` builds the PR head as `@salir/prompt-studio` version
`0.0.0-preview.<head-sha>`. It smoke-tests the tarball under Bun and uploads it unchanged to
pkg.pr.new. The editor, CLI and MCP server ship together. Previews are public and leave npm's
`latest` tag untouched.

To try a trusted change, copy the commit-specific URL from the PR comment and run the following
in an empty directory with Bun installed. This keeps preview dependencies out of your project.

```bash
bun add '<URL from the PR comment>'
bun run prompt-studio --repo /path/to/your/prompt-project
```

## Configure npm once

A package maintainer must open the [npm package settings](https://www.npmjs.com/package/@salir/prompt-studio/access)
and authorize this GitHub Actions trusted publisher with interactive 2FA:

| Setting | Value |
|---|---|
| Organization/user | `salir-se` |
| Repository | `prompt-studio` |
| Workflow filename | `release.yml` |
| Environment | Leave empty |
| Allowed actions | Enable direct publishing (`npm publish`); a stage-only grant is insufficient |

Complete the first successful publication within two days of creating the configuration, or recreate it.
The generated npm manifest's repository URL must remain `git+https://github.com/salir-se/prompt-studio.git`.
See [npm's trusted publishing requirements](https://docs.npmjs.com/trusted-publishers/).

The workflow uses a GitHub-hosted `ubuntu-24.04` runner, `id-token: write`, Node 24 and npm CLI 12.2.3.
It does not read `NPM_TOKEN` or require `npm login`. npm trusted publishing currently excludes self-hosted
runners. An npm identity check such as `npm whoami` does not verify that OIDC publication is configured.
Keep the legacy credential until a real OIDC publication succeeds, then retire it.

This procedure follows npm's [July 2026 publishing announcement](https://blog.github.com/changelog/2026-07-08-npm-install-time-security-and-gat-bypass2fa-deprecation/):
use OIDC for automation, or staging with human approval. The announcement targets January 2027 for removing
direct granular-token publishing; it does not say all token publication already stopped in July 2026.

## Publish a stable release

1. Update `package.json` and `CHANGELOG.md` in a reviewed PR. Run the checks in the
   [development guide](development.md#checks), including the package tests and public-content guard.
2. Merge the PR and tag its commit. Use a new stable version matching `package.json`, for example:

   ```bash
   git switch main
   git pull --ff-only
   git tag -a v1.2.2 -m 'Prompt Studio 1.2.2'
   git push origin v1.2.2
   ```

3. Follow the [Release workflow](https://github.com/salir-se/prompt-studio/actions/workflows/release.yml).
   Verification runs against the tag. After it passes, the npm, GitHub Release, GHCR and Docker Hub jobs run independently.
4. Verify each channel below before announcing the release. A GitHub Release appearing does not prove that
   the subsequent container push or the independent npm job succeeded.

The npm job checks the version, builds with `bun run build:npm-package`, and runs
`bun run smoke:npm-package`. It publishes that exact tarball from `.output/prompt-studio-npm/package`:

```bash
npm publish "salir-prompt-studio-$VERSION.tgz" --access public --tag latest
```

This command runs inside the OIDC-enabled job. Tag-triggered publication includes npm provenance.
Use the workflow rather than copying the command into a local shell with an old token.

Docker Hub requires GitHub secrets `DOCKERHUB_USERNAME=salirse` and `DOCKERHUB_TOKEN` with Read & Write scope.
Without both secrets the workflow targets GHCR only. GHCR uses the job's `GITHUB_TOKEN` with `packages: write`;
the existing container package must also grant this repository access. See [maintainer secrets](development.md#maintainer-secrets)
for the encrypted local credential store.

## Recover GitHub Container Registry publication

If login succeeds but the push fails with `permission_denied: read_package`, open the
[container package settings](https://github.com/orgs/salir-se/packages/container/prompt-studio/settings)
as a package administrator. Under **Manage Actions access**, add `salir-se/prompt-studio` and select
**Write**. [GitHub documents the package-level grant](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility).
Package visibility is separate. Leave it unchanged when repairing a push.

To rebuild and push only the latest stable GitHub release to GHCR, run

```bash
gh workflow run release.yml --ref main -f tag=v1.4.0 -f target=ghcr
```

Replace the example tag with the current release. The workflow verifies the tag, checks it against
GitHub's latest release and publishes both the version and `latest` to GHCR. It skips Docker Hub,
npm and the GitHub Release assets. For a failed standalone GHCR job, **Re-run failed jobs** also works.

## Recover npm publication for an existing tag

Once this workflow is on `main` and the trusted publisher is configured, recover an unpublished npm version
without moving its tag or recreating binaries and containers:

```bash
gh workflow run release.yml --ref main -f tag=v1.2.1
```

The dispatch verifies the selected stable tag, checks its package version, builds and smoke-tests it, then
publishes to `latest`. Confirm that this is the version intended for `latest` before dispatching. npm versions
cannot be overwritten; if the version already exists, inspect it instead of repeating publication.

Manual recovery disables automatic provenance: npm records the dispatch's `GITHUB_SHA`, which identifies
the newer workflow commit rather than an older checked-out release tag. The recovered package therefore
has no npm provenance attestation. Normal tag pushes retain provenance. See [the npm publishing decision](adr/20261202-npm-trusted-publishing.md).

## Stage a package for human approval

Use [npm staged publishing](https://docs.npmjs.com/staged-publishing/) when a maintainer should review each
candidate, including local recovery when OIDC is unavailable. Use npm CLI 12.2.3 with a compatible Node
version (the workflow uses Node 24), a publish-capable npm account, and 2FA enabled.

From the exact intended source tag, build and test a candidate. Replace the example version with the
candidate's version; use `next` for a prerelease and `latest` for a stable release:

```bash
bun install --frozen-lockfile
bun run build:npm-package -- --version 1.2.2-rc.1
bun run smoke:npm-package
cd .output/prompt-studio-npm/package
npm login
npm stage publish ./salir-prompt-studio-1.2.2-rc.1.tgz --access public --tag next
```

Record the returned stage ID. Inspect its version, dist-tag, contents and integrity before approving:

```bash
npm stage view <stage-id>
npm stage download <stage-id>
npm stage approve <stage-id>
```

Approval requires a maintainer's interactive 2FA. A stage is not a published release until approval succeeds.
Use `npm stage reject <stage-id>` to discard it. The release workflow above uses direct OIDC publication;
staging is an alternative procedure, not an extra automatic step.

## Verify publication

For the released version (replace `1.2.1` as needed):

```bash
npm view @salir/prompt-studio@1.2.1 version dist.integrity dist.tarball --json
npm view @salir/prompt-studio dist-tags --json
gh release view v1.2.1 --repo salir-se/prompt-studio
docker buildx imagetools inspect salirse/prompt-studio:1.2.1
docker buildx imagetools inspect salirse/prompt-studio:latest
docker buildx imagetools inspect ghcr.io/salir-se/prompt-studio:1.2.1
```

Confirm the npm version and intended `latest` tag, and compare the registry integrity with the smoke-tested
tarball's SHA-512 integrity. Inspect normal tag publications for provenance on npm. For containers, check
both `linux/amd64` and `linux/arm64`, and compare `latest` with the intended version digest in each registry.
Finally, install the version from npm and run its launcher under Bun; pull the published image and check
its health endpoint and editor. Build logs alone do not verify registry delivery or runtime behavior.

If npm authentication fails, check the exact trusted publisher fields, direct-publish permission, hosted
runner, `id-token: write`, and CLI version. `E_STAGE_REQUIRED` means the credential allows staging only;
follow the staging procedure. A GHCR `permission_denied: read_package` error concerns container package
access, so resolve that registry permission separately from npm authentication.
