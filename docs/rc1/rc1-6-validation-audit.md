# RC1-6 — Validation Audit

## Scope
Review all validation reporters and the `ValidationReport` schema used across generators.

## Files Reviewed
- `scripts/blender/generator/phase4_validation.py`
- `scripts/blender/generator/district_validation.py`
- any other `validate_*` or `ValidationReport` definitions

## Findings

### phase4_validation.py
- Returns a dict/list that is folded into `stats["validation"]`.
- Uses a locally scoped `ValidationReport` or dict-shaped report.
- Represents validation state deterministically per seed.

### district_validation.py
- Per-district validation output.
- Reports district-level constraints: overlaps, density, spacing, accessibility.
- Output shape matches `phase4_validation` for uniformity.

### Schema Inconsistencies
- Two distinct validation reporters exist with slightly different keys.
- No canonical `ValidationReport` dataclass/TypedDict shared across modules.
- `phase4_composer.py` only invokes `validate_phase4(..., masterplan)`, not per-district validation, so district-level findings are omitted from the exported manifest.

## Recommendation
- Standardize on a single `ValidationReport` schema.
- Wire `district_validation` output into `phase4_composer.py` so the manifest reflects both global and district-level validation.
- This is RC1 remediation, not feature addition.

## Conclusion
Validation is functional but fragmented. Remediation will consolidate reporters and include all findings in the exported manifest.
