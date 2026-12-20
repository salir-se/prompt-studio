# Development

[Back to README](../README.md)

## Requirements

Use the [Bun canary](https://bun.com/docs/installation#canary-builds) channel for development and CI.
The 1.5.0 canary includes the built-in linter. Run `bun upgrade --canary` in a dedicated Bun installation
and check `bun --revision` before installing dependencies. CI and release jobs read `.bun-version`.
The Dockerfile pins the builder and runtime canary images by digest. The published npm package still supports
Bun 1.4.4 or newer.

```bash
bun install
bun run dev          # Vite dev server on http://127.0.0.1:5273, editing examples/starter
STUDIO_REPO_ROOT=/path/to/prompts bun run dev   # edit another project
```

The dev server binds to `127.0.0.1` only. That is a security boundary: the server reads and writes project
files for whoever can reach it. `src/undeployable.test.ts` fails if the binding is widened.

## Run the standalone app

Use the Vite editor above for changes to shared UI or the starter catalog. To exercise project import,
local recovery, Run, or Evaluations against your checkout, launch the full app from the repository root.

```bash
bun run build
STUDIO_REPO_ROOT="$PWD" STUDIO_STATIC_DIR="$PWD/dist" \
  STUDIO_MANIFEST_PATH="$PWD/src/manifest/default.manifest.json" bun server/main.ts
```

Open `http://127.0.0.1:5273/` and check that **Your prompts** shows the intended project. Stop any
other Studio instance you started on that port before switching modes. Keep the server on loopback.
Rebuild after frontend changes and reload the tab. Restart the server after server changes.

## Repository layout

| Path | What it holds |
|---|---|
| `src/` | The React 19 editor (Vite, Tailwind CSS 4, shadcn/ui primitives). |
| `server/` | The local HTTP server: static files, file bridge, Git projects, runs, evaluations, MCP, GitHub publishing. |
| `cli/` | The control-channel CLI (`bun run ps`). |
| `packages/mcp-server` | The MCP server (`bun run mcp`) that lets AI agents drive the open editor. |
| `src/release/` | The single-file binary entry point and the `update` command. |
| `packages/prompts` | Prompt engine: prompt trees, designs, placeholders, verification profiles, blueprint serialization. |
| `packages/agent` | LLM provider adapters, the one-shot call, the tool-calling loop, and the MCP HTTP client. |
| `packages/prompt-graph-ui` | The graph canvas and prompt text components. |
| `packages/ui` | Shared UI primitives. |
| `packages/help-system`, `markdown`, `markdown-editor` | In-app help, Markdown rendering, and the Markdown editor. |
| `packages/observability`, `types` | Structured logging and shared type shapes. |
| `examples/starter` | A neutral example prompt project. |
| `examples/order-status`, `examples/order-status-start` | The finished and the empty project of the zero-to-hero course. |
| `demos/course` | Narration, shot lists and fake-model specification for the course videos. |
| `tests/e2e` | Playwright journeys against the real dev server. |

## Issues and pull requests

Use [Universal Issue Triage](../.agents/skills/universal-issue-triage/SKILL.md) for GitHub issues.
Invoke `$universal-issue-triage` in Codex or `/universal-issue-triage` in Claude Code.
Both use the same [GitHub adapter](../.agents/skills/universal-issue-triage/references/platform-github.md).

Start with the issue and its discussion. Identify what the reporter was trying to do and
where progress stopped. Distinguish the reported symptoms from what you reproduced.
If you tested a different setup, describe the difference. Record supporting evidence,
remaining uncertainty and one next action in a single triage update. Keep credentials,
private paths and prompt contents out of GitHub. Publish only when authorized.
Hand off confirmed work to the implementation workflow separately.

Reproduce the reported workflow and update the issue with the expected and observed behavior before
editing the implementation. Keep one pull request per issue. Start a bug fix with a failing regression
test. For changes to saved work, reopen the project and check the result, including any unsaved drafts
that should survive navigation.

Follow [CONTRIBUTING.md](../CONTRIBUTING.md) for documentation, changelog, and review requirements.
For UI changes, include screenshots in light and dark themes and at a width of 375 px.

## Workspace housekeeping

Keep the primary checkout. Record each temporary path, branch and purpose when you create it.
Use `git worktree list --porcelain` to check registered worktrees. Track independent clones and
exported source trees separately because Git omits them from that list.

### During a run

- Use one shared Playwright browser cache per user across worktrees. Install the required revision
  once. Keep the same cache path when tests use an isolated home directory.
- Create scratch directories with `mktemp -d` or `mkdtemp`. Register cleanup immediately with
  a shell exit trap, `finally` or a test teardown hook. Stop child processes, keep useful failure
  evidence, then remove only that run’s scratch files on success, failure or cancellation.
  After a crash, check the recorded paths for leftovers.
- Validate the replacement before retiring a build. Keep the latest successful build per target,
  published assets and unique recordings or inputs. Remove superseded builds, duplicate downloads
  and reproducible recording intermediates. Inspect ignored files too. `.output/` can contain
  saved Studio projects, drafts and release evidence.

### After a merge

1. Fetch the default branch and confirm the PR merged. Move dependent PRs first. Keep branches
   needed for verification, review or rollback.
2. Check for active processes, locks, stashes, local commits, staged and unstaged changes,
   untracked files and ignored data. Review `git -C "$worktree" status --short --ignored`
   before removal. Compare independent copies with the recorded commit.
   Preserve unique changes and verify they can be recovered before removing a copy.
3. From the primary checkout, retire each clean, unused worktree and merged local branch.
   The following example assumes a normal merge into `main` and an up-to-date primary
   checkout on `main`. Set `worktree` and `branch` to the verified path and local branch.

   ```sh
   test "$(git -C "$worktree" symbolic-ref --short HEAD)" = "$branch" &&
     git merge-base --is-ancestor "refs/heads/$branch" origin/main &&
     git worktree remove "$worktree" &&
     git branch -d -- "$branch"
   ```

   For a branch without a worktree, check ancestry before running `git branch -d`.
   If ancestry is unclear after a squash or rebase, or Git refuses removal, keep the branch
   for review. Avoid forced deletion and leave remote branches alone.
4. Verify `git worktree list`, `git branch --merged origin/main` and the recorded scratch paths.
   Report what was removed and why anything remains.

## Checks

`bun run ci` covers the static checks, app and package tests, and build. Run the affected Playwright
journeys separately. For example, `bun run test:e2e -- mcp-annotations.spec.ts` exercises reasoning notes
through the browser, CLI, and MCP.

```bash
bun run lint         # bun lint + bun fmt --check
bun run typecheck    # bun check (tests and stories excluded; tests are type-checked when they run)
bun run test         # Vitest: the app, server, CLI, and scripts
bun run test:packages
bun run test:e2e     # Playwright (run `bunx playwright install chromium` once)
bun run build        # production SPA into dist/
bun run check:public-content   # refuses private content markers in tracked files
```

Tests follow a Given / When / Then comment structure. A feature has one *outcome test* that drives the real
entry point (a route, the CLI, the binary) and asserts the effect the user asked for; tests that only assert a
skip or a fallback do not count as that test.

## Releases

See [Publishing Prompt Studio](publishing.md) for npm trusted publisher setup, stable releases, staged
approval, existing-tag recovery, Docker credentials, and publication verification.

Build and try the image locally:

```bash
docker build -t prompt-studio:local .
docker run --rm -p 127.0.0.1:5273:5273 -v "$PWD/examples/starter":/repo prompt-studio:local
```

## Recording tutorials

Tutorial videos are [Argo](https://www.npmjs.com/package/@argo-video/cli) Playwright scripts in `demos/`
(`<name>.demo.ts` + `<name>.scenes.json` with the narration). The getting-started tutorial drives the real MCP
server and a deterministic local test model, so every take is the same.

```bash
bun run build
bun run demo:take -- getting-started                      # local Kokoro voice, free
ARGO_TTS=elevenlabs bun run demo:take -- getting-started  # publish render, needs ELEVENLABS_API_KEY
DEMO_SCREENSHOTS=docs/images bun run demo:take -- getting-started  # also refresh the tutorial screenshots
```

`demo:take` starts a fresh server with an empty profile, records, and stops it. Output goes to
`.output/argo-videos/getting-started/`.

### Refreshing the README gallery

The "See it in action" images in the README come from `demos/readme-screenshots.ts`. It builds the app, starts a
fresh server with an empty profile on port 5274, opens a fresh Git copy of `examples/starter`, connects the local
test model from `demos/helpers/tutorial-model.ts`, and drives the real UI to each state. It needs `ffmpeg` on
`PATH` (2x captures are downscaled to 1600 px wide).

```bash
bun run screenshots                                     # rewrite docs/images/*.png
SCREENSHOTS_ONLY=ai-review,graph-checks bun run screenshots  # only these images
SCREENSHOTS_DIR=.output/shots bun run screenshots       # write elsewhere to compare first
```

Runs are pixel-stable except the Git commit hashes shown in `evaluations-compare.png`. Open every image before
committing it.

## Maintainer secrets

Release secrets are stored in `.env.secrets.json`, encrypted with [sops](https://github.com/getsops/sops) and
[age](https://age-encryption.org/). The file in the repository holds only ciphertext; `.sops.yaml` names the age
public recipient. Contributors do not need any of this: without the age key, mise skips decryption and every
command works as usual.

| Variable | Purpose |
|---|---|
| `NPM_PUBLISH_TOKEN` | Legacy local npm credential; automated releases use OIDC trusted publishing. |
| `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | Docker Hub account `salirse` and its personal access token (Read & Write) for pushing `salirse/prompt-studio`. The release workflow reads the same values from GitHub secrets of the same names. |

To use the secrets, a maintainer:

1. Installs [mise](https://mise.jdx.dev) and runs `mise trust && mise install` in the repository.
2. Places the age private key at `.secrets/mise-age.txt` (gitignored; mode `0600`). Never commit it; the
   content guard rejects any file containing an age secret key.
3. Enters the folder in a shell where mise is active (`eval "$(mise activate bash)"`). mise then exports
   the decrypted local credentials and clears them when you leave. Automated npm publication uses OIDC.
   See the [staged publishing procedure](publishing.md#stage-a-package-for-human-approval) for local candidates.
   Without shell activation, prefix commands needing the local secrets with `mise exec --`.

Edit secrets with `mise exec -- sops edit .env.secrets.json`. CI does not read this file; npm publication uses
trusted publishing. Retire legacy local credentials after the OIDC publisher has been verified.

## Review evidence

Start with the [existing records](README.md) and agree on a Given/When/Then example in the story
or issue. For a bug, reproduce it at the real entry point and run the regression test before
changing the implementation. Keep the failing observation and the passing result in the PR.
A separate failing commit is unnecessary. For documentation or maintenance, describe the prior
state and how you checked the change.

The [PR template](../.github/PULL_REQUEST_TEMPLATE.md) uses one line per field. For example, a
test-only repair could include the following block.

```text
Closes #101
Impact: internal
Before: The isolated loopback test returned HTTP 500 without dist.
After: The test passed in a clean checkout and the packaged editor still launched.
Records: Test setup only. Product behavior is unchanged.
UI: none
```

- Link the issue and the affected records. Use `Impact: user-visible` for changes users experience.
  Add or revise a bullet under **Unreleased** and update the README or user guide.
- Use `UI: changed` for visible interface changes. Supply links on the `Light:`, `Dark:` and `375px:`
  lines. Markdown image links work. For a component or style refactor, explain the absence of a
  visual change on the same line, for example `UI: none — extracted a helper`.
- Use Conventional Commits for each non-merge commit. The contribution check runs on PR edits
  and pushes. Automated Dependabot PRs keep their generated description and run the main CI suite.
- Reviewers compare the evidence with the actual change. The check cannot establish test order,
  interpret screenshots or decide whether the declared impact is accurate. If evidence is missing,
  report the gap and repeat the check before merging.

After delivery, the change author records observed results in the affected journey and opens a
separate issue for new findings. Keep unobserved outcomes marked as hypotheses.
