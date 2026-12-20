\
#!/usr/bin/env python3
"""Validate a triage JSON or YAML document against a bundled JSON Schema."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def load_document(path: Path):
    text = path.read_text(encoding="utf-8")
    if path.suffix.lower() == ".json":
        return json.loads(text)
    try:
        import yaml  # type: ignore
    except ImportError as exc:
        raise SystemExit("PyYAML is required to validate YAML. Use JSON or install PyYAML.") from exc
    return yaml.safe_load(text)


def basic_required_check(document, schema, path="$", errors=None):
    errors = [] if errors is None else errors
    if schema.get("type") == "object":
        if not isinstance(document, dict):
            errors.append(f"{path}: expected object")
            return errors
        for key in schema.get("required", []):
            if key not in document:
                errors.append(f"{path}: missing required key '{key}'")
        properties = schema.get("properties", {})
        for key, value in document.items():
            if key in properties:
                basic_required_check(value, properties[key], f"{path}.{key}", errors)
    elif schema.get("type") == "array" and not isinstance(document, list):
        errors.append(f"{path}: expected array")
    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("document", type=Path)
    parser.add_argument("--schema", type=Path, required=True)
    args = parser.parse_args()

    document = load_document(args.document)
    schema = json.loads(args.schema.read_text(encoding="utf-8"))

    try:
        import jsonschema  # type: ignore
    except ImportError:
        errors = basic_required_check(document, schema)
        if errors:
            print("Basic validation failed:")
            for error in errors:
                print(f"- {error}")
            return 1
        print("Basic required-field validation passed. Install jsonschema for full validation.")
        return 0

    validator = jsonschema.Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(document), key=lambda item: list(item.path))
    if errors:
        for error in errors:
            location = ".".join(str(part) for part in error.path) or "$"
            print(f"{location}: {error.message}")
        return 1
    print("Validation passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
