# PRD · Final prompt preview

**Status** Implemented

Authors need to tell whether variables in a reusable template will be filled as intended.

## Scope and success criteria

- Expose the canonical source and a preview with declared sample values substituted. Show unresolved
  placeholders literally.
- Keep preview operations read-only. Exclude reasoning notes from the prompt text.

## Risks and boundaries

Sample values can differ from runtime inputs. Previewing a sample neither executes the model nor
guarantees what a separate host will add.

## Delivery

- [Inspect sample substitution](../user-stories/20261219-inspect-sample-substitution.md)

## Implementation

- [src/panels/FinalPromptPanel.tsx](../../src/panels/FinalPromptPanel.tsx)
