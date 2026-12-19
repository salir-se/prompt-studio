# UJ · Share a reviewable change

**Status** Proposed

An author has corrected a handoff rule and wants a teammate to review the change through GitHub.

## Steps

1. Review the prompt and design changes. Select the relevant suite under **Share suites through Git**
   and preview the export.
2. Remove sensitive sample data. Add the reviewed suite to the project and save a Git version.
3. Confirm the intended repository and branch, then publish the authorized change through **Share** and
   open the pull request.
4. Give the reviewer the expected behavior and mock setup needed to repeat the case. Check the files in
   the PR together.

## Recovery

If the preview contains private inputs, stop the export. Replace them with representative examples and
rerun the case before sharing.

## Outcome

The reviewer can trace the rule to its rationale and repeat the case without access to the author’s
credentials or run history.

**Job** [Get a change reviewed](../jtbd/20261219-get-a-change-reviewed.md).

**Related** [Suite export boundaries](../user-guide.md#share-selected-suites-through-git).
