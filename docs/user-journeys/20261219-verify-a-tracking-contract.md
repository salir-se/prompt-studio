# 20261219-verify-a-tracking-contract · Verify a tracking contract

| Scope | Description |
| --- | --- |
| Primary user | Integration developer responsible for the prompt’s structured output. |
| Trigger | A consumer needs the `tracking` key even when an order has no tracking number. |
| Job to be done | When a consumer depends on my response, I want to check unknown and missing values separately so I can prevent incompatible output. See [Define a reliable interface](../jtbd/20261219-define-a-reliable-interface.md). |
| Starting conditions | The consumer requires the key and permits a string or `null`. The developer can edit the contract and test samples. |
| Success | The developer can reproduce acceptance of a string and explicit `null`, rejection of an omitted field and explain why. |
| Map status | Proposed experience · Owner unassigned · Last reviewed 2026-12-19 UTC |

## Journey map

User questions and friction are hypotheses.

| Phase | User action & touchpoint | Question or feeling | Friction | Evidence of progress |
| --- | --- | --- | --- | --- |
| Translate the consumer rule | In **Design**, check the order input. In the output’s **Fields** view, select `tracking`, choose `string` and enable **Required** and **Allow null**. | Can a required field be empty? | Presence and type are separate constraints. | The contract specifies both key presence and allowed types. |
| Try allowed values | Use **Verify sample** with a number represented as a string and then with explicit `null`. | How do I report an unknown number? | The string “null” could mask a type error. | Both intended samples pass with their original types. |
| Remove the field | Omit only `tracking` and verify the sample again. | Does the rule actually require the key? | A different invalid field can cause a misleading failure. | The rejection identifies the missing key. |
| Keep an example | Save an accepted example and compare all three outcomes with the consumer’s rule. | Can another developer repeat this? | Keeping only the common case hides the boundary. | The developer can reproduce both successes and the specific failure. |

## Detours and handoffs

| At which phase? | What happens? | What can the user do next? | Where does the journey resume or end? |
| --- | --- | --- | --- |
| Translate the consumer rule | Two sample replies are available. | Choose **Infer from sample**, paste the replies as an array, select **Treat array as separate samples** and preview the schema. Confirm that `tracking` is required and allows null before applying. | Return to Try allowed values. |
| Translate the consumer rule | Each order contains several shipments. | Choose **Canvas** and follow `shipments` to **Items**. Select `tracking` and check its required and nullable settings on the item. | Try allowed values in a complete order. |
| Remove the field | The incomplete sample passes. | Check the required list separately from the allowed types and repeat all three samples. | Return to Translate the consumer rule. |
| Translate the consumer rule | The consumer’s treatment of unknown values is unclear. | Ask the consumer to confirm before changing the contract. | Resume after agreement or leave the contract undecided. |

## Measurement

**Proposed measures** for an observed walkthrough.

- **Unit and cohort** — One integration developer per contract requiring a nullable tracking field. Start at the first review of the consumer rule. Exclude practice attempts. Allow 24 hours per starter.
- **Completion rate** — Share of distinct starters who demonstrate two accepted samples and a repeatable missing-key rejection within 24 hours. Count only starters whose full observation window has elapsed.
- **Time to value** — From the first review of the consumer rule to two valid samples and a repeatable missing-key rejection. Report the median and 90th percentile among completers alongside the completion rate.
- **Quality check** — Replay the samples with every other field held constant and check the reason for rejection.
- **Repeat use** — After each contract revision, repeat all three checks.

## Evidence and decisions

| Observation or hypothesis | Source and date | Improvement or research question | Owner and next step |
| --- | --- | --- | --- |
| In a local walkthrough, disabling **Allow null** rejected only the second order. Restoring it accepted both orders with **Required** still checked. | Studio walkthrough · 2026-12-24 · [Light](../images/tracking-light.png) · [Dark](../images/tracking-dark.png) · [375 px](../images/tracking-375.png) | Can developers predict which example fails before changing the rule? | Change author · Repeat with a missing key after release. |
| Hypothesis — Developers may treat nullable fields as optional. | Untested · 2026-12-19 | Would separate presence and type examples improve predictions? | Unassigned · Ask developers to predict the three results before verifying them. Decision date open. |

**Related** [Input and output contracts](../prompt-design-principles.md#input-and-output-contract-variants).

## Product requirements

- [Structured prompt contracts](../prd/20261219-structured-contracts.md)

## Delivery stories

- [Edit a structured contract](../user-stories/20261224-edit-a-structured-contract.md)
- [Validate an output example](../user-stories/20261219-validate-an-output-example.md)
