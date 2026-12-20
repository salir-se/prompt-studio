# Product development flow

Prompt Studio uses five types of [records](README.md). Start with the user's goal, follow
the existing links and update only the records affected by the change.

```mermaid
flowchart TD
    J[JTBD] -->|User goal| UJ[User Journey]
    UJ -->|Problem to solve| P[PRD]
    P -->|Smallest useful change| S[User Story]
    P -.->|Technical decision| A[ADR]
    A -.->|Design constraints| S
    S -.->|User feedback| UJ
```

The solid arrows trace a goal to a testable change. Follow the ADR branch when a technical
choice has lasting consequences. Link an existing decision when it still applies. After
delivery, compare what users actually did with the journey and revise the affected records.

## Example · Remembering why a sentence matters

| Record | What it contributes |
| --- | --- |
| [JTBD](jtbd/20261219-preserve-instruction-intent.md) | An author needs to understand why a sentence matters before changing it. |
| [User Journey](user-journeys/20261219-revisit-a-saved-reason.md) | The author reopens the project, finds the passage and checks the original reason. |
| [PRD](prd/20261219-reasoning-notes.md) | Authors need a way to keep reasons alongside instructions while keeping those reasons out of model input. |
| [User Story](user-stories/20261219-save-a-reasoning-note.md) | The author can save a reason for one passage and retrieve it later. |
| [ADR](adr/20261201-clean-prompt-markdown.md) | Storing design data in a separate JSON file keeps the prompt Markdown clean. |

If a saved reason disappears on reopen, link the existing story and add a regression test.
Revisit the ADR only if the fix changes the storage decision.

<details>
<summary>Optional reference · Full product lifecycle</summary>

This broader model shows how strategy, experiments, engineering and operations inform each
other. The additional boxes describe activities and decisions. They require no extra document
types in Prompt Studio.

```mermaid
flowchart TD
    subgraph Strategy
        V[Product Vision] --> G[Goals / OKRs]
        ICP[ICP / Personas] --> JTBD[JTBD]
    end

    %% Keep the journey and goals above the feedback arrows.
    G ~~~ UJ

    subgraph Discovery
        JTBD --> UJ[User Journey]
        UJ --> O[Problems and Opportunities]
        O --> H[Product Hypothesis]
        G --> H
        H --> EXP[Experiments]
        EXP --> PRD[PRD]
    end

    subgraph Specification
        PRD --> CAP[Capabilities]
        CAP --> BR[Business Rules]
        CAP --> FR[Functional Requirements]
        CAP --> NFR[Non-functional Requirements]
        CAP --> UX[Interaction Specification]
        BR --> FR
    end

    subgraph Engineering
        FR --> US[User Stories]
        UX --> US
        NFR --> RFC[Technical Design / RFC]
        FR --> RFC
        RFC --> ADR[Architecture Decisions]
        RFC --> CONTRACT[API and Data Contracts]
        US --> AC[Acceptance Criteria]
    end

    subgraph Delivery
        ADR --> CODE[Implementation]
        CONTRACT --> CODE
        US --> CODE
        AC --> TEST[Verification and Tests]
        CODE --> TEST
        TEST --> RELEASE[Release Plan]
    end

    subgraph Operations
        RELEASE --> ROLLOUT[Controlled Rollout]
        ROLLOUT --> OBS[Observability]
        ROLLOUT --> ANALYTICS[Product Analytics]
        OBS --> REVIEW[Outcome Review]
        ANALYTICS --> REVIEW
    end

    REVIEW -.-> H
    REVIEW -.-> UJ
    REVIEW -.-> G
```

</details>
