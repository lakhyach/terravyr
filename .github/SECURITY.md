# Security Policy

## Supported Versions

We release security patches for the following versions:

| Version | Supported |
|---|---|
| Latest (`main`) | ✅ |
| Previous minor | ⚠️ Critical fixes only |
| Older | ❌ |

## Reporting a Vulnerability

**Please do not file a public GitHub issue for security vulnerabilities.**

Security vulnerabilities in Terravyr can affect customer compliance data, evidence records, billing, and authentication systems. We take all reports seriously and will respond promptly.

### Private Disclosure

Report security vulnerabilities via one of these channels:

1. **GitHub Security Advisories** (preferred):  
   [Report a vulnerability](https://github.com/marketvault01-prog/Terravyr/security/advisories/new)

2. **Email**:  
   [security@terravyr.com](mailto:security@terravyr.com)  
   Encrypt with our PGP key if the report contains sensitive details.

### What to Include

Please provide as much of the following as possible:

- Description of the vulnerability and potential impact
- Steps to reproduce (proof of concept if possible)
- Affected components / routes / endpoints
- Suggested remediation if known
- Your preferred contact method for follow-up

### Response Timeline

| Stage | Target |
|---|---|
| Initial acknowledgement | Within 48 hours |
| Severity assessment | Within 5 business days |
| Status update | Within 10 business days |
| Patch release (critical) | Within 14 days |
| Patch release (high) | Within 30 days |
| Public disclosure | After patch is available |

## Security Architecture

Terravyr is designed with these security principles:

### Authentication & Sessions
- JWT sessions signed with `AUTH_SECRET` (minimum 32 chars)
- bcrypt password hashing
- Rate limiting on all auth endpoints
- Session invalidation on signout

### Data Protection
- All secrets encrypted at rest with `SECRET_VAULT_KEY`
- Workspace data isolation — all queries scoped by `workspaceId`
- No raw database IDs exposed to client
- Prisma parameterised queries throughout

### API Security
- HMAC-signed webhook payloads
- Scoped API tokens with prefix-based identification
- Rate limiting per IP on all public endpoints
- CORS configured per deployment environment

### Evidence Storage
- Presigned upload URLs — files go directly to S3/R2, never through the app server
- Signed download URLs with expiry
- Files stored in customer-controlled bucket

### Compliance
- Full audit log of all workspace actions
- RBAC enforced at the API layer, not just UI
- Entitlement checks before any resource creation

## Known Security Tooling

```bash
# Scan for secrets in the codebase
npm run security:secrets

# Audit npm dependencies
npm audit --audit-level=high

# TypeScript strict mode catches type safety issues
npx tsc --noEmit
```

## Acknowledgements

We appreciate responsible disclosure. Reporters who help us improve Terravyr's security will be acknowledged in the changelog (with consent).
