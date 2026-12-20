# Worked example: work context is lost after navigation

## Report

A user says that large cards fill the top of a page. The issue proposes moving the cards into separate tabs.
Later, the user explains the actual pain: after changing a tab and returning, the cards expand again. The user must collapse them, scroll down, and find the previous conversation.

## Incorrect analysis

> The cards are large. Move them into separate tabs.

This analysis accepts the proposed solution before it defines the job.

Another incorrect analysis is:

> The source saves the collapsed state, so the application remembers it.

This statement confuses source evidence with user-outcome evidence.

## Correct problem frame

- **Actor:** A sales operator.
- **Situation:** The operator returns after checking another tab.
- **Desired progress:** Continue the previous conversation.
- **Interrupted step:** Resume work on the conversation list.
- **Lost context:** Card state, scroll position, and possibly the selected conversation.
- **Recovery work:** Collapse, scroll, search, and reconstruct the previous position.
- **Success outcome:** Return directly to the previous working position.

## Causal targets

- **User-pain target:** Why must the operator repeat recovery work?
- **Technical-failure target:** Why is the working context not restored after this route journey?
- **Escape target:** Why did tests or review not detect this journey?

Do not ask why the queues are non-empty unless that is a separate concern.

## Responsible hypothesis

**Hypothesis:** A route change recreates the card with a different persistence key.

**Verification:**

1. Record the card key before navigation.
2. Change to another tab.
3. Return to the original tab.
4. Record the card key again.
5. Read the stored collapse entry for both keys.

**Expected if true:** The key changes, and the component reads another storage entry.

**Expected if false:** The key is stable. Inspect state initialization and later resets.

## Solution-fit result

- Preserve the collapsed state: direct and narrow.
- Restore collapse, scroll, and selection: direct and more complete.
- Move cards to separate tabs: direct but broader product change.
- Empty the queues: partial and temporary; a non-empty queue can be valid.
