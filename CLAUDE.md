# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A standalone YAKSA (Yakasai Students Association) portal prototype: an ASP.NET Core (.NET 10) API and a Next.js 16 web app. It covers opportunities, membership and programme governance.

The separate `yakasai-community` repository holds the community website, which has its own YAKSA membership portal. The two share no code, database or runtime dependency, so confirm which app the user means before changing membership behaviour.

Docs and UI text use short, plain English sentences, with Hausa alongside English. No fluent Hausa editor has reviewed the Hausa yet, so flag new Hausa text as needing review.

## Commands

Run these from the repository root.

```sh
# Docker: db + api + web at http://127.0.0.1:3107
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"   # keep the same value for an existing volume
docker compose up --build

# Without Docker (.NET 10, Node 24), in two terminals
ASPNETCORE_ENVIRONMENT=Development dotnet run --project apps/api -- --urls http://127.0.0.1:5157
cd apps/web && npm ci && npm run dev -- -H 127.0.0.1 -p 3107
```

- In Development without `ConnectionStrings__Yaksa`, the API keeps data in an EF in-memory store until restart. With a connection string it applies migrations at startup. Either way, Development seeds demo listings.
- Demo officer accounts exist only when `Demo__OfficerPassword` is set. Their logins are `08000000001` to `08000000013`, with roles listed in `docs/PROGRAMMES.md`. Tests read the same password from `DEMO_OFFICER_PASSWORD`.

Checks, from the repository root:

```sh
dotnet build apps/api
dotnet run --project tests/MembershipChecks   # workflow checks on an in-memory DB, no server needed
YAKSA_TEST_URL=http://127.0.0.1:5157 DEMO_OFFICER_PASSWORD=... node tests/programmes.mjs   # needs a running disposable Development API
```

In `apps/web`:

```sh
npm run build && node --test tests/render.cjs     # server render with mocked fetch
npx playwright install chromium && npm test       # needs site and API running; BASE_URL defaults to http://127.0.0.1:3107
npx playwright test tests/governance.spec.ts      # one spec
```

To add an EF migration: `ConnectionStrings__Yaksa=... dotnet ef migrations add <Name> --project apps/api`. `PortalDbFactory` reads the connection string from the environment.

## Architecture

- **API.** `apps/api` uses minimal APIs from a top-level `Program.cs`. `MapAccounts` creates the `/api/v1/member` group and passes it to each feature's static `Map` method (`Reviews`, `Opportunities`, …). Public listings are at `/api/v1/opportunities`. `PortalDb` (an `IdentityDbContext<Account>`) is a `partial class` split across feature files such as `Membership.cs` and `Programmes.cs`, so entities sit beside their endpoints. `ReviewClock` calls `Opportunities.Tick` every 15 seconds to process review deadlines and scheduled releases.
- **Writes.** Writes need an antiforgery token in the `X-Yaksa-CSRF` header, from `GET /api/v1/member/csrf`. `InternalsVisibleTo` lets `tests/MembershipChecks` call endpoint handlers directly.
- **Configuration.** `appsettings.json` holds `Governance` (Board threshold ₦500,000 and review hours per office) and `Membership:RegistrationFeeNaira` (unset means no fee).
- **Web.** `apps/web` is Next.js 16, built with webpack (`--webpack`). `next.config.ts` rewrites `/api/*` to `API_URL` (default `http://127.0.0.1:5157`), so only the API touches PostgreSQL. Language comes from the `?lang=ha` query parameter, which `proxy.ts` turns into an `x-locale` header. Main areas: `/opportunities`, `/membership`, `/hub` (applications, approvals, alumni and the public report, chosen with `?view=`), `/admin` (officer dashboard) and `/verify/[token]` (membership card QR).
- **Shared files.** The API and the web catalog both read `apps/api/discovery.json`, and the web Dockerfile copies it, so keep its path stable. `apps/web/app/layout.tsx` imports the brand tokens in `packages/ui/theme.css` by relative path.
- **Docs.** The files in `docs/` are the spec. `docs/GOVERNANCE.md` (Milestone 4.5) overrides earlier publication and beneficiary-approval rules. `docs/MEMBERSHIP.md` overrides the no-upload assumption in `PRODUCT.md`. `docs/ACCEPTANCE.md` defines acceptance tests T01–T14.
- Use fictional data only. The YAKSA portal must not link to Zumunta, and `tests/render.cjs` checks this.
