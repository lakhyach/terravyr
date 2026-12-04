# Terravyr Project Management Guide

## Labels

Labels are defined in [`.github/labels.yml`](.github/labels.yml) and applied with:

```bash
bash scripts/apply-labels.sh
```

See [`.github/labels.yml`](.github/labels.yml) for the full label set across Type, Priority, Domain, Status, and Size.

---

## Milestones

| Milestone | Description | Target |
|---|---|---|
| **v1.0 — Public Launch** | Production-ready platform: full EUDR workflow, AI extraction, billing, exports | Q3 2026 |
| **v1.1 — API v1** | Public API, webhook event catalog, developer docs, partner integrations | Q3 2026 |
| **v1.2 — Mobile** | React Native app, offline evidence capture | Q4 2026 |
| **v2.0 — Enterprise** | Multi-workspace contracts, custom branding, SCIM provisioning | Q4 2026 |
| **v2.1 — VCM** | Voluntary Carbon Market MRV module | Q1 2027 |
| **v2.2 — Filing Gateway** | Direct EUDR regulatory submission gateway | Q1 2027 |

---

## Release Cadence

Terravyr follows a **monthly release cadence** with patch releases as needed.

| Type | Frequency | Trigger |
|---|---|---|
| **Patch** (v1.0.x) | As needed | Bug fixes, security patches |
| **Minor** (v1.x.0) | Monthly | New features, non-breaking improvements |
| **Major** (vX.0.0) | Per milestone | Breaking changes, major new modules |

### Tagging a Release

```bash
# Create a semantic version tag — triggers release.yml workflow
git tag v1.0.0
git push origin v1.0.0
```

The `release.yml` workflow will:
1. Build and type-check the project
2. Extract the changelog section for this version
3. Create a GitHub Release with notes

---

## GitHub Projects Board Structure

### Recommended Board: **Terravyr Roadmap**

| Column | Description | Auto-add condition |
|---|---|---|
| **Backlog** | All open issues not yet scheduled | New issues |
| **Triage** | Issues needing assessment | Label: `status: needs triage` |
| **Up Next** | Scheduled for next sprint | Priority: high/critical |
| **In Progress** | Actively worked on | Label: `status: in progress` |
| **In Review** | Pull request open, awaiting review | PR opened |
| **Done** | Closed issues and merged PRs | Closed |

### Recommended Board: **Security & Compliance**

| Column | Filter |
|---|---|
| **Open Vulnerabilities** | Label: `type: security` + open |
| **In Remediation** | Label: `status: in progress` + security |
| **Patched** | Closed security issues |

---

## Branch Strategy Recommendation

### Recommendation: `main` as Sole Production Branch

Terravyr should adopt a **trunk-based development** model with `main` as the sole long-running branch.

**Why:**
- The CI/CD pipeline (`ci.yml`, `pr-checks.yml`) enforces quality on every PR
- `release.yml` triggers from version tags, not branches
- A separate `development` branch adds merge overhead without benefit given the existing test gates
- Hotfixes can go directly to `main` via short-lived branches

**Branch naming convention (short-lived only):**

| Type | Pattern | Example |
|---|---|---|
| Feature | `feat/<description>` | `feat/audit-pack-pdf` |
| Bug fix | `fix/<description>` | `fix/supplier-readiness-calc` |
| Hotfix | `hotfix/<description>` | `hotfix/webhook-signature` |
| Release | `release/v<version>` | `release/v1.1.0` |
| Docs | `docs/<description>` | `docs/api-reference` |

**Protect `main` with:**
- Require PR review (1 approval minimum)
- Require CI checks to pass
- Require branches to be up to date before merge
- Restrict direct pushes to admins only (with bypass for emergency hotfixes)

### If a staging environment is needed:

Use a `staging` branch deployed to a non-production environment, merged to `main` after QA sign-off. This is optional and adds overhead.

---

## Recommended Repository Settings

### Branch Protection (main)

```
✅ Require a pull request before merging
   ✅ Require 1 approving review
   ✅ Dismiss stale reviews on new commits
✅ Require status checks to pass
   - Terravyr CI / verify
   - PR Checks / TypeScript
   - PR Checks / ESLint
   - PR Checks / Unit Tests
   - PR Checks / Build
✅ Require branches to be up to date
✅ Require linear history
✅ Do not allow bypassing the above settings (except repo admins)
```

### Repository Settings

- **Discussions**: Enable for community Q&A
- **Issues**: Enable with templates (already present)
- **Projects**: Enable for roadmap tracking
- **Wikis**: Disable — use `docs/` directory instead
- **Automatically delete head branches**: Enable
