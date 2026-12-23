# Acceptance evidence

This file records Milestone 6 evidence for each case in [Acceptance tests](ACCEPTANCE.md). All data is fictional. A case passes only when every expected result has evidence on the recorded commit.

Status values:

- **Covered**: every expected result has automated evidence. The final run is still due.
- **Partial**: some expected results have evidence. The gaps are listed.
- **Not started**: no evidence yet.

## Environment

| Item | Value |
| --- | --- |
| Machine | Windows 11 Pro, Docker Desktop, local only. No VPS rehearsal (decision below). |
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
| Acceptance checks, `tests/acceptance.mjs` | A running Development stack, over HTTP. Shares `tests/client.mjs` with the programme checks. |
| Browser journeys, `apps/web/tests/*.spec.ts` | A running stack. `acceptance.spec.ts` runs at 360 and 1440 px, the older specs also at 768 px. |
| Render tests, `apps/web/tests/render.cjs` | Server render with a mocked API |

## Results

| Commit | Date | Backend checks | Programme checks | Acceptance checks | Browser journeys | Render tests | Release build |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 5b9b435 (baseline) | 18 Dec 2026 | 33 OK, in-memory store | 10/10 | None yet | 6/6 | 20/20 | 0 warnings |
| 67570c4 | 18 Dec 2026 | 51 OK, PostgreSQL | 10/10 | None yet | 6/6 | 20/20 | 0 warnings |
| b8806d4 | 18 Dec 2026 | Not rerun | 10/10 | 8/8 | Not rerun | Not rerun | Not rerun |
| 1e272a6 | 18 Dec 2026 | Not rerun | Not rerun | Not rerun | 16/16 | 20/20 | Web image built |
| d3fc068 | 19 Dec 2026 | 51 OK | 10/10 | 8/8 | 16/16 | 20/20 | 0 warnings |

Commit b8806d4 changed only the HTTP test scripts, so the other suites were not rerun. Both HTTP suites passed twice in a row on the same stack. Commit 1e272a6 changed one web component and added a browser spec, so the API suites were not rerun. Commit d3fc068 ran every suite on a stack rebuilt from empty volumes (T14 rehearsal).

## Cases

All rows refer to commit d3fc068 and the environment above.

| Test | Status | Gaps closed by |
| --- | --- | --- |
| T01 | Covered | Final run |
| T02 | Partial | Task 9 (manual) |
| T03 | Covered | Final run |
| T04 | Covered | Final run |
| T05 | Covered | Final run |
| T06 | Covered | Final run |
| T07 | Covered | Final run |
| T08 | Covered | Final run |
| T09 | Covered | Final run |
| T10 | Covered | Final run |
| T11 | Covered | Final run |
| T12 | Covered | Final run |
| T13 | Covered | Final run |
| T14 | Covered | Final run |

Task numbers refer to the [Milestone 6 plan](superpowers/plans/2026-12-18-milestone-6-review.md).

### T01 Language and home page

- **Automated.** `home.spec.ts` at 360, 768 and 1440 px: English loads first. A listing is visible. Hausa stays selected after a reload. The page never scrolls sideways. The Hausa discovery link opens `/opportunities?lang=ha`. `render.cjs`: the home page has one main heading and no "Zumunta" text in either language. `acceptance.spec.ts` at 360 and 1440 px: a fresh session shows the crest, the association name, the motto and the discovery action, which links to the directory. Sections follow the documented order: hero, about, programmes, opportunities, news and events, membership, footer. No link or text mentions Zumunta. Hausa survives a refresh on the home page, on a filtered directory (the filter stays) and on the sign-in page (the return path stays).
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run. Empty sections such as statistics and leadership are folded together for the demo, as `docs/JOURNEYS.md` allows.

### T02 Keyboard, zoom and contrast

