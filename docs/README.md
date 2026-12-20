# Product and architecture records

Our [development workflow](product-development-flow.md) uses five types of records.
Choose the question your change raises and look for an existing answer in the matching index.
Update only the records whose answers change.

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

Link each journey to its job, the product requirements that cover it and the stories that deliver it.
Link each story back to its journey and requirement, and list the story in that PRD. For an implemented
story, link a test under **Verified by**. The collection checks verify the links. Reviewers still need
to compare the assertions with each acceptance example.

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
