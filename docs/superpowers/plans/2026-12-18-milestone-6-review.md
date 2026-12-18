# Milestone 6 Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce T01–T14 evidence on PostgreSQL, with one idempotent seeder for all demo data and no in-memory store.

**Architecture:** Startup runs in a fixed order: migrate, seed, then serve. `Seeder.cs` holds all seed data and inserts only what is missing, in one transaction under the access lock. `Portal.cs` holds the HTTP pipeline. `Program.cs` holds hosting and startup order. PostgreSQL is the only store. The backend checks create and drop their own database.

**Tech stack:** .NET 10 minimal APIs, EF Core 10 with Npgsql, PostgreSQL 17, Next.js 16, Node 24, Playwright 1.64.

## Global constraints

- Use fictional data only. The portal must not link to Zumunta.
- Docs and UI text are short, plain English, with Hausa alongside. Flag new Hausa text for review by a fluent editor.
- Keep officer workflows inside `/admin`.
- Keep the Board threshold configurable at ₦500,000 (`Governance__BoardThresholdNaira`). It is pending stakeholder confirmation.
- Keep registration fees inactive and document uploads optional.
- Integration tests use disposable data. T14 restores into a separate database.
- Report stakeholder sessions separately and leave them pending until people take part.
- Commit only on branch `m6-review`. Do not push. End commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- No new frameworks: no xUnit, Testcontainers, MediatR, repositories or FluentValidation.

## Decisions (18 December 2026)

1. Docker is available. Use Compose project `yaksa-m6`.
2. The clock change for T09 is approved.
3. The rehearsal is local only.
4. Keep hiding provider links on public listings restricted by level, ward or gender, and record this as a decision.
5. Build the demo fixture. It now lives in the seeder.
6. The stakeholder task becomes "an editor corrects an event date".
7. Use PostgreSQL everywhere and put all seed data in one idempotent seeder that runs after migrations.

## Files

| File | Change |
|---|---|
| `apps/api/Program.cs` | Hosting only: PostgreSQL connection, services, config checks, migrate, seed, `UsePortal`, run |
| `apps/api/Portal.cs` (new) | Middleware order and endpoint mapping |
| `apps/api/Seeder.cs` (new) | All seed data and idempotent seed steps |
| `apps/api/Roles.cs` (new) | Role constants and resolution order |
| `apps/api/Api.cs` (new) | `UserId`, `Error`, `Stale`, `IsUniqueViolation` |
| `apps/api/Kano.cs` (new) | `TimeProvider` clock, `Today`, `Date(utc)` |
| `apps/api/Accounts.cs` | Services and account endpoints only |
| `apps/api/Access.cs`, `Reviews.cs`, `Editorial.cs`, `Opportunities.cs`, `Shortlists.cs`, `ReviewClock.cs` | Remove in-memory locks and `IsRelational` branches |
| `apps/api/Discovery.cs` | Listing only; seeding moves to the seeder |
| `apps/api/discovery.json` | Delete; contents move to the seeder |
| `apps/api/Migrations/*_RemoveListings.cs` | Drop the unused `Listings` table |
| `apps/api/Yaksa.csproj` | Remove the EF InMemory package and the `discovery.json` copy |
| `apps/web/app/opportunities/catalog.tsx`, `apps/web/Dockerfile` | Remove the `enrichDemo` shim and the `discovery.json` copy |
| `compose.yaml` | Publish db on `127.0.0.1:${YAKSA_DB_PORT:-55432}`; add a key volume for the API |
| `apps/api/Dockerfile` | Create the key directory; publish `Yaksa.csproj` explicitly |
| `tests/MembershipChecks/*` | Run on a fresh PostgreSQL database per run |
| `tests/acceptance.mjs`, `apps/web/tests/acceptance.spec.ts` (new) | Close the acceptance gaps |
| `infra/restore-check.sh` (new) | T14 backup, restore and compare |
| `docs/EVIDENCE.md` (new) | Evidence for each case, sessions and decisions |
| `README.md`, `CLAUDE.md`, `docs/MEMBERSHIP.md` | Commands and wording for PostgreSQL only |

---

### Task 0: Baseline on 5b9b435 (no code)

- [ ] `docker compose -p yaksa-m6 up --build -d` with generated `POSTGRES_PASSWORD` and `DEMO_OFFICER_PASSWORD`, kept outside the repo.
- [ ] `YAKSA_TEST_URL=http://127.0.0.1:3107 DEMO_OFFICER_PASSWORD=… node tests/programmes.mjs`. Expected: every `PASS` line.
- [ ] `BASE_URL=http://127.0.0.1:3107 DEMO_OFFICER_PASSWORD=… npx playwright test` in `apps/web`. Expected: all pass.
- [ ] `dotnet run --project tests/MembershipChecks` (in-memory baseline). Expected: 33 OK.
- [ ] Record the commit, tool versions and results for `docs/EVIDENCE.md`.

### Task 1: PostgreSQL only

**Produces:** `YAKSA_TEST_DB` environment variable for the backend checks. Format: a connection string to a local server, and the checks refuse other hosts.

- [ ] Change the backend checks first. `Program.cs` builds a fresh database named `yaksa_checks_<random>` from `YAKSA_TEST_DB`, runs `MigrateAsync`, creates the `Account` rows the checks use, and drops the database in `finally`. `HttpChecks.Run(connection)` uses `UseNpgsql`. Add a T06 assertion: exactly one `membership.approved` success in `AuditRecords`.
- [ ] Run against the Compose db. Expected: it compiles and fails only where in-memory code paths remain, or passes.
- [ ] Remove `UseInMemoryDatabase` and require `ConnectionStrings__Yaksa` in every environment. Delete the four `SemaphoreSlim` locks and the seven `IsRelational()` branches, so the transaction, lock and `FOR SHARE` code always runs. Remove the InMemory package.
- [ ] Publish db on loopback in `compose.yaml`.
- [ ] Rerun the backend checks. Expected: all OK, including the race on PostgreSQL.

