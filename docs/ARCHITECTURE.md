# Architecture and relational model

The [Milestone 4.5 governance rules](GOVERNANCE.md) supersede earlier publication and individual beneficiary approval instructions.

## Application boundary

One YAKSA Git repository contains two deployable services. Proposed directories are listed below. No scaffolding is included in this planning release.

| Path | Responsibility |
| --- | --- |
| apps/web | Next.js and TypeScript. Public server-rendered pages, forms, dashboards and translation resources. |
| apps/api | ASP.NET Core Web API on .NET 10. Identity, authorisation, validation, domain workflows and EF Core migrations. |
| packages/ui | Accessible components and brand tokens with no dependency on YAKSA records. |
| tests | API integration, browser and accessibility checks. |
| infra | Docker builds, Compose and reverse proxy configuration for a DigitalOcean VPS. |

Route one HTTPS origin to Next.js and forward /api to ASP.NET Core. Only the API accesses PostgreSQL. Give YAKSA its own database, credentials, authentication keys, migrations, backups and deployment. Share reusable component source through versioned packages if needed. Do not require a running Zumunta service.

Use ASP.NET Core Identity with secure HTTP-only cookies, antiforgery validation on writes, login throttling and persistent key storage. Never cache private responses publicly. Keep secrets outside Git. Use synthetic data locally. Before live deployment verify restore, private database networking, log redaction and an officer-approved retention policy.

## API boundaries

All paths below are relative to /api/v1. Return stable error codes with field errors for translation. Distinguish unauthenticated (401), forbidden (403), missing or concealed records (404), stale state (409) and validation failures (400).

| Resource | Operations |
| --- | --- |
| /opportunities and /opportunities/{slug} | GET published listings by query, type, level, locale and page. Fetch restricted destinations only after an access check. |
| /account | Register, sign in, sign out and read current identity. |
| /me/membership | GET current case, POST initial submission or corrected version. |
| /opportunities/{id}/applications and /me/applications | POST hosted submission, GET personal history. |
| /admin/membership/{id}/decisions | POST decision with version, reason and review outcome. |
| /admin/opportunities and /admin/content | List, create, edit, publish and withdraw with version checks. |
| /admin/applications/{id}/decisions and /admin/grants | Record scoped decisions and manage authorised staff access. |

## Proposed PostgreSQL schema

Use UUID primary keys, foreign keys for references and UTC timestamps. Display deadlines in Africa/Lagos. Versions are optimistic concurrency tokens. Use restrictive deletion for reviewed records.

| Table | Main fields and constraints |
| --- | --- |
| users | Identity user, unique normalised login, display name, preferred locale |
| membership_cases | user_id unique, institution, level, eligibility declaration, state, version, submitted_at |
| membership_reviews | case_id, reviewer_id, prior_state, decision, reason, checked_at. Append only. |
| members | user_id unique, case_id unique, member_number unique, status, admitted_at, graduated_at |
| staff_grants | user_id, role, optional opportunity_id, effective_at, expires_at, revoked_at, authority_ref. Require scope for reviewers. |
| opportunities | slug unique, provider, type, audience, route, source_url, provider_url, closes_at, verified_at, state, version |
| opportunity_levels | opportunity_id and level form the composite key |
| opportunity_text | opportunity_id and locale form the key, title, summary, benefits, criteria, instructions |
| applications | opportunity_id, user_id, statement, reference unique, state, submitted_at, version. Unique pair of opportunity and user. |
| application_reviews | application_id, reviewer_id, decision, reason, decided_at |
| content and content_text | Kind, slug, visibility, status, event time, approved media reference and consent reference. Localised title, body and alt text keyed by content_id and locale. |
| appointments | Office, approved display name, start, end, authority_ref and publication consent. Separate from grants. |
| audit_events | Actor, action, target type and ID, outcome, timestamp and request ID. Append only. |

## Transaction rules

- Membership moves from submitted to changes requested, approved or declined. Only a returned case may be resubmitted. Approve once in a transaction with the review, member row, sequence-generated number and audit event. A stale decision must not overwrite a newer one.
- Opportunities move from draft to published to withdrawn. Closing is derived from time. Require a valid HTTPS provider destination for external routes and no provider destination for hosted forms. A public source must not disclose a restricted destination.
- For a hosted submission, return an existing personal receipt on replay. Otherwise lock the opportunity and relevant membership row in that order, recheck access, publication and database time immediately before insertion. At or after closing reject the submission. Resolve duplicate races through the unique pair and return the original receipt.
- Hosted applications move from submitted to accepted or declined by an assigned reviewer. Persist the decision and audit entry atomically. A provider visit never creates an application.
- Localise interface text from the first screen. English is the default. Preserve route and filters on language change. Mark missing Hausa content as English and require editorial review before public release.
