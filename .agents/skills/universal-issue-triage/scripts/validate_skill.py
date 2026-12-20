\
#!/usr/bin/env python3
"""Validate the distributed Agent Skill without external dependencies."""
from __future__ import annotations

import json
import py_compile
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "SKILL.md"
NAME_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
LINK_RE = re.compile(r"\[[^\]]+\]\(([^)]+)\)")


def parse_frontmatter(text: str) -> dict[str, str]:
    if not text.startswith("---\n"):
        raise ValueError("SKILL.md must start with YAML frontmatter")
    end = text.find("\n---\n", 4)
    if end < 0:
        raise ValueError("SKILL.md frontmatter is not closed")
    result: dict[str, str] = {}
    for line in text[4:end].splitlines():
        if not line or line.startswith(" ") or ":" not in line:
            continue
        key, value = line.split(":", 1)
        result[key.strip()] = value.strip().strip('"').strip("'")
    return result


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    if not SKILL.exists():
        print("ERROR: SKILL.md is missing")
        return 1

    text = SKILL.read_text(encoding="utf-8")
    try:
        meta = parse_frontmatter(text)
    except ValueError as exc:
        errors.append(str(exc))
        meta = {}

    name = meta.get("name", "")
    description = meta.get("description", "")
    if not name:
        errors.append("frontmatter.name is required")
    elif not NAME_RE.fullmatch(name):
        errors.append("frontmatter.name must use lowercase letters, numbers, and single hyphens")
    elif name != ROOT.name:
        errors.append(f"frontmatter.name '{name}' must match directory '{ROOT.name}'")
    if not description:
        errors.append("frontmatter.description is required")
    elif len(description) > 1024:
        errors.append("frontmatter.description exceeds 1024 characters")

    lines = text.splitlines()
    if len(lines) > 500:
        errors.append(f"SKILL.md has {len(lines)} lines; recommended maximum is 500")
    if len(text) > 22000:
        warnings.append(f"SKILL.md has {len(text)} characters; consider further progressive disclosure")

    version_file = (ROOT / "VERSION").read_text(encoding="utf-8").strip() if (ROOT / "VERSION").exists() else ""
    metadata_version = ""
    fm = text.split("---\n", 2)[1] if text.startswith("---\n") else ""
    match = re.search(r"^\s+version:\s*[\"']?([^\"'\n]+)", fm, re.MULTILINE)
    if match:
        metadata_version = match.group(1).strip()
    if version_file and metadata_version and version_file != metadata_version:
        errors.append(f"VERSION '{version_file}' does not match metadata.version '{metadata_version}'")

    for link in LINK_RE.findall(text):
        if link.startswith(("http://", "https://", "#", "mailto:")):
            continue
        target = link.split("#", 1)[0]
        if target and not (ROOT / target).exists():
            errors.append(f"SKILL.md references missing file: {target}")

    for path in sorted(ROOT.rglob("*.json")):
        try:
            json.loads(path.read_text(encoding="utf-8"))
        except Exception as exc:
            errors.append(f"invalid JSON {path.relative_to(ROOT)}: {exc}")

    for path in sorted((ROOT / "scripts").glob("*.py")):
        try:
            py_compile.compile(str(path), doraise=True)
        except Exception as exc:
            errors.append(f"Python compile failed for {path.name}: {exc}")

    forbidden = ["/mnt/data/", "/home/developer/", "salir.se.review@", "OPENROUTER_API_KEY="]
    for path in sorted(ROOT.rglob("*")):
        if not path.is_file() or path.name in {"MANIFEST.json", "SHA256SUMS", "validate_skill.py"}:
            continue
        if "__pycache__" in path.parts or path.suffix.lower() in {".pyc", ".png", ".jpg", ".jpeg", ".zip"}:
            continue
        content = path.read_text(encoding="utf-8", errors="ignore")
        for token in forbidden:
            if token in content:
                errors.append(f"forbidden distribution token '{token}' in {path.relative_to(ROOT)}")

    required = [
        "references/runtime-core.md",
        "references/orchestrator-contract.md",
        "references/full-spec-v4.md",
        "references/legacy-v3.md",
        "assets/triage-record.yaml",
        "schemas/triage-record.schema.json",
        "evals/cases.jsonl",
    ]
    for item in required:
        if not (ROOT / item).exists():
            errors.append(f"required package file is missing: {item}")

    if warnings:
        print("Warnings:")
        for warning in warnings:
            print(f"- {warning}")
    if errors:
        print("Errors:")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"Skill validation passed: {name} {version_file}")
    print(f"SKILL.md: {len(lines)} lines, {len(text)} characters")
    print(f"Files: {sum(1 for p in ROOT.rglob('*') if p.is_file())}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
