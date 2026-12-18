# Prompt Studio vocabulary

Use these names when describing Prompt Studio (PS) features in code, tests, and documentation.

## Authoring

- **Project** groups prompts, skills, shared variables, tools, and loading sequences. Studio edits a
  **working copy** so authors can review changes before sharing them.
- **Document** is an item in the Explorer. A **prompt** gives the agent instructions. A **skill** packages
  reusable instructions in a `SKILL.md` file for a particular task.
- **Explorer** navigates documents and sections. **Write** edits Markdown. **Graph** shows the structure
  of one document and lets authors focus on a single **section** defined by a heading.
- **Design** describes inputs, workflow, and expected output. A **sub-prompt** gives one section its own
  design. A **workflow** describes decisions, tool calls, and exits. Its diagram is a specification.
- **Contract** defines what a prompt or section accepts or returns. A JSON Schema can validate
  structured data against that contract.

## Loading instructions

- **Claude Code startup** predicts what will load from a launch folder. **At session start** lists full
  instructions in order. **Discovered at startup** lists descriptions available early. **On demand**
  lists instructions that wait for an event, such as opening a matching file.
- **Context graph** is an editable plan for loading documents. Editing the plan leaves the source files
  and the agent’s actual loading behavior unchanged.
- **Loading sequence** starts at an **entry point** and continues through ordered **steps**.
  A **branch** links a step to another path. Its **trigger** explains when to follow it, such as
  invoking a skill. **Overview** shows every sequence. **Focus** shows one.

## Reasoning and verification

- **Requirement** states the behavior a sentence must preserve. A **reasoning note** anchors the reason
  to the passage. It stays in the design metadata, outside the prompt sent in a normal run.
  A **review comment** tracks a discussion that can be resolved.
- **Verify** checks the prompt. An **automatic check** tests a concrete condition, such as required text.
  An **AI review criterion** describes a behavior for a model to assess. A **finding** identifies a
  potential problem.
- **Paragraph coverage** shows which passages have a reasoning note linked to a saved criterion and
  satisfy any linked required-text checks. A covered passage still needs behavioral testing.

## Running and evaluating

- **Variable** supplies a value for a placeholder. The **final prompt** is the assembled text for a run.
- **Tool definition** describes a tool and its arguments. A **binding** selects a mock response or a real
  tool call. An external **MCP server** provides tools to a run. Studio’s own MCP server lets an agent
  operate the editor, as does the **CLI**.
- **Single run** exercises one input. A **test case** pairs an input with expected results. A **test suite**
  groups cases so they can be repeated.
- **Evaluations** records outputs and check results. **Compare** runs the same suite against two prompt
  versions. An optional model judge gives a separate, advisory verdict.
