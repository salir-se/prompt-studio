# Triage skill evaluation cases

`cases.jsonl` contains behavior-level conformance cases. Each line is one independent case.

A test harness should:

1. Create a fresh model context.
2. Load `SKILL.md` and only the required references.
3. Supply the case prompt and capability setup.
4. Capture the structured record and user-facing publication.
5. Check all `expectedProperties`.
6. Fail the case when any `forbiddenProperties` appears.

Use deterministic checks for schema shape, missing node results, publication mode, and required fields.
Use a separate judge only for semantic properties such as solution anchoring or language clarity.

Do not give the evaluator the triage agent's hidden reasoning. Judge only the record, cited evidence, and publication.
