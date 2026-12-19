# JTBD · Inspect the final model input

When a prompt combines a template, variables and instructions from several places, I want to
inspect the text prepared for a specific request so I can catch mistakes before a model call.

## How I know I have succeeded

I can trace a customer message to its position in the assembled text, spot an unresolved
placeholder and confirm that private author notes stay out of the request. The reusable template
still contains its original placeholders.

**Related** [Shared variables](../prompt-design-principles.md#shared-variables-and-tools) and
[the project workflow](../user-guide.md#project-workflow).

**Journey** [Preview a customer message](../user-journeys/20261219-preview-a-customer-message.md).
