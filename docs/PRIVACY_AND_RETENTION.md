# AEVORA Privacy, Security & Data Retention

**Legal Disclaimer:** This engineering document is not legal advice. Obtain qualified counsel review for applicable Indian Digital Personal Data Protection (DPDP) rules, intermediary obligations, child-safety statutes, and international jurisdictions before public launch.

## 1. Core Principles
- Free and advertisement-free at launch. No ad tracking, data brokerage, or third-party behavioral ad SDKs.
- Collect only data strictly required for stated product features.
- Transparent point-of-collection explanations before requesting contacts, camera, microphone, or media permissions.
- No claiming end-to-end encryption (E2EE) until a vetted protocol is implemented and independently audited.

## 2. Data Categories & Target Retention

| Category | Storage | Proposed Retention | Deletion Behavior |
| --- | --- | --- | --- |
| Account & Profile | PostgreSQL | While account active | Hard-delete/anonymize after grace period on deletion request |
| Sessions (hashed refresh tokens) | PostgreSQL | 30 days max or until revoked | Hard-delete expired/revoked rows periodically |
| Posts & Comments | PostgreSQL | While active | Soft-delete immediately; purge window documented for legal compliance |
| Media Objects | Private S3 bucket | Linked to post lifecycle | Lifecycle rule deletes abandoned uploads (24h) and deleted post assets |
| Direct Messages | PostgreSQL | While conversation active | Account deletion anonymizes sender or deletes per documented policy |
| Moderation Audit Logs | PostgreSQL | Append-only retention (legal) | Immutable; restricted to `admin`/`superadmin` roles |
| Structured API Logs | Log collector | 14–30 days | Secrets, tokens, emails, and message bodies redacted before emit |

## 3. User Rights Pathways (MVP Target)
- Clear account visibility controls (`PUBLIC` / `PRIVATE`).
- Block, mute, and report tools accessible from profiles, posts, and messages.
- Account deactivation, permanent deletion, and JSON data export workflow (scheduled for Milestone 6 verification).
