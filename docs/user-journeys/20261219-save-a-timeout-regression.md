# UJ · Save a timeout regression

**Status** Proposed

A tester has a failing prompt that promises a delivery date after a lookup times out.

## Steps

1. Create a case in **Evaluations → Test suites** with a safe order request and a controlled timeout
   response.
2. Define an expected fallback and a check that rejects the known invented delivery date. Save the case.
3. Run the case against the failing version and inspect the failure. Run it again after correcting the
   prompt.
4. Reopen the suite and confirm the same inputs and expectations are available for the next revision.

## Recovery

If both versions pass, inspect the captured tool mode and the actual replies. Strengthen the check
against the observed failure before relying on it.

## Outcome

The tester has a repeatable case that flags the known bad answer and accepts the intended fallback.

**Job** [Prevent repeat failures](../jtbd/20261219-prevent-repeat-failures.md).

**Related** [Saving reusable cases](../remote-control.md#save-a-suite).
