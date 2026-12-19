# UJ · Verify a tracking contract

**Status** Proposed

An integration developer needs an order response to always include a tracking field, even when the value
is unknown.

## Steps

1. In **Design**, identify the required order input and define a structured output whose `tracking`
   field accepts a string or `null`.
2. Mark the field required. Use **Verify sample** with a valid tracking number and with an explicit
   `null`.
3. Try a sample that omits the field. Check that the consumer’s rule rejects it, then save an accepted
   example.

## Recovery

If the omitted field passes, check the required list separately from the allowed value types. Repeat all
three samples.

## Outcome

The developer has two accepted examples and a reproducible rejection that distinguish missing data from
a missing field.

**Job** [Define a reliable interface](../jtbd/20261219-define-a-reliable-interface.md).

**Related** [Input and output contracts](../prompt-design-principles.md#input-and-output-contract-variants).
