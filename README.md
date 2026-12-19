# YAKSA Portal

The [Milestone 4.5 governance rules](docs/GOVERNANCE.md) supersede earlier publication and individual beneficiary approval instructions.

Yakasai Students’ Association · Kano, Nigeria  
*Assisting Students to Achieve Their Aims*

**Milestone 5.3 · 17 December 2026 · Local prototype**

The first working demonstration should let a student find an opportunity on a phone, check eligibility and apply. Officers should be able to review and publish that opportunity and review a local submission on a laptop. Both journeys must work on either device.

The [access administrator guide](docs/PERMISSIONS.md) covers appointments, time-limited grants, reviewer assignments and audit search. In Development, sign in as 08000000015 using the demo officer password and open [Permissions](http://127.0.0.1:3107/admin/access).

See the [editor walkthrough](docs/CONTENT.md) for homepage updates and member notices. The demo Editor uses 08000000014 at [Content](http://127.0.0.1:3107/admin/content).

Sign in with a [demo officer account](docs/PROGRAMMES.md) at the [officer dashboard](http://127.0.0.1:3107/admin). Assigned reviewers see programme and application totals within their scope. Tasks and navigation depend on the office held. Select a task to open its queue, then refresh the overview after a handoff. The activity panel shows your ten most recent actions. The dashboard omits applicant profiles, private comments and evidence.

Open [applications and alumni](http://127.0.0.1:3107/hub) or the [public report](http://127.0.0.1:3107/hub?view=impact). Open [Approvals](http://127.0.0.1:3107/admin/approvals) for programme proposals and consolidated shortlists. The [Milestone 4.5 guide](docs/PROGRAMMES.md) lists demo roles and walks through a complete scholarship round.

See [Membership setup and review](docs/MEMBERSHIP.md) for the development officer accounts, registration, cards and recovery.

## Run locally

From the repository root with Docker running, set a local database password once per database volume and start the three services.

```sh
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
docker compose up --build
```

Open [YAKSA](http://127.0.0.1:3107) or [Hausa](http://127.0.0.1:3107/?lang=ha). Keep the same password when restarting an existing volume. Compose is for local development only.

At startup the API applies pending migrations. It then runs `apps/api/Seeder.cs`, which holds all seed data and adds only what is missing. Demo closing dates count from the day of the first seed. To reset the demo data, run `docker compose down -v`, then start again.

When `DEMO_OFFICER_PASSWORD` is set, the seeder also adds fictional people. They all use that password.

| Login | Who |
| --- | --- |
| 08000000001 to 08000000015 | One officer for each role. See [Programmes](docs/PROGRAMMES.md). |
| 08000000021 | Student whose application was returned for a correction |
| 08000000022 | Active member with a card |
| 08000000023 | Alumna listed as a mentor |
| 08000000024 | Applicant waiting for an officer's review |

The seeder also adds a draft proposal and a withdrawn programme by the Academic Director. Neither appears in public listings. It also publishes a sample event, "Study skills day", two weeks after the first seed, for the editor session in [Sessions](docs/SESSIONS.md).

### Without Docker

Use .NET 10 and Node 24. The API needs PostgreSQL. Compose publishes its database on 127.0.0.1:55432 only. Set `YAKSA_DB_PORT` to change the port. In one terminal from the repository root run

```sh
docker compose up -d db
ConnectionStrings__Yaksa="Host=127.0.0.1;Port=55432;Database=yaksa;Username=yaksa;Password=$POSTGRES_PASSWORD" ASPNETCORE_ENVIRONMENT=Development dotnet run --project apps/api -- --urls http://127.0.0.1:5157
```

In another terminal run

```sh
cd apps/web
npm ci
npm run dev -- -H 127.0.0.1 -p 3107
```

### Checks

Run `dotnet build apps/api` at the root. Run the backend checks with `YAKSA_TEST_DB="Host=127.0.0.1;Port=55432;Username=yaksa;Password=$POSTGRES_PASSWORD" dotnet run --project tests/MembershipChecks`. Each run creates its own database on that server and drops it afterwards. In apps/web run `npm run build` and `node --test tests/render.cjs`. The latter uses mocked HTTP responses. With the site and API running, run `npx playwright install chromium` and `npm test` for browser checks at 360, 768 and 1440 pixels. Inspect the screenshots under test-results.

The bilingual directory supports search, filters and demonstration provider links. Students use /membership and /hub. Officer sign-in opens /admin. The shared menu links to membership, programmes, approvals, applications, beneficiaries, reports, notifications and profile according to role. Use **Open** to inspect records and **My profile** to sign out. The illustration is original placeholder artwork. Impact figures are omitted until verified. Hausa text requires editorial review.

## Reading order

| Document | Decision it supports |
| --- | --- |
| [Product requirements](docs/PRODUCT.md) | What belongs in the prototype? |
| [Constitution mapping](docs/CONSTITUTION.md) | Which rules come from the association? |
| [Navigation and journeys](docs/JOURNEYS.md) | How does each user complete a task? |
| [Brand and interface](docs/DESIGN.md) | How should the experience look and behave? |
| [Architecture and data](docs/ARCHITECTURE.md) | Where do rules and records live? |
| [Permissions](docs/PERMISSIONS.md) | Who can see or change each record? |
| [Delivery plan](docs/PLAN.md) | What should we build first? |
| [Acceptance tests](docs/ACCEPTANCE.md) | How will we demonstrate that it works? |

## Decisions to revisit

| Decision | Working position | Who can resolve it |
| --- | --- | --- |
| Registration fee | Unconfirmed. No payment prompt or approval dependency. | Project owner with YAKSA officers |
| Monthly dues | Separate from registration. No billing in this release. | Executive and financial officers |
| Alumni | Demonstrate separate account access with fictional users only. | YAKSA leadership through the constitutional process |
| Visual direction | Option E combines modern academic design, community heritage and institutional credibility. Review both screen sizes. | Project owner |
| Public content | Use labelled samples until photos, permissions and factual copy are supplied. | YAKSA editorial lead |
| Live membership | Confirm evidence, guardian process, retention and designated officers before real enrolment. | YAKSA leadership |

This repository owns the YAKSA frontend and backend. The Zumunta portal and Y-GIGA remain separate. The demo uses fictional listings. No real registrations, applications or deployments are included.
