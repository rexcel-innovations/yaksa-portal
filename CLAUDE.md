# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A standalone YAKSA (Yakasai Students Association) portal prototype: an ASP.NET Core (.NET 10) API and a Next.js 16 web app. It covers opportunities, membership and programme governance.

The separate `yakasai-community` repository holds the community website, which has its own YAKSA membership portal. The two share no code, database or runtime dependency, so confirm which app the user means before changing membership behaviour.

Docs and UI text use short, plain English sentences, with Hausa alongside English. No fluent Hausa editor has reviewed the Hausa yet, so flag new Hausa text as needing review.

## Handoff · 17 December 2026

Implementation through Milestone 5.3 is on main at 5b9b435. The Release API build and production web build passed, along with 33 backend checks and 20 render tests. Full acceptance remains open.

Next is Milestone 6 in docs/PLAN.md. Start by mapping docs/ACCEPTANCE.md T01–T14 to existing tests. Record the tested commit, environment, evidence and gaps per case. Use disposable fictional data for integration tests and restore into a separate database for T14. Check phone and desktop journeys. Report stakeholder sessions separately and leave them pending until people participate.

Keep officer workflows inside /admin. See docs/CONTENT.md for /admin/content (Editor 08000000014) and docs/PERMISSIONS.md for /admin/access (Access Administrator 08000000015). Preserve the configurable Board review threshold for budgets exceeding ₦500,000 pending confirmation. Keep registration fees inactive and document uploads optional.

## Commands

Run these from the repository root.

```sh
# Docker: db + api + web at http://127.0.0.1:3107
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"   # keep the same value for an existing volume
docker compose up --build

# Without Docker for the API (.NET 10, Node 24): Compose db on 127.0.0.1:55432 (YAKSA_DB_PORT), two terminals
docker compose up -d db
ConnectionStrings__Yaksa="Host=127.0.0.1;Port=55432;Database=yaksa;Username=yaksa;Password=$POSTGRES_PASSWORD"   ASPNETCORE_ENVIRONMENT=Development dotnet run --project apps/api -- --urls http://127.0.0.1:5157
cd apps/web && npm ci && npm run dev -- -H 127.0.0.1 -p 3107
```

- PostgreSQL is the only store; the API refuses to start without `ConnectionStrings__Yaksa`. Startup applies migrations, then runs `Seeder.RunAsync`, then serves. Reset demo data with `docker compose down -v`. That also removes the `keys` volume, which holds the API sign-in keys, so everyone is signed out.
- Demo officer accounts exist only when `Demo__OfficerPassword` is set. Their logins are `08000000001` to `08000000015`, with roles listed in `docs/PROGRAMMES.md`. Tests read the same password from `DEMO_OFFICER_PASSWORD`.

Checks, from the repository root:

```sh
dotnet build apps/api
YAKSA_TEST_DB="Host=127.0.0.1;Port=55432;Username=yaksa;Password=..." dotnet run --project tests/MembershipChecks   # creates and drops its own database; local hosts only
YAKSA_TEST_URL=http://127.0.0.1:3107 DEMO_OFFICER_PASSWORD=... node tests/programmes.mjs   # needs a running disposable Development stack
YAKSA_TEST_URL=http://127.0.0.1:3107 DEMO_OFFICER_PASSWORD=... node tests/acceptance.mjs   # acceptance cases T03–T13 over HTTP, same stack
sh infra/restore-check.sh [backup-file]   # T14: back up, restore into yaksa_restore, compare every table. Set COMPOSE_PROJECT_NAME for a named stack
```

In `apps/web`:

```sh
npm run build && node --test tests/render.cjs     # server render with mocked fetch
npx playwright install chromium && npm test       # needs site and API running; BASE_URL defaults to http://127.0.0.1:3107
npx playwright test tests/governance.spec.ts      # one spec
```

To add an EF migration: `ConnectionStrings__Yaksa=... dotnet ef migrations add <Name> --project apps/api`. `PortalDbFactory` reads the connection string from the environment.

## Architecture

- **API.** `apps/api` uses minimal APIs. `Program.cs` holds hosting and startup order (migrate, seed, serve). `Portal.cs` holds the middleware order and creates the `/api/v1/member` group, passing it to each feature's static `Map` method (`Accounts`, `Access`, `Reviews`, `Editorial`, `Opportunities`). Public listings are at `/api/v1/opportunities`. Role names are constants in `Roles.cs`.
- **Seed data.** `Seeder.cs` holds all seed data: demo listings (Development); demo officers and their first grants, four demo students (08000000021 returned case, 022 active member, 023 alumna mentor, 024 awaiting review), a draft proposal, a withdrawn programme and a published sample event (Development with `Demo:OfficerPassword`); otherwise the production Access Administrator bootstrap. Registration refuses every seeded number. Each step inserts only what is missing, in one transaction under the access lock. A revoked grant is never renewed. `PortalDb` (an `IdentityDbContext<Account>`) is a `partial class` split across feature files such as `Membership.cs` and `Programmes.cs`, so entities sit beside their endpoints. `ReviewClock` calls `Opportunities.Tick` every 15 seconds to process review deadlines and scheduled releases.
- **Writes.** Writes need an antiforgery token in the `X-Yaksa-CSRF` header, from `GET /api/v1/member/csrf`. `InternalsVisibleTo` lets `tests/MembershipChecks` call endpoint handlers directly.
- **Configuration.** `appsettings.json` holds `Governance` (Board threshold ₦500,000 and review hours per office) and `Membership:RegistrationFeeNaira` (unset means no fee).
- **Web.** `apps/web` is Next.js 16, built with webpack (`--webpack`). `next.config.ts` rewrites `/api/*` to `API_URL` (default `http://127.0.0.1:5157`), so only the API touches PostgreSQL. Language comes from the `?lang=ha` query parameter, which `proxy.ts` turns into an `x-locale` header. Main areas: `/opportunities`, `/membership`, `/hub` (applications, alumni and the public report, chosen with `?view=`), `/admin` (officer dashboard and /admin/approvals) and `/verify/[token]` (membership card QR).
- **Shared files.** `apps/web/app/layout.tsx` imports the brand tokens in `packages/ui/theme.css` by relative path.
- **Docs.** The files in `docs/` are the spec. `docs/GOVERNANCE.md` (Milestone 4.5) overrides earlier publication and beneficiary-approval rules. `docs/MEMBERSHIP.md` overrides the no-upload assumption in `PRODUCT.md`. `docs/ACCEPTANCE.md` defines acceptance tests T01–T14.
- Use fictional data only. The YAKSA portal must not link to Zumunta, and `tests/render.cjs` checks this.