- **Automated.** `acceptance.spec.ts` at 360 and 1440 px: eight public and sign-in pages, in both languages, never scroll sideways and have a label on every form field. The keyboard reaches the discovery action, which shows a focus ring, and Enter opens the directory. The older specs check the approvals page and the Hausa discovery action.
- **Manual.** None yet.
- **Gaps.** 200% zoom, contrast, reading order, the full keyboard order and long Hausa text. These need a person to run the [manual checklist](SESSIONS.md#t02-manual-checklist).

### T03 Search and listing rules

- **Automated.** `render.cjs`: provider query, level and type combine; a mismatch gives zero results; `status=all` shows closed listings; the filters write to the URL. Backend checks: the public listing excludes the seeded draft and withdrawn programmes and includes the closed past grant. `acceptance.mjs` over HTTP: the seeded draft and withdrawn programmes are absent and their pages return 404. The closed past grant appears with `status=all`. A provider query, level and type combine to one result, and the same query gives the same result again. An unknown provider gives none. Open results sort by closing date. `acceptance.spec.ts`: a search by provider, type and level gives one result. Reopening the URL and returning from the detail page keep the filters and the result. A zero-result search shows a message, and Clear filters restores the full list. Deadlines run soonest first. The withdrawn programme and the draft never appear.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T04 Provider links

- **Automated.** `programmes.mjs`: an alumni-only external link is absent from a non-member's hub and from the public API. An eligible alumna gets the link. A member who is not an alumna is refused. `render.cjs`: only an open, public, external listing offers a provider link. `acceptance.mjs`: guests get the link for an open, unrestricted external listing. A member-only link is absent from the public listing, its listing page and a non-member's hub. A non-member is refused and a member gets the link. The external application returns no receipt and stores no entry. `acceptance.spec.ts`: a guest follows the scholarship's provider link to the simulated provider page, which names the provider, says nothing was sent and shows no receipt. Member-only pages show no provider link, and their provider pages return 404.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T05 Registration and correction

- **Automated.** Backend checks: an application needs no upload or fee. An officer requests a correction and the student resubmits to the same case. A minor needs a guardian and the enrolment declaration is required. Registration, sign-in and password recovery work over HTTP. Seeded student 08000000021 sees the correction reason. `acceptance.mjs` over HTTP: a new account applies, sees the correction reason and resubmits. The officer sees one case with the history submitted, changes, submitted. No response field mentions a fee, payment or bill.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T06 Concurrent decisions

- **Automated.** Backend checks on PostgreSQL: two officers approve at once in separate sessions. One gets 200 and one gets 409. There is one member number, one approval history row and one successful approval audit entry. When two officers decide differently from the same read, the database rejects the second decision and leaves no trace. `acceptance.mjs` repeats both over HTTP with two signed-in officers. The race gives one 200, one 409, one member number, one approval history row, one successful approval audit entry and an audited 409. With conflicting decisions, one wins and the case history holds one decision.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T07 Decline reasons and notices

- **Automated.** A newly registered user gets 403 for cases and notices. The seeded alumna and non-members get 403 for notices. The Editor gets 403 for cases. `acceptance.mjs`: an officer declines a case with a reason. The owner and the officer can read it. Another student, the Editor and the Access Administrator get 403 on `cases/{id}`. The declined user and a pending applicant get 403 for notices. An active member gets notices.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T08 Hosted applications

- **Automated.** `programmes.mjs`: two submissions at once return the same reference. An officer's assisted entry gives the applicant the same reference. A student at the wrong level is refused. The intake cap returns 409. When two students race for the last place, one gets it and one gets "full". The internship refuses a non-member, but it is also limited to undergraduates, so this does not isolate the member rule. `acceptance.mjs` does: a hosted form open to any level but limited to members refuses a non-member and an alumna and gives a member a receipt. `acceptance.spec.ts`: a guest opens a hosted form, is sent to sign in and returns to the same form. They submit and get a receipt. Reopening the form shows the same receipt and no submit button. The same account is refused on a member-only form with a clear message.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T09 Closing time and withdrawal

- **Automated.** Backend checks with a test clock, using a separate account for each attempt: 22:59:59Z is accepted, while 23:00:00Z and 23:00:01Z are refused as closed. A repeat after closing returns the original receipt. `render.cjs`: the closing day lasts until 23:59 in Kano. `programmes.mjs`: after withdrawal a new submission gets 409. `acceptance.mjs`: after withdrawal the programme leaves the public listing and a new applicant gets 409. The earlier applicant gets the same receipt again, and their hub keeps the entry and a withdrawal notice.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T10 Alumni transition

- **Automated.** `programmes.mjs`: an officer moves a member to alumni with a method and reason. The student's session keeps working and keeps their application history. The same session then gets 403 for member notices. Backend checks: the member number does not change. The seeded alumna gets 403 for notices.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T11 Publication and editorial content

- **Automated.** Backend checks: the programme rules refuse a hosted form with a provider link, an `http:` link and a `javascript:` link. `programmes.mjs`: Academy copy needs verification before it is published. A pending edit leaves the published copy unchanged. Withdrawal removes it. An event needs a date and venue. A member notice is hidden from guests and non-members, shown to members, and removed when withdrawn. `acceptance.mjs`: saving the Academic Director's draft with blank criteria, an `http:` link or a `javascript:` link returns 400. The corrected draft goes through approval and appears in the public listing with the corrected criteria.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T12 Assigned review

- **Automated.** `programmes.mjs`: an assigned reviewer records a decision. A reviewer assigned elsewhere, a self-review, a stale decision and a revoked assignment are all refused. Other students cannot see the entry. The applicant gets a notice. After the assigned reviewer's decision, the applicant's dashboard shows it as a notice. Two other students' dashboards never mention the entry reference.
- **Manual.** None yet.
- **Gaps.** None. Confirm in the final run.

### T13 Access and audit

- **Automated.** `programmes.mjs`: self-grant is refused. The Access Administrator and an assigned reviewer cannot read cases. An Editor grant revoked during a session blocks the next write. Future and expired grants give no access. Audit rows record actor, outcome and request ID. The audit excludes decision reasons and phone numbers. Backend checks: reseeding or an old Identity role never revives a revoked grant. `programmes.mjs`: an applicant's name and answer reach officers in the hub but match no audit row.
- **Manual.** 18 Dec 2026: searched 105,625 lines of API container logs for the test names, answers and decline reasons. There was no match. EF Core writes SQL parameters as `?`.
- **Gaps.** None. Confirm in the final run.

### T14 Restore and rebuild

- **Automated.** `infra/restore-check.sh` backs up the Compose database with `pg_dump`, restores it into a separate `yaksa_restore` database, and compares the row count and a content fingerprint of every table. It fails on any difference, or if the source changes during the backup. It prints sample receipt references and member numbers from the restored copy.
- **Manual.** Rehearsal on 19 Dec 2026, local only:
  1. Removed the `yaksa-m6` stack and its volumes, then rebuilt it. The fresh seed held 18 accounts, 15 grants, 3 cases, 2 members and 6 programmes.
  2. Populated it with `programmes.mjs` (10/10) and `acceptance.mjs` (8/8).
  3. Ran the restore check. All 24 tables matched, including 6 receipts (first: YA-06D64B6131044E80) and 6 member numbers (first: YAKSA-2026-00001). Changing one field in the restored copy changed that table's fingerprint, so the comparison detects differences.
  4. Repeated the browser journeys on the rebuilt stack: 16/16 at 360, 768 and 1440 px.
  5. Signed in, rebuilt and restarted the API, and the session still worked, including a protected write. The sign-in keys live on the `keys` volume.
- **Gaps.** None for the prototype. Before production: the sign-in keys are stored unencrypted on the volume, and backups are local files with no off-site copy or schedule.

## Defects found during Milestone 6

| Defect | Fixed in |
| --- | --- |
| A refused write under `/hub` could still save tracked changes when the handler returned Forbid or Challenge. | 5a99cca |
| A hosted programme could store a provider link that was never shown. | 5a99cca |
| Switching the sign-in page to Hausa dropped the return path, so a refresh lost the destination. | 1e272a6 |

## Stakeholder sessions

These are reported separately from functional results. They stay pending until people take part. The prompts, setup, observation sheet and decision log are in [Sessions](SESSIONS.md).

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
- Sign-in keys are not encrypted at rest, and backups have no off-site copy or schedule. Both need a decision before production.
- No fluent editor has reviewed the Hausa text yet. This includes the new seed text in `apps/api/Seeder.cs`.
