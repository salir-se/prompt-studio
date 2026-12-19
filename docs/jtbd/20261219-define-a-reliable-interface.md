# JTBD · Define a reliable interface

When another person or system depends on a prompt’s result, I want to specify the accepted inputs
and required outputs so both sides handle incomplete or unexpected data consistently.

## How I know I have succeeded

I can show a valid example and a plausible invalid one and explain why each is accepted or
rejected. For a required tracking field, the consumer and the prompt agree on whether a missing
value should be represented by `null`, an omitted field or an error.

**Related** [Input and output contracts](../prompt-design-principles.md#input-and-output-contract-variants)
and [resolving a design question](20261219-resolve-section-questions.md).

**Journey** [Verify a tracking contract](../user-journeys/20261219-verify-a-tracking-contract.md).
