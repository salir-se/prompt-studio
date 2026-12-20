\
#!/usr/bin/env python3
"""Build one bounded triage-node prompt from the distributed skill.

This script only assembles files. It does not call a model or perform tool actions.
"""
from __future__ import annotations

import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

NODES = {
    "problem-framing": "references/node-problem-framing.md",
    "evidence-collection": "references/node-evidence-collection.md",
    "evidence-reduction": "references/node-evidence-reduction.md",
    "clarification-diagnostics": "references/node-clarification-diagnostics.md",
    "hypothesis-generation": "references/node-hypothesis-generation.md",
    "hypothesis-verification": "references/node-hypothesis-verification.md",
    "causal-adjudication": "references/node-causal-adjudication.md",
    "scope-design-solution": "references/node-scope-design-solution.md",
    "readiness": "references/node-readiness.md",
    "publication": "references/node-publication.md",
    "language-check": "references/node-language-check.md",
    "outcome-feedback": "references/node-outcome-feedback.md",
}

ADAPTERS = {
    "universal": "references/platform-universal.md",
    "github": "references/platform-github.md",
    "github-enterprise": "references/platform-github.md",
    "gitlab": "references/platform-gitlab.md",
    "azure-devops": "references/platform-azure-devops.md",
    "other": "references/platform-universal.md",
}


def read(path: Path) -> str:
    if not path.exists():
        raise SystemExit(f"Missing file: {path}")
    return path.read_text(encoding="utf-8").strip()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--node", choices=sorted(NODES))
    parser.add_argument("--adapter", choices=sorted(ADAPTERS), default="universal")
    parser.add_argument("--capabilities", type=Path)
    parser.add_argument("--record", type=Path)
    parser.add_argument("--evidence", action="append", type=Path, default=[])
    parser.add_argument("--output", type=Path)
    parser.add_argument("--list-nodes", action="store_true")
    args = parser.parse_args()

    if args.list_nodes:
        for node in sorted(NODES):
            print(node)
        return 0
    if not args.node:
        parser.error("--node is required unless --list-nodes is used")

    parts = [
        "# Universal Issue Triage — bounded node prompt",
        read(ROOT / "references/runtime-core.md"),
        "# Active node contract",
        read(ROOT / NODES[args.node]),
        "# Universal platform contract",
        read(ROOT / "references/platform-universal.md"),
    ]

    adapter_path = ROOT / ADAPTERS[args.adapter]
    if adapter_path != ROOT / "references/platform-universal.md":
        parts.extend(["# Active platform adapter", read(adapter_path)])

    if args.capabilities:
        parts.extend(["# Capability declaration", read(args.capabilities.resolve())])
    else:
        parts.extend([
            "# Capability declaration",
            "No capability declaration was supplied. Return `needs-input` and request one before using tools.",
        ])

    if args.record:
        parts.extend(["# Current canonical record", read(args.record.resolve())])

    for index, path in enumerate(args.evidence, start=1):
        parts.extend([f"# Evidence input {index}", read(path.resolve())])

    result = "\n\n---\n\n".join(parts).strip() + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(result, encoding="utf-8")
    else:
        print(result, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
