# Product and architecture records

Start with the question the change raises. Each collection has an index with a short description of each file.

| Question | Collection | What belongs in one file |
| --- | --- | --- |
| What is the person trying to accomplish, and why? | [Jobs to be done](jtbd/README.md) | One outcome in a specific situation |
| How does the person reach that outcome? | [User journeys](user-journeys/README.md) | One path from trigger to outcome |
| What can a person do, and how can we prove it? | [User stories](user-stories/README.md) | One independently testable behavior |
| What must the product deliver? | [Product requirements](prd/README.md) | One capability and its boundaries |
| Why did we choose this technical approach? | [Architecture decisions](adr/README.md) | One decision and its trade-offs |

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

Follow [the job of preserving intent](jtbd/20261219-preserve-instruction-intent.md) through its journey,
story and requirement to the storage decision. A change to the file format belongs in the decision record.
A change to what the user sees belongs in the story and journey.
