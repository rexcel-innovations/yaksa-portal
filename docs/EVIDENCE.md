# Acceptance evidence

This file records Milestone 6 evidence for each case in [Acceptance tests](ACCEPTANCE.md). All data is fictional. A case passes only when every expected result has evidence on the recorded commit.

Status values:

- **Covered**: every expected result has automated evidence. The final run is still due.
- **Partial**: some expected results have evidence. The gaps are listed.
- **Not started**: no evidence yet.

## Environment

| Item | Value |
| --- | --- |
| Machine | Windows 11 Pro, Docker Desktop, local only |
| .NET | SDK 11.0.101, building for .NET 10 |
| Docker | 29.9.3, Compose project `yaksa-m6` |
| Database | PostgreSQL 17 (`postgres:17-alpine`) |
| Node | 24.11.0 |
| Browser | Playwright 1.64.1, Chromium |
| Data | The seeded demo data in `apps/api/Seeder.cs`, plus records each test creates |

## Test suites

| Suite | Where it runs |
| --- | --- |
| Backend checks, `tests/MembershipChecks` | A fresh PostgreSQL database for each run, dropped afterwards. Calls handlers directly and runs the HTTP pipeline in process. |
| Programme checks, `tests/programmes.mjs` | A running Development stack, over HTTP |
| Browser journeys, `apps/web/tests/*.spec.ts` | A running stack at 360, 768 and 1440 px |
| Render tests, `apps/web/tests/render.cjs` | Server render with a mocked API |

## Results

| Commit | Date | Backend checks | Programme checks | Browser journeys | Render tests | Release build |
| --- | --- | --- | --- | --- | --- | --- |
| 5b9b435 (baseline) | 18 Dec 2026 | 33 OK, in-memory store | 10/10 | 6/6 | 20/20 | 0 warnings |
| 67570c4 | 18 Dec 2026 | 51 OK, PostgreSQL | 10/10 | 6/6 | 20/20 | 0 warnings |

## Cases

All rows refer to commit 67570c4 and the environment above.

| Test | Status | Gaps closed by |
| --- | --- | --- |
| T01 | Partial | Task 7 (browser) |
| T02 | Not started | Task 9 (manual) |
| T03 | Partial | Tasks 6 and 7 |
| T04 | Partial | Tasks 6 and 7 |
| T05 | Partial | Task 6 |
| T06 | Partial | Task 6 |
| T07 | Partial | Task 6 |
| T08 | Partial | Tasks 6 and 7 |
| T09 | Partial | Task 6 |
| T10 | Covered | Final run |
| T11 | Partial | Task 6 |
| T12 | Partial | Task 6 |
| T13 | Partial | Task 6 |
| T14 | Not started | Task 8 |

Task numbers refer to the [Milestone 6 plan](superpowers/plans/2026-12-18-milestone-6-review.md).

### T01 Language and home page

- **Automated.** `home.spec.ts` at 360, 768 and 1440 px: English loads first. A listing is visible. Hausa stays selected after a reload. The page never scrolls sideways. The Hausa discovery link opens `/opportunities?lang=ha`. `render.cjs`: the home page has one main heading and no "Zumunta" text in either language.
- **Manual.** None yet.
- **Gaps.** The crest and the full home sequence are not checked. There is no browser check for a Zumunta link. Language and route are not checked after a refresh on a page other than home.

### T02 Keyboard, zoom and contrast

- **Automated.** Home and approvals pages do not scroll sideways at 360 px. The Hausa discovery action opens the directory.
- **Manual.** None yet.
- **Gaps.** Keyboard order, visible focus, 200% zoom, contrast, labels and long Hausa text. These need the manual checklist.

### T03 Search and listing rules

- **Automated.** `render.cjs`: provider query, level and type combine; a mismatch gives zero results; `status=all` shows closed listings; the filters write to the URL. Backend checks: the public listing excludes the seeded draft and withdrawn programmes and includes the closed past grant.
- **Manual.** None yet.
- **Gaps.** No test reopens a filtered URL in a browser or clears a zero-result search. The API sorts open listings by closing date (`apps/api/Discovery.cs:25`), but no test checks it. Draft and withdrawn programmes are not checked over HTTP.

### T04 Provider links

- **Automated.** `programmes.mjs`: an alumni-only external link is absent from a non-member's hub and from the public API. An eligible alumna gets the link. A member who is not an alumna is refused. `render.cjs`: only an open, public, external listing offers a provider link.
- **Manual.** None yet.
- **Gaps.** No guest follows a provider link in a browser. No test shows that an external application stores nothing. No test covers a member-only external link.

### T05 Registration and correction

- **Automated.** Backend checks: an application needs no upload or fee. An officer requests a correction and the student resubmits to the same case. A minor needs a guardian and the enrolment declaration is required. Registration, sign-in and password recovery work over HTTP. Seeded student 08000000021 sees the correction reason.
- **Manual.** None yet.
- **Gaps.** No HTTP journey checks one case with its full history. No response is checked for a fee or billing field.

### T06 Concurrent decisions

