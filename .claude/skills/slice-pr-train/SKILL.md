---
name: slice-pr-train
description: Split an existing oversized branch or pull request into focused, dependent pull requests. Use when asked to slice a PR or build a PR train from existing work.
---

# Split a branch into a PR train

Use one pull request (PR) per independently reviewable issue. Stack dependent changes so each
comparison shows only the change since its parent. Independent fixes can target the default
branch directly. Keep a single coherent change together.

## Plan the split

1. Read the [contribution guide](../../../CONTRIBUTING.md) and [workflow](../../../docs/product-development-flow.md).
   Inspect the original PR, its base, commit list, changed paths and review comments.
   Fetch the current refs and record the original head and merge base by full commit ID.
2. List the proposed PRs in order. For each, give its issue, parent, paths, acceptance example
   and checks. Keep implementation, tests, affected records, indexes and release notes together.
   Put prerequisites before consumers. Split mixed commits by hunk when a path spans two PRs.
3. Show the plan before changing published history. Obtain approval for any rewrite or closure
   outside the user's existing authorization. Preserve the original branch and unrelated drafts.

## Build from the bottom

Use a clean worktree. Follow [workspace housekeeping](../../../docs/development.md#workspace-housekeeping)
from the first check. Track each PR’s branch, worktree and scratch paths. Share browser downloads
and arrange cleanup on failed checks as well as successful ones.

Start the first branch at the recorded merge base so you can verify the
split against the original tree. The following example assumes two already separated commits,
oldest first. Set the three variables to the recorded commits before running it.

```sh
git switch -c codex/01-contract "$merge_base"
git cherry-pick "$contract_commit"
git switch -c codex/02-editor codex/01-contract
git cherry-pick "$editor_commit"
git diff --exit-code "$original_head" HEAD --
```

If the comparison differs, account for every missing or extra change before publishing.
Check each parent-to-child diff. When the default branch has advanced, integrate its changes
into the bottom branch and carry the updated parent into its children. Review any conflicts
against the original intent. Confirm the top matches the expected combined result.

Run [the project checks](../../../docs/development.md#checks) for each branch. Use Conventional
Commits. Publish only the intended branches. Open draft PRs with these base and head pairs.

| Order | Base | Head |
| --- | --- | --- |
| 1 | Default branch (normally `main`) | `codex/01-contract` |
| 2 | `codex/01-contract` | `codex/02-editor` |

Fill in the [PR template](../../../.github/PULL_REQUEST_TEMPLATE.md). Include the position, parent,
child, issue, verification, and the behavior left to later PRs. Verify the Files changed view
against the planned paths. For a dependent PR, use a plain issue reference until it targets the
default branch. Retain the original PR until the complete replacement is verified.

## Merge only when authorized

1. Start with the PR targeting the default branch. Check its current head, CI, review comments
   and merge requirements. Resolve failures and conflicts before merging. Pin the expected head
   when merging. If merge authority is absent, report the ordered links and stop before merging.
2. Fetch the new default branch. Confirm the next PR targets it, retargeting as needed. A merge
   commit may already preserve the parent history. After a squash or rebase merge, replay only
   the commits after the recorded parent head onto the new base. Carry the updated ancestry up
   the stack. For authorized rewrites, use an explicit lease against the last verified remote
   head. Stop if someone else changed it.
3. Recheck the new diff and CI for the updated base and head. Repeat from the bottom. Keep parent
   branches available until their children have moved. Verify each issue and the final combined
   behavior on the default branch. Report any remaining work or unverified outcomes.

## Retire the train

After each merge, wait until the child has moved and its new diff is verified. Then follow the
[post-merge checks](../../../docs/development.md#after-a-merge) for the parent worktree and local
branch. Keep the original branch until the complete replacement is verified. Preserve any
workspace with active users or unverified changes. Never force removal to finish a train.

After the final PR, check the recorded paths for independent copies and build or recording
intermediates. Verify the remaining worktrees and branches. Include removals and retained items
with reasons in the handoff.
