"""Small YAML subset loader for deterministic generator configuration."""

from __future__ import annotations

import re
from typing import Any


_INT_RE = re.compile(r"^[+-]?\d+$")
_FLOAT_RE = re.compile(r"^[+-]?(?:(?:\d+\.\d*)|(?:\.\d+))(?:[eE][+-]?\d+)?$|^[+-]?\d+[eE][+-]?\d+$")


def parse_yaml_text(text: str) -> dict[str, Any]:
    lines = _significant_lines(text)
    if not lines:
        return {}

    parsed, index = _parse_block(lines, 0, lines[0][0])
    if index != len(lines):
        raise ValueError(f"Unexpected YAML content at line { lines[index][2] }")
    if not isinstance(parsed, dict):
        raise ValueError("Top-level YAML document must be a mapping")
    return parsed


def _significant_lines(text: str) -> list[tuple[int, str, int]]:
    lines: list[tuple[int, str, int]] = []
    for line_number, raw_line in enumerate(text.splitlines(), start=1):
        if not raw_line.strip() or raw_line.lstrip().startswith("#"):
            continue
        if "\t" in raw_line[: len(raw_line) - len(raw_line.lstrip(" "))]:
            raise ValueError(f"Tabs are not supported for indentation at line {line_number}")
        indent = len(raw_line) - len(raw_line.lstrip(" "))
        lines.append((indent, raw_line.strip(), line_number))
    return lines


def _parse_block(
    lines: list[tuple[int, str, int]],
    index: int,
    indent: int,
) -> tuple[dict[str, Any] | list[Any], int]:
    if lines[index][0] != indent:
        raise ValueError(f"Expected indentation {indent} at line {lines[index][2]}")
    if lines[index][1].startswith("- "):
        return _parse_list(lines, index, indent)
    return _parse_mapping(lines, index, indent)


def _parse_mapping(
    lines: list[tuple[int, str, int]],
    index: int,
    indent: int,
) -> tuple[dict[str, Any], int]:
    result: dict[str, Any] = {}

    while index < len(lines):
        line_indent, content, line_number = lines[index]
        if line_indent < indent:
            break
        if line_indent > indent:
            raise ValueError(f"Unexpected indentation at line {line_number}")
        if content.startswith("- "):
            break
        if ":" not in content:
            raise ValueError(f"Expected key/value pair at line {line_number}")

        key, raw_value = content.split(":", 1)
        key = key.strip()
        raw_value = raw_value.strip()
        if not key:
            raise ValueError(f"Expected mapping key at line {line_number}")

        if raw_value:
            result[key] = _parse_scalar(raw_value)
            index += 1
            continue

        index += 1
        if index < len(lines) and lines[index][0] > indent:
            result[key], index = _parse_block(lines, index, lines[index][0])
        else:
            result[key] = {}

    return result, index


def _parse_list(
    lines: list[tuple[int, str, int]],
    index: int,
    indent: int,
) -> tuple[list[Any], int]:
    result: list[Any] = []

    while index < len(lines):
        line_indent, content, line_number = lines[index]
        if line_indent < indent:
            break
        if line_indent > indent:
            raise ValueError(f"Unexpected indentation at line {line_number}")
        if not content.startswith("- "):
            break

        item = content[2:].strip()
        index += 1
        if item:
            if ":" in item and not item.startswith(("'", '"')):
                key, raw_value = item.split(":", 1)
                mapping_item: dict[str, Any] = {}
                if raw_value.strip():
                    mapping_item[key.strip()] = _parse_scalar(raw_value.strip())
                elif index < len(lines) and lines[index][0] > indent:
                    mapping_item[key.strip()], index = _parse_block(lines, index, lines[index][0])
                else:
                    mapping_item[key.strip()] = {}
                result.append(mapping_item)
            else:
                result.append(_parse_scalar(item))
        elif index < len(lines) and lines[index][0] > indent:
            child, index = _parse_block(lines, index, lines[index][0])
            result.append(child)
        else:
            result.append(None)

    return result, index


def _parse_scalar(value: str) -> Any:
    if value == "[]":
        return []
    if value == "{}":
        return {}
    if value in {"null", "Null", "NULL", "~"}:
        return None
    if value in {"true", "True", "TRUE"}:
        return True
    if value in {"false", "False", "FALSE"}:
        return False
    if _INT_RE.match(value):
        return int(value)
    if _FLOAT_RE.match(value):
        return float(value)
    if (value.startswith('"') and value.endswith('"')) or (value.startswith("'") and value.endswith("'")):
        return value[1:-1]
    return value


def load_yaml_file(path: str) -> dict[str, Any]:
    with open(path, "r", encoding="utf-8") as handle:
        return parse_yaml_text(handle.read())
