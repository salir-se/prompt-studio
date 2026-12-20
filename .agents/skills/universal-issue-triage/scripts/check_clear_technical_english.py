\
#!/usr/bin/env python3
"""Heuristic Clear Technical English checker.

This checker finds likely problems. It does not prove ASD-STE100 compliance.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

DEFAULT_TERMS = {
    "blast radius": "affected users, roles, pages, services, and data",
    "affordance": "button, link, field, menu, or control",
    "plumbing": "exact data flow or connection",
    "wiring": "exact data flow or connection",
    "surface": "exact page, dialog, API, service, or component",
    "invariant": "rule that must always be true",
    "remediation": "fix or recovery step",
    "semantics": "behavior or meaning",
}

CODE_FENCE = re.compile(r"```.*?```", re.DOTALL)
INLINE_CODE = re.compile(r"`[^`]+`")
SENTENCE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9*`])")
WORD = re.compile(r"\b[\w'-]+\b", re.UNICODE)


def strip_code(text: str) -> str:
    text = CODE_FENCE.sub("", text)
    return INLINE_CODE.sub("", text)


def is_procedure_line(line: str) -> bool:
    return bool(re.match(r"^\s*(?:\d+[.)]|[-*])\s+", line))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("path", nargs="?", type=Path)
    parser.add_argument("--instruction-limit", type=int, default=20)
    parser.add_argument("--description-limit", type=int, default=25)
    parser.add_argument("--allow-term", action="append", default=[])
    parser.add_argument("--json", action="store_true")
    parser.add_argument("--strict", action="store_true")
    args = parser.parse_args()

    text = args.path.read_text(encoding="utf-8") if args.path else sys.stdin.read()
    clean = strip_code(text)
    problems = []

    allowed = {term.lower() for term in args.allow_term}
    for line_no, line in enumerate(clean.splitlines(), start=1):
        if not line.strip() or line.lstrip().startswith("#") or line.lstrip().startswith("|"):
            continue
        limit = args.instruction_limit if is_procedure_line(line) else args.description_limit
        for sentence in SENTENCE.split(line.strip()):
            count = len(WORD.findall(sentence))
            if count > limit:
                problems.append({
                    "kind": "long-sentence",
                    "line": line_no,
                    "wordCount": count,
                    "limit": limit,
                    "text": sentence,
                })

    lower = clean.lower()
    for term, replacement in DEFAULT_TERMS.items():
        if term in allowed:
            continue
        for match in re.finditer(rf"\b{re.escape(term)}\b", lower):
            line_no = clean.count("\n", 0, match.start()) + 1
            problems.append({
                "kind": "domain-term",
                "line": line_no,
                "term": term,
                "suggestion": replacement,
            })

    if args.json:
        print(json.dumps({"result": "pass" if not problems else "revise", "problems": problems}, indent=2))
    elif problems:
        for problem in problems:
            if problem["kind"] == "long-sentence":
                print(f"line {problem['line']}: {problem['wordCount']} words; target {problem['limit']}: {problem['text']}")
            else:
                print(f"line {problem['line']}: explain or replace '{problem['term']}' with {problem['suggestion']}")
    else:
        print("No heuristic language problems found.")

    return 1 if args.strict and problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
