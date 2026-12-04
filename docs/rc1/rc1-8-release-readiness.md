# RC1-8 — Release Readiness

## Scope

Final checklist before RC1 tag promotion.

## Gates

### Code Quality
- [ ] All audit findings from RC1-1 through RC1-7 reviewed and remediated.
- [ ] Dead-code files archived (not deleted) in `archive/rc1_removal/`.
- [ ] Shared primitives extracted to `lib/primitives.py`.
- [ ] Duplicate validators consolidated.
- [ ] Double manifest build bug fixed in `build_twin.py`.
- [ ] Lint/typecheck pass (or documented blockers).

### Artifacts
- [ ] `public/terravyr_twin_next.glb` deterministic and within size budget.
- [ ] All runtime JSON artifacts present in `public/`.
- [ ] Release manifest present and consistent.
- [ ] Config hashes deterministic.

### Validation
- [ ] Global validation passes.
- [ ] District validation integrated into exported manifest.
- [ ] No unhandled exceptions in `build_twin.py`.

### Documentation
- [ ] README updated with RC1 status block.
- [ ] RC1 release notes authored.
- [ ] AGENTS.md added.
- [ ] Audit index updated.

### Tests
- [ ] Determinism test passes (same seed → same manifest).
- [ ] Runtime export test passes.
- [ ] All generator module vitals verified.

### Authorship Chain
- [ ] All `build_*` modules, `scene.py`, `composer.py`, `export_runtime_data.py`, `build_release.py` read, studied, and attributed.
- [ ] No regressions introduced during remediation.

## Conclusion
RC1 release readiness requires remediation of all audit findings, dry-run verification, and documentation updates.
