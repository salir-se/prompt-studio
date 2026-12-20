# Azure DevOps adapter

Load this adapter only when the active work-item system is Azure DevOps.

## Mapping

| Generic concept | Azure DevOps implementation |
|---|---|
| Work item | Bug, User Story, Product Backlog Item, Task, Issue, Feature, Epic, or custom work-item type |
| Thread | Discussion comments, history, revisions, and mentions |
| Metadata | State, Reason, Area Path, Iteration Path, Tags, Assigned To, Priority, Severity, and custom fields |
| Related item | Parent, Child, Related, Duplicate, Predecessor, Successor, commit, pull request, build, or other link type |
| Repository evidence | Azure Repos files, commits, pull requests, policies, pipelines, builds, releases, and ownership files |
| Publication record | Discussion comment, description field update, dedicated triage field, or external record |

## Capability rules

Azure DevOps behavior depends on the process template, inherited process, custom fields, permissions, and project policy.
Discover field names and allowed values before writing metadata.

Do not assume that:

- `Priority` and `Severity` exist on every work-item type;
- a discussion comment can be edited;
- a field accepts the same values across projects;
- repository, build, release, and work-item permissions are identical;
- a project administrator is also authorized to inspect production data.

Use a short discussion comment for `append-update` mode.
Require human or policy authority before field changes, link creation, state transitions, implementation, or deployment.