### Task 2: One seeder, composition root and roles (F3, F4)

**Produces:** `Seeder.RunAsync(IServiceProvider)`, `Portal.UsePortal(WebApplication)`, `Roles.*`, `Roles.Staff` (resolution order).

- [ ] `Roles.cs`: one constant per role, plus `Staff` in the current `Opportunities.Staff` value order. Replace `Accounts.Officer`, `Access.Admin`, `Access.Reviewer` and every quoted role name.
- [ ] `Seeder.cs`. Every step skips rows that already exist. All steps run in one transaction under `pg_advisory_xact_lock(Access.ChangeLock)`:
  - Development: programmes, all copied from `discovery.json` and the old `Listings` seed. Slugs and text stay the same. Closing dates become relative to the Kano date.
  - Development with `Demo:OfficerPassword`: officers and Identity roles (same numbers 08000000001–015), first grants (never revived), personas and the proposals fixture.
  - Otherwise: the production access bootstrap. Same rules as `Access.Bootstrap`.
- [ ] `Portal.cs`: rate limiter, authentication, `Access.Authorize`, authorization, then the member group (no-store and CSRF filter), accounts, access, reviews, editorial, opportunities, public listings.
- [ ] `Program.cs`: migrate, then `Seeder.RunAsync`, then `UsePortal`.
- [ ] Delete `Listing`, `Discovery.Seed`, `discovery.json` and `Access.Bootstrap`. Add migration `RemoveListings` and check it only drops `Listings`.
- [ ] Web: delete `enrichDemo` and the JSON import; drop the Dockerfile copy.
- [ ] Backend checks: `HttpChecks` builds through `UsePortal` and reruns `Seeder.RunAsync` to prove idempotency and that a revoked grant is not revived.
- [ ] Run the backend checks, `npm run build` and the render tests, then rebuild Compose and run `programmes.mjs`. Expected: all pass.

### Task 3: Targeted fixes (F1, F2, F5, F6, F7)

- [ ] F1: the hub filter also returns without saving for `ForbidHttpResult` and `ChallengeHttpResult`.
- [ ] F2: `Invalid(Rules)` rejects a hosted route that has a destination. Make `Invalid` internal. Checks: hosted with a destination, external `http:`, and external `javascript:` are all invalid; valid hosted and external rules pass.
- [ ] F5: `Kano.cs` with an `internal static TimeProvider Clock`. `Student.Today`, `Member.Number`, the Governance scheduled date and `Tick` use it. T09 check: closing day 2027-01-10. Expect 22:59:59Z → 200, 23:00:00Z → 409 `closed`, 23:00:01Z → 409, each with a separate applicant.
- [ ] F6: `Api.cs` holds the shared helpers. Remove the copies.
- [ ] F7: comment on the `/hub` group stating that the filter saves and handlers must not.
- [ ] Run all suites again.

### Task 4: Demo fixture in the seeder

- [ ] Personas 08000000021 (returned case), 08000000022 (active member) and 08000000023 (alumnus with a visible mentor profile). Use fictional names containing "Demo". Each gets a case history row. The password is `Demo:OfficerPassword`.
- [ ] Proposals: a draft (review item at draft, by the Academic Director) and a withdrawn programme (state withdrawn, with a review item).
- [ ] Reset: `docker compose -p yaksa-m6 down -v` then `up`. Documented in the README.
- [ ] Checks: rerunning the seeder adds no rows; the public API excludes draft and withdrawn.

### Task 5: Evidence register (Phase 1)

- [ ] `docs/EVIDENCE.md`: one row per case (status, commit, environment, automated evidence, manual evidence, gaps), plus sessions (pending) and decisions. Link it from `docs/ACCEPTANCE.md`.

### Task 6: API acceptance gaps (Phase 2)

- [ ] `tests/client.mjs` (shared client); `tests/acceptance.mjs` covering:
  - T05: one case with its history, no fee.
  - T06: race over HTTP plus approve vs. return.
  - T07: decline reason visible to its owner only; `cases/{id}` 403 for other users and the Editor; notices 403 for pending and declined users.
  - T04: link on a member-audience listing; external apply creates no entry.
  - T09: receipt kept after withdrawal.
  - T11: blank criteria, `http:` and `javascript:` rejected with 400; corrected proposal approved and listed.
  - T03: draft and withdrawn absent from the public API.
- [ ] In `programmes.mjs`: T12 (only the applicant sees the decision) and T13 (unique bio and answer text absent from the audit).

### Task 7: Browser journeys (Phase 3)

- [ ] `apps/web/tests/acceptance.spec.ts` at 360 and 1440, covering T01, T02, T03, T04 and T08 as listed in the review. Fix `portal.tsx:49` so the language toggle keeps `return`.

### Task 8: Rehearsal and T14 (Phase 4)

- [ ] Key volume. Check that a session survives an API rebuild.
- [ ] `infra/restore-check.sh`: `pg_dump -Fc` in the db container, restore into `yaksa_restore`, compare row counts per table and fingerprints of receipts and member numbers, and exit non-zero on any difference.
- [ ] Rehearse: populate, back up, rebuild clean, check the restore, then repeat the core journeys at 360 and 1440.

### Task 9: Manual checks, session kit, close-out (Phases 5–6)

- [ ] T02 manual checklist; Hausa review pending.
- [ ] Session script: a student discovers an opportunity, an officer verifies an applicant, an editor corrects an event date. Include the observation sheet and decision log.
- [ ] Final `EVIDENCE.md`, README milestone line and `CLAUDE.md` handoff.
