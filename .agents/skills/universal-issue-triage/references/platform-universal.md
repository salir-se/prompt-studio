# 7. Universal platform adapter contract

Map the active platform to these generic concepts:

| Generic concept | Meaning |
|---|---|
| Work item | Issue, bug, task, ticket, story, incident, or request |
| Thread | Comments, discussion, history, or updates |
| Metadata | Type, state, labels, tags, area, iteration, priority, owner |
| Related item | Duplicate, parent, child, dependency, or linked work |
| Repository evidence | Source, tests, configuration, documents, commits, builds |
| Publication record | Comment, note, description update, or external record |

The core graph must not depend on platform-specific names.

The adapter must declare:

- read and write capabilities;
- publication modes;
- item and thread identifiers;
- repository and build access;
- available relation types;
- metadata fields;
- permission limits;
- rate limits and exclusive resources.

Do not assume:

- comments can be edited;
- descriptions can be changed;
- labels or fields exist;
- source code is on the same platform;
- related items use one common model;
- the current identity has administrator rights.

---
