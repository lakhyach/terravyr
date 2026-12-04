# Branch Governance

This document describes branch strategy, protection rules, and contribution workflows for the Terravyr repository.

## Branch Strategy

Terravyr uses a **trunk-based development** model with `main` as the single production branch.

```
main                    ← Production. Protected. Deploy on every merge.
  └── feature/xxx       ← Short-lived feature branches (1–5 days max)
  └── fix/xxx           ← Bug fix branches
  └── chore/xxx         ← Maintenance, deps, CI
  └── docs/xxx          ← Documentation only
  └── codex/xxx         ← AI-assisted development branches
```

### Why trunk-based?

- Reduces long-lived branch divergence
- Forces small, reviewable PRs
- Enables continuous deployment
- Simplifies merge conflict resolution

## Branch Naming Conventions

| Prefix | Use case | Example |
|--------|----------|---------|
| `feature/` | New features | `feature/scim-token-rotation` |
| `fix/` | Bug fixes | `fix/export-encoding-issue` |
| `chore/` | Maintenance, deps | `chore/update-prisma-8` |
| `docs/` | Documentation | `docs/enterprise-setup-guide` |
| `perf/` | Performance improvements | `perf/dashboard-query-optimization` |
| `security/` | Security patches | `security/cve-fix-dependency` |
| `codex/` | AI-assisted work | `codex/environmental-intelligence-field` |

## Branch Protection Rules for `main`

Configure these settings in **GitHub → Settings → Branches → Add rule → `main`**:

```json
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Type Check",
      "ESLint",
      "Unit Tests",
      "Build"
    ]
  },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": true,
    "required_approving_review_count": 1
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true,
  "required_linear_history": false,
  "lock_branch": false
}
```

### Key protections:

- **No direct pushes to `main`** — all changes via PRs
- **At least 1 approving review** required
- **All CI checks must pass** before merge
- **Stale reviews dismissed** on new commits
- **No force pushes** or branch deletion

## CODEOWNERS

Create `.github/CODEOWNERS` to require review from owners for critical paths:

```
# Global fallback
*                          @marketvault01-prog

# Security-sensitive paths
/lib/auth*                 @marketvault01-prog
/lib/session.ts            @marketvault01-prog
/lib/scim-auth.ts          @marketvault01-prog
/app/api/scim/             @marketvault01-prog
/app/api/enterprise/       @marketvault01-prog
/prisma/                   @marketvault01-prog

# Billing
/lib/payments.ts           @marketvault01-prog
/lib/stripe.ts             @marketvault01-prog
/app/api/billing/          @marketvault01-prog

# CI/CD
/.github/workflows/        @marketvault01-prog
```

## PR Lifecycle

```
1. Branch from main (git checkout -b feature/my-feature main)
2. Make changes in small, focused commits
3. Open PR against main with conventional commit title
4. CI runs automatically (lint, typecheck, tests, build)
5. Request review (auto-assigned via CODEOWNERS)
6. Address review comments
7. Squash-merge when approved and green
8. Branch auto-deleted after merge
```

## Commit Message Convention

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short description>

[optional body]

[optional footer]
```

| Type | Use |
|------|-----|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation |
| `chore` | Build, deps, config |
| `perf` | Performance |
| `refactor` | Code restructure (no behavior change) |
| `security` | Security fix |
| `test` | Tests only |
| `ci` | CI/CD changes |

**Examples:**
```
feat(scim): add Bearer token authentication for Okta/Azure AD
fix(exports): await buildXlsx() in workspace route
security(deps): replace xlsx with exceljs (CVE elimination)
ci: add Lighthouse CI workflow with accessibility thresholds
```

## Release Tagging

Releases follow [Semantic Versioning](https://semver.org/):

```
v<major>.<minor>.<patch>

v1.0.0   — Initial GA release
v1.1.0   — New feature additions
v1.1.1   — Bug/security patch
v2.0.0   — Breaking API changes
```

Create a release by pushing a tag:
```bash
git tag v1.1.0 -m "feat: SCIM enterprise hardening"
git push origin v1.1.0
```

The [release workflow](.github/workflows/release.yml) will automatically:
- Build and test the release
- Extract changelog for the version
- Create a GitHub Release with notes

## Stale Branch Policy

- Feature branches older than **30 days** with no activity are candidates for deletion
- Branches with open PRs are exempt
- Maintainers will periodically clean up stale branches
