"""Validation gates for the next-generation twin pipeline."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ValidationIssue:
    gate: str
    message: str


class ValidationReport:
    def __init__(self):
        self.errors: list[ValidationIssue] = []
        self.warnings: list[ValidationIssue] = []

    @property
    def passed(self) -> bool:
        return not self.errors

    def critical(self, gate: str, message: str) -> None:
        self.errors.append(ValidationIssue(gate, message))

    def warning(self, gate: str, message: str) -> None:
        self.warnings.append(ValidationIssue(gate, message))

    def as_dict(self) -> dict[str, object]:
        return {
            "passed": self.passed,
            "errors": [issue.__dict__ for issue in self.errors],
            "warnings": [issue.__dict__ for issue in self.warnings],
        }

    def raise_if_failed(self) -> None:
        if self.passed:
            return
        messages = "; ".join(f"{issue.gate}: {issue.message}" for issue in self.errors)
        raise RuntimeError(f"Critical validation failed: {messages}")
