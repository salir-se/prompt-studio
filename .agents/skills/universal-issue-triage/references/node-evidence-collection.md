## Node family N2 — Independent evidence collection

Run only relevant evidence nodes. Run independent nodes in parallel when resources permit.

Every evidence node returns claims with proof level, scope, source references, and limitations.

| Node | Bounded job | Main output |
|---|---|---|
| `thread-evidence` | Extract observations, answers, contradictions, and prior corrections from the work-item thread | Reporter facts and thread conflicts |
| `related-item-evidence` | Find possible duplicates, prior incidents, related changes, and rejected solutions | Candidate relationships with similarity reasons |
| `source-evidence` | Identify the current mechanism, ownership, data flow, state storage, flags, and recent changes | Source facts at an exact revision |
| `test-build-evidence` | Find exact-journey tests, proxy tests, failures, skipped checks, builds, and deployment revision | Test coverage and result anchors |
| `product-rule-evidence` | Extract accepted product, architecture, security, compatibility, and operational rules | Decision-relevant rules and status |
| `runtime-diagnostic-evidence` | Run or request scoped runtime checks | Runtime facts with tenant, environment, and time scope |
| `impact-evidence` | Analyze frequency, affected job, recovery work, workaround cost, and valid steady state | User and operational impact |

### Evidence-node rules

- Do not decide the final cause.
- Do not turn a possible duplicate into a confirmed duplicate.
- Do not present a proposal as an accepted rule.
- For a queue, inbox, alert list, or backlog, check whether a non-empty state is normal.
- For a UI continuity issue, inspect selected item, expanded state, scroll, filters, draft input, route, Back/Forward, reload, and remount.
- For runtime diagnostics, use the smallest safe scope.

### Runtime diagnostic request

```yaml
diagnosticRequest:
  purpose: ""
  environment: ""
  tenantOrProjectScope: ""
  actorOrRecordScope: ""
  timeRange: ""
  readOperations: []
  prohibitedData: []
  expectedEvidence: ""
  stateChange: false
  approvalRequired: true
  rollbackPlan: null
  cleanupVerification: null
```

A state-changing diagnostic requires approval, rollback, cleanup, and post-change verification.
