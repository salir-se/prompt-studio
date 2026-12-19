# Product and architecture records

Start with the question the change raises. Each collection has an index with a short description of each file.

Follow the [product development flow](product-development-flow.md) from strategy to rollout.
Use the outcome review to revisit the hypothesis, the user journey and the goals.

| Document | Primary question | Perspective |
| --- | --- | --- |
| [JTBD · Jobs to Be Done](jtbd/README.md) | Why does the user need something? | Motivation |
| [User Journey](user-journeys/README.md) | How does the user achieve their goal? | Experience |
| [PRD · Product Requirements Document](prd/README.md) | What should we build and why? | Product |
| [User Story](user-stories/README.md) | What incremental value should we deliver? | Delivery |
| [ADR · Architecture Decision Record](adr/README.md) | Why did we choose this technical approach? | Engineering |

A job can lead to several journeys. A single journey may need several capabilities, and each
capability can be delivered in small, independently testable stories. Link an ADR when a
technical choice has consequences worth preserving. Keep each answer in its own record.

## During development

1. **Before coding**, search the indexes. Follow the links from the user’s job to the affected behavior.
   Describe the outcome in the job and the evidence you would need to recognize success.
2. **As behavior changes**, create or update the affected story and PRD in the same PR. Update the journey when
   the path changes, the job when the desired outcome changes, and the ADR collection when a consequential
   technical choice changes. A fix that restores documented behavior can link the existing story and regression test.
3. **Before review**, check the records against the product and tests. Include links to the affected records
   in the PR. Run `bun run test scripts/documentation-collections.test.ts` to check the indexes and local file links.

## How to add a record

- Give each record one responsibility. If two parts could change or be accepted independently, split them.
- Name the file `YYYYMMDD-short-name.md` using its creation date in UTC and a descriptive lowercase slug.
  Records created on the same day share the date. The full path identifies each record. Keep it stable
  across revisions. If the same subject already exists, update it or link a successor for a new decision.
- Start with one top-level heading. Add a link and one-sentence description to the folder’s `README.md`.
  Use the title as link text so readers can distinguish records created on the same day.
- Put the authoritative statement in one file. Use relative Markdown links with a named relationship elsewhere.
  **Depends on** means a prerequisite. **Related** means useful context. **Verified by** points to
  executable evidence. Use **Supersedes** to preserve decision history.
- Keep jobs independent of implementation status. Assess product coverage separately against the
  success criteria in each job. Mark journeys, stories and PRDs **Proposed**, **In progress**, or
  **Implemented**. Cite the source, test, or user report behind the claim. ADRs have their own lifecycle.

## Example

An author needs to [preserve instruction intent](jtbd/20261219-preserve-instruction-intent.md).
The [journey](user-journeys/20261219-revisit-a-saved-reason.md) follows the author back to the
passage after reopening a project. The [PRD](prd/20261219-reasoning-notes.md) defines how notes
stay outside normal model input. The [story](user-stories/20261219-save-a-reasoning-note.md)
delivers saving and retrieving a note. The [ADR](adr/20261201-clean-prompt-markdown.md)
explains why the design travels in a separate JSON file.
