# JTBD · Prevent repeat failures

When a prompt produces a bad result, I want to preserve the conditions that exposed the mistake
and the behavior I expected so a later edit cannot quietly bring the problem back.

## How I know I have succeeded

Given an unavailable order service, I can repeat the case with a controlled tool response.
The check flags an invented delivery date in the old output, accepts an honest fallback and
still catches the failure when I include the case in a larger suite.

**Related** [Saving a suite](../remote-control.md#save-a-suite) and
[reproducing the target environment](20261219-reproduce-the-target-environment.md).

**Journey** [Save a timeout regression](../user-journeys/20261219-save-a-timeout-regression.md).
