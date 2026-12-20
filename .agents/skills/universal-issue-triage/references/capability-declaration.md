# 3. Capability declaration

The orchestrator must provide capabilities. Do not assume missing capabilities.

```yaml
system:
  platform: other
  itemReference: "WORK-123"
  repositoryRevision: "unknown"

capabilities:
  readItem: true
  readThread: true
  searchItems: true
  searchCode: false
  readDocumentation: false
  readBuildsAndTests: false
  runLocalTests: false
  runExactJourney: false
  runReadOnlyAdminDiagnostic: false
  requestPrivilegedDiagnostic: false
  addPublicationRecord: true
  editPublicationRecord: false
  updateItemDescription: false
  updateMetadata: false
  createRelatedItem: false
  startImplementation: false

publication:
  preferredMode: "append-update"
  canonicalRecordReference: null

constraints:
  allowedEnvironments: []
  allowedTenantsOrProjects: []
  prohibitedData: []
  exclusiveResources: []
```

When a capability is unavailable:

- state the limitation;
- do not claim that the action occurred;
- choose a safe alternative;
- ask for the smallest missing input or permission.

---
