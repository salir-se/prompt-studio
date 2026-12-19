# Product development flow

Start with the user’s motivation and the product goal. Follow the solid arrows to see which
decisions inform the next piece of work. The dotted arrows show what to revisit when outcomes
differ from expectations.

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

## How to use the flow

| Stage | Decision to make |
| --- | --- |
| Strategy | Whose situation matters to the product vision, and what outcome would count as progress? |
| Discovery | Where does the person get stuck, and what experiment would test our explanation? |
| Specification | What must the capability do, what rules constrain it, and how should it respond to the user? |
| Engineering | Which useful increment can we deliver, and what design or contract does it depend on? |
| Delivery | What evidence would let us release this change with confidence? |
| Operations | After rollout, did the user achieve the intended outcome, and what should we reconsider? |

Use the [record index](README.md) to choose the document that owns each answer. A change can
reuse prior decisions. Create or update only the records affected by the work and link them to
their dependencies. A box in the diagram can represent an activity, such as an experiment,
or part of another record, such as the acceptance examples in a story.

## Example · Resolving a question about a prompt section

1. **Discovery** — An author [asks about a tracking rule](user-journeys/20261219-question-a-tracking-rule.md).
   Test the hypothesis that seeing an answer alongside its supporting contract helps the author
   decide whether an edit is necessary. Use one sample where the field is required and another
   where the contract is silent.
2. **Specification and engineering** — The [proposed requirement](prd/20261219-reasoned-section-answers.md)
   explains why the answer should stay with the question. The [first increment](user-stories/20261219-assess-an-llm-answer.md)
   lets the author assess the answer while keeping the passage unchanged.
3. **Delivery and operations** — Verify that reopening the discussion preserves the original
   question, answer and evidence. In a walkthrough, ask the author to justify their decision.
   If a thread closes without a supported decision, revisit the hypothesis and the journey
   before treating closure as success.

This example describes a proposed experiment. No outcome has been measured.