- **Automated.** Backend checks on PostgreSQL: two officers approve at once in separate sessions. One gets 200 and one gets 409. There is one member number, one approval history row and one successful approval audit entry. When two officers decide differently from the same read, the database rejects the second decision and leaves no trace.
- **Manual.** None yet.
- **Gaps.** The same race through HTTP with two signed-in officers.

### T07 Decline reasons and notices

- **Automated.** A newly registered user gets 403 for cases and notices. The seeded alumna and non-members get 403 for notices. The Editor gets 403 for cases.
- **Manual.** None yet.
- **Gaps.** No test declines a case with a reason. No test shows that only the owner reads it, that other users and the Editor get 403 on `cases/{id}`, or that pending and declined users get 403 on notices.

### T08 Hosted applications

- **Automated.** `programmes.mjs`: two submissions at once return the same reference. An officer's assisted entry gives the applicant the same reference. A student at the wrong level is refused. The intake cap returns 409. When two students race for the last place, one gets it and one gets "full". The internship refuses a non-member, but it is also limited to undergraduates, so this does not isolate the member rule.
- **Manual.** None yet.
- **Gaps.** No browser test where a guest opens a hosted form, signs in and returns. No check isolates the member-only rule.

### T09 Closing time and withdrawal

- **Automated.** Backend checks with a test clock, using a separate account for each attempt: 22:59:59Z is accepted, while 23:00:00Z and 23:00:01Z are refused as closed. A repeat after closing returns the original receipt. `render.cjs`: the closing day lasts until 23:59 in Kano. `programmes.mjs`: after withdrawal a new submission gets 409.
- **Manual.** None yet.
- **Gaps.** No test shows that an earlier receipt survives withdrawal.

### T10 Alumni transition

- **Automated.** `programmes.mjs`: an officer moves a member to alumni with a method and reason. The student's session keeps working and keeps their application history. The same session then gets 403 for member notices. Backend checks: the member number does not change. The seeded alumna gets 403 for notices.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T11 Publication and editorial content

- **Automated.** Backend checks: the programme rules refuse a hosted form with a provider link, an `http:` link and a `javascript:` link. `programmes.mjs`: Academy copy needs verification before it is published. A pending edit leaves the published copy unchanged. Withdrawal removes it. An event needs a date and venue. A member notice is hidden from guests and non-members, shown to members, and removed when withdrawn.
- **Manual.** None yet.
- **Gaps.** No HTTP test shows blank criteria or an unsafe link refused with 400. No test publishes the corrected proposal and finds it in the public listing.

### T12 Assigned review

- **Automated.** `programmes.mjs`: an assigned reviewer records a decision. A reviewer assigned elsewhere, a self-review, a stale decision and a revoked assignment are all refused. Other students cannot see the entry. The applicant gets a notice.
- **Manual.** None yet.
- **Gaps.** No explicit check that only the applicant sees the decision in their own dashboard.

### T13 Access and audit

- **Automated.** `programmes.mjs`: self-grant is refused. The Access Administrator and an assigned reviewer cannot read cases. An Editor grant revoked during a session blocks the next write. Future and expired grants give no access. Audit rows record actor, outcome and request ID. The audit excludes decision reasons and phone numbers. Backend checks: reseeding or an old Identity role never revives a revoked grant.
- **Manual.** None yet.
- **Gaps.** No check that applicant details and form answers are absent from the audit.

### T14 Restore and rebuild

- **Automated.** None yet.
- **Manual.** None yet.
- **Gaps.** Back up, restore into a separate `yaksa_restore` database, and compare row counts, receipt references and member numbers. Rebuild a clean environment. Repeat the core journeys at 360 and 1440 px.

## Stakeholder sessions

These are reported separately from functional results. They stay pending until people take part.

| Task | Participant | Date | Result |
| --- | --- | --- | --- |
| A student discovers an opportunity | Pending | Pending | Pending |
| An officer verifies an applicant | Pending | Pending | Pending |
| An editor corrects an event date | Pending | Pending | Pending |

## Decisions

| Decision | Date | Decided by |
| --- | --- | --- |
| Public listings show a provider link to guests only for open, public, external listings with no level, ward or gender limit (`apps/api/Discovery.cs:24`). Members reach restricted links after an eligibility check. | 18 Dec 2026 | Project owner |
| PostgreSQL is the only store. Backend checks create and drop their own database. | 18 Dec 2026 | Project owner |
| `apps/api/Seeder.cs` holds all seed data. It runs after migrations, inserts only what is missing and never renews a revoked grant. | 18 Dec 2026 | Project owner |
| T09 uses a replaceable clock (`Kano.Clock`). Production uses system time. | 18 Dec 2026 | Project owner |
| The deployment rehearsal is local only. | 18 Dec 2026 | Project owner |
| The editor session task is correcting an event date. | 18 Dec 2026 | Project owner |

Still open, unchanged from the [decision table](../README.md#decisions-to-revisit):

- The Board review threshold stays configurable at ₦500,000 until it is confirmed.
- Registration fees stay inactive. Document uploads stay optional.
- No fluent editor has reviewed the Hausa text yet. This includes the new seed text in `apps/api/Seeder.cs`.
