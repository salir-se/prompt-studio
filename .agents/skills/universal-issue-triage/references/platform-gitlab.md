# GitLab adapter

Load this adapter only when the active work-item system is GitLab.

## Mapping

| Generic concept | GitLab implementation |
|---|---|
| Work item | Issue, incident, task, or epic where supported |
| Thread | Notes, discussions, system notes, and activity |
| Metadata | Labels, assignees, milestone, weight, iteration, health status, and custom fields where available |
| Related item | Linked issue, parent, child, epic relation, or dependency where available |
| Repository evidence | Files, commits, merge requests, pipelines, jobs, releases, and `CODEOWNERS` |
| Publication record | Issue note, discussion reply, description update, or external record |

## Capability rules

GitLab capabilities vary by edition, version, namespace policy, and access token scope.
Discover capabilities before use. Do not assume that the agent can:

- edit an existing note;
- create an epic or child issue;
- change labels, weight, iteration, or assignee;
- read protected pipelines, logs, or environments;
- access a repository that is linked from another project.

Use an issue note for `append-update` mode. Use a description update only when policy permits it.
Require human or policy authority before any metadata change, related-item creation, implementation, or deployment.
