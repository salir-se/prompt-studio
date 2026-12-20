# 8. GitHub and GitHub Enterprise adapter

Load this section only for GitHub or GitHub Enterprise.

## 8.1 Mapping

| Generic concept | GitHub implementation |
|---|---|
| Work item | Issue |
| Thread | Issue comments and timeline |
| Metadata | Issue type, labels, assignees, milestone, Projects fields |
| Related item | Linked issue, duplicate reference, task list, or sub-issue when available |
| Repository evidence | Files, commits, pull requests, Actions runs, releases, CODEOWNERS |
| Publication record | Issue comment or issue-body update |

## 8.2 Publication

When comment editing is available, the adapter may use:

```html
<!-- triage:current -->
```

Store the returned comment identifier. Do not depend on the marker alone.

When editing is unavailable:

- add a short `Triage update` comment;
- state which earlier conclusion it supersedes;
- include only new evidence, corrections, current cause status, verification, and next action;
- keep the canonical record outside GitHub when possible.

When comments are unavailable, use an external record or return output to the orchestrator.

## 8.3 Permissions

Use read permissions for analysis.

Require human or policy authorization before:

- changing labels, issue type, Projects fields, priority, assignee, or milestone;
- closing an issue;
- confirming a duplicate;
- creating a related issue;
- dispatching a write-capable workflow;
- implementing or deploying a change.

GitHub Enterprise hosts can have different APIs and feature availability. Discover capabilities before use.

---
