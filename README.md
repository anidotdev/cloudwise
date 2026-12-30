# CloudWise

Cloud Hackathon 2026, Problem 2 · ABES Cloud fictional rate card.

## 1. Overview

CloudWise recommends a cloud service and deployment model, then simulates monthly costs and scaling.

## 2. System parameters and file

Everything numeric lives in `lib/config.ts`; the formulas live in `lib/estimate.ts`, `lib/rules.ts`, and `lib/breakeven.ts`.

| Parameter | Value | Where |
|---|---|---|
| Utilisation | 0.7 (70%) | `UTILISATION` in `lib/config.ts` |
| Minimum instances | 1 every hour | `MIN_INSTANCES` in `lib/config.ts` |
| Scale-up delay | 1 hour | `SCALE_UP_DELAY_HOURS`; `simulate()` in `lib/estimate.ts` |
| Month | 30 identical days = 720 hours | `DAYS_PER_MONTH`, `HOURS_PER_MONTH` in `lib/config.ts` |
| IaaS VM rates | Small ₹4/h, 100 req/s · Medium ₹8/h, 200 req/s · Large ₹16/h, 400 req/s | `IAAS_VMS` in `lib/config.ts` |
| Reserved IaaS | 40% off, charged all 720 hours, same capacity | `RESERVED_DISCOUNT` in `lib/config.ts` |
| PaaS | ₹6/h, 150 req/s, adds 1 instance per hour | `PAAS` in `lib/config.ts` |
| SaaS | ₹150/user/month, unlimited capacity | `SAAS` in `lib/config.ts` |
| On-premise | ₹2,40,000 over 36 months + ₹3,000/month per server; 280 req/s per server (VM Large 400 × 70%) | `ON_PREMISE` in `lib/config.ts` |
| Storage | ₹2 per GB-month | `STORAGE_RATE` in `lib/config.ts` |
| Data out | ₹5 per GB | `TRANSFER_RATE` in `lib/config.ts` |
| Templates | College ERP: 200 users, 50 GB storage, 100 GB out, curve `20×8, 300×10, 100×6`. Food delivery: 1200 users, 80 GB storage, 150 GB out, morning ramp with lunch and dinner peaks | `TEMPLATES` in `lib/config.ts` |
| Input limits | Each number finite, 0 to 1,000,000; 24 hourly values; name 1 to 80 characters after trim; flags optional and default `false` | `lib/validate.ts`, tests in `lib/validate.test.ts` |

Formulas in `lib/estimate.ts`:

- `needed[h] = max(1, ceil(rps[h] / (capacity × 0.7)))`.
- `running[h] = min(needed[h], running[h-1] + step)` (billed); `serving[h] = min(needed[h], running[h-1])` (ready). `step = 1` for PaaS and unlimited for IaaS. Two days are simulated and the second is reported.
- Breach hour: `serving[h] < needed[h]`.
- On-demand and reserved compute all three VM sizes and keep the cheapest. Reserved bills `peak × 720 × hourly × 0.6`.
- On-premise servers: `max(1, ceil(peakRps / 280))`; monthly cost per server is `240000 / 36 + 3000`.
- Savings from scaling: `peak × 720 × hourly − scaled compute`.
- Waste: `(peak × 24 − sum(needed)) / (peak × 24)` for the chosen IaaS VM.
- Mixed plan: try every VM size and every reserved count from 0 to peak; reserved hours bill 720 × hourly × 0.6, burst hours bill on-demand. The cheapest compute wins (ties keep fewer reserved).
- Eligibility: OS control rules out PaaS and SaaS. Data on campus rules out all public-only options (on-demand, reserved, PaaS, SaaS, mixed), leaving on-premise. "Cheapest" means the lowest total among eligible options.
- Options return `{ compute, storage, transfer, total, eligible, reason }`. Storage and data out apply to on-demand, reserved, PaaS and mixed, not SaaS or on-premise (`ASSUMPTIONS` in `lib/config.ts`). Instances are billed from the hour ordered; a breach means demand is above 70% utilisation. These flags and notes are shown on `/how-we-decide`.

Recommendation rules, first match wins (`SERVICE_RULES` and `DEPLOYMENT_RULES` in `lib/rules.ts`; reasons quote the user's numbers):

| Order | Service model | Deployment model |
|---|---|---|
| 1 | OS control required → IaaS | On campus and peak ≥ 3× average → hybrid |
| 2 | Data on campus → IaaS | On campus → private |
| 3 | SaaS total ≤ PaaS total → SaaS | Shared with other institutions → community |
| 4 | Otherwise → PaaS | Otherwise → public |

Bonus calculations in `lib/breakeven.ts`: 36-month upfront cash is `servers × ₹2,40,000`; cumulative cloud is the cheapest eligible non-on-premise option's monthly total × months. The ₹3,000/server monthly running cost is deliberately left out of this simple break-even view and is stated in the UI. Break-even month is `ceil(upfront / monthly cloud)`; if it is above 36, the verdict is "Never within 36 months".

Reference test case (`lib/estimate.test.ts`): Small needed `1, 5, 2`; on-demand compute/total `8400 / 9000`; reserved `8640 / 9240`; PaaS `7740 / 8340`; SaaS total `30000`; on-premise total `19333.33`; breach hours IaaS `[8]`, PaaS `[8, 9]`; waste `41.67%`; saved `6000`; best mixed `2 reserved`, compute `7056`; recommendation `PaaS`, `public`.

## 3. Architecture

![CloudWise architecture](docs/architecture.svg)

Four runtime layers plus one shared pure engine. No layer runs on a self-managed VM.

| Layer | What runs there | Service model | Why this model |
|---|---|---|---|
| Client / presentation | React client components: console template switching, estimate form, elasticity and break-even charts, save and print controls | SaaS-style web UI (no install) | Works on phone and laptop; only the browser UI is shipped, with no separate desktop or mobile app to maintain. |
| App / server | Next.js App Router on Vercel Hobby: server pages, route handlers, static asset and font delivery | **PaaS** (serverless functions + CDN) | No VM or OS to patch, automatic HTTPS and CDN, scales to zero, and the Hobby tier costs $0. |
| Shared engine | `lib/config.ts`, `lib/estimate.ts`, `lib/rules.ts`, `lib/breakeven.ts`, `lib/validate.ts`, `lib/format.ts` | In-process module inside the app (not a separate cloud service) | The same pure functions run in the browser, server pages and API routes, so costs cannot disagree between surfaces. No extra network hop or service to pay for. |
| Data | Neon Postgres table `scenarios`; access is isolated in server-only `lib/db.ts` using the `@neondatabase/serverless` HTTP driver | **Managed database (DBaaS / PaaS)** | Free tier, no database server or connection pool to manage. Only validated inputs are stored; every result is recomputed. |

Flow in one line each:

- `/` is a static Server Component page. It calls `estimate()` for both templates at build time and passes the results to `HomeConsole`, which switches templates in the browser without another calculation.
- `/estimate` renders the initial College ERP result, then edits and template keys run the same `validateInput()` and `estimate()` functions in the browser. `POST /api/estimate` exposes the identical validation and calculation to other clients.
- `POST /api/scenarios` validates the name and inputs, checks `DATABASE_URL`, then writes one row with `crypto.randomUUID()`. `/scenario/[id]` and `/compare` read rows on the server, validate the stored JSON again, and recompute results with `estimate()`.
- `GET /health` reads `ROLL_NO` and the first 7 characters of `VERCEL_GIT_COMMIT_SHA` per request, falling back to `"local"`. `/api/health` is kept as an alias.

What is deliberately not used: IaaS VMs, containers/Kubernetes, on-premise hosting, login/auth, an ORM, a UI kit, a chart library, a state library, or uploaded images. None is needed for this scope, and each would add cost or code to explain.

## 4. Proof of zero cost

| Resource | Plan used | Cost | Card required | Notes |
|---|---|---|---|---|
| Hosting, CDN, serverless functions, HTTPS | Vercel Hobby | $0 | No | Vercel builds and serves the app from a `*.vercel.app` URL. |
| Postgres database | Neon Free (`free_v3`) via the Vercel Marketplace Neon integration | $0 | No | Resource `cloudwise-db`, region `sin1`, Neon Auth and Realtime off. Holds one small `scenarios` table within the free plan. |
| Fonts | `next/font/google`, self-hosted at build | $0 | No | Barlow Condensed, Geist, IBM Plex Mono. |
| Domain | `cloudwise-hazel.vercel.app` | $0 | No | No custom domain bought. |
| Libraries | Open source (Next.js, React, `@neondatabase/serverless`) | $0 | No | No paid API, auth, UI, chart or state library. |

Monthly cost = Vercel Hobby $0 + Neon Free $0 + fonts $0 + domain $0 = **$0 (₹0) per month**. The repository creates no paid resource and needs no payment card; the Neon resource was provisioned on the Free plan with no paid add-on.

Live proof checked on 30 December 2026: `https://cloudwise-hazel.vercel.app/` returned HTTP 200, `GET /health` (and `/api/health`) returned HTTP 200 with `roll_no` `2500321540023`, `problem` `2` and the deployed commit's first 7 characters, and `POST /api/estimate` returned the reference case (`PaaS`, `public`, PaaS total `8340`, mixed compute `7056`). The Neon-backed path was also verified locally and on production: `POST /api/scenarios` returned `201`, and `/scenario/{id}` and `/compare` returned `200` with the saved inputs recomputed. The production database contains two seeded demo scenarios, "College ERP" and "Food delivery".

Limits of this proof: Hobby is for personal, non-commercial projects and both free tiers have fair-use/usage allowances. Above hackathon/demo scale, Vercel or Neon may ask for an upgrade; that would no longer be $0. `DATABASE_URL` is now set on Vercel for Production, Preview and Development, so saving and compare work live. `ROLL_NO` is set to `2500321540023` in all three environments, so `/health` returns that roll number. `commit` reports the deployed Git commit's first 7 characters.

## 5. Scaling to 800 users and what fails first

Assumption: **800 distinct users over a demo day, with bursty traffic (tens of simultaneous requests)**, not 800 requests per second. The 800 figure is external users; a SaaS scenario input of 800 users is trivial for the engine.

What holds:

- `/`, `/estimate` and `/how-we-decide` are static or partially prerendered, so HTML, CSS, fonts and JS come from Vercel's CDN.
- The engine is constant-size: 24 hours, 5 options and at most 3 VM sizes. The mixed search is bounded by the validated input cap (at most about 14,286 reserve counts per VM at `1,000,000` req/s), so no unbounded loop exists.
- No session or result is cached in server memory; any server instance can answer any request.

What fails first, in order:

1. **Neon Free compute and database wake-up latency for saved scenarios.** `/scenario/[id]` and `/compare` query Neon on every request, and `POST /api/scenarios` writes a row each time. At demo scale the Free compute allowance and a sleeping free-tier database waking up are the first things users will feel. The HTTP driver avoids connection-pool exhaustion, but it does not remove compute limits or cold starts.
2. **Vercel Hobby function concurrency and fair-use limits.** Static pages stay fast, but bursts on `/api/estimate`, `/api/scenarios`, `/scenario/[id]` and `/compare` all invoke serverless functions. Hobby has no SLA and can queue or throttle; this appears only after real concurrency, not while browsing.
3. **Unbounded writes on a public endpoint.** There is no auth or rate limit on `POST /api/scenarios`. 800 users, or one script, can create unlimited rows; the picker lists only the newest 50 (marked `shortcut` in `lib/db.ts`) and there is no delete or retention. Database storage and noisy reads degrade before the calculation does.
4. **Worst-case allowed input hitting CPU.** `1,000,000` req/s makes the mixed-plan search check about 14,000 reserve counts per VM. One request is about 14 ms locally, but 800 concurrent worst-case API calls would burn serverless time. The two real templates are far smaller and effectively instant.

Fix order if this grows past a demo: add rate limiting and retention/pagination for saves, cache or batch the read path for scenario/compare pages, and watch Neon/Vercel free-tier usage. Only after that consider paid tiers.

## 6. Setup, environment and endpoints

Requirements: Node 22+ (tested on Node 22.24), pnpm 12+ (`corepack enable pnpm`), and a free Neon Postgres database for save/compare. Vercel CLI or a Vercel account is only needed to deploy.

**Already provisioned for this project** (30 December 2026):

- Neon Free (`free_v3`) was installed from the Vercel Marketplace integration for the `cloudwise` project. The resource is `cloudwise-db`, region `sin1`, with Neon Auth and Realtime turned off.
- Vercel added `DATABASE_URL` (plus related Neon variables) to Production, Preview and Development and connected the resource to the project.
- `vercel env pull` wrote development credentials to `.env.local`. That file is git-ignored; never commit it.
- The `scenarios` table was created automatically on the first query, and two demo rows are seeded: `College ERP` and `Food delivery`.
- `ROLL_NO=2500321540023` is set on Vercel for Production, Preview and Development and in `.env.local`; `/health` returns it after the production redeploy.

To set up a fresh copy from scratch, install Neon from the Vercel Marketplace (or create a free Neon project), connect it so `DATABASE_URL` is added, then:

```bash
pnpm install
pnpm dlx vercel@latest env pull .env.local   # or copy .env.example and fill the values
# add ROLL_NO=your_roll_number to .env.local
pnpm dev                                      # http://localhost:3000
```

Environment variables:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | For save/compare | Neon Postgres connection string. Already set by the Neon integration on Vercel and in `.env.local`. The `scenarios` table is created automatically on first query (`CREATE TABLE IF NOT EXISTS`); `db/schema.sql` has the same schema for manual setup. |
| `ROLL_NO` | Shown by `/health` | Your roll number; returned as `roll_no`. Set to `2500321540023` on Vercel (Production, Preview, Development) and in `.env.local`. |
| `VERCEL_GIT_COMMIT_SHA` | Optional | Set by Vercel when Git metadata is available. `/health` returns its first 7 characters, or `"local"` when missing. |

Commands: `pnpm test` (32 tests through `node --test`; Node runs the TypeScript test files directly), `pnpm lint`, `pnpm build`, `pnpm start`.

Vercel deployment: `DATABASE_URL` and `ROLL_NO` are already set for Production, Preview and Development. After changing either value, redeploy with `pnpm dlx vercel@latest deploy --prod --yes`. `/health` returns `"roll_no": "2500321540023"` and the deployed commit's first 7 characters; saving, scenario pages and compare work live against Neon.

Endpoints:

| Method | Path | Purpose | Success | Errors |
|---|---|---|---|---|
| `GET` | `/health` (alias `/api/health`) | Deployment identity | `200 {"roll_no": "...", "problem": 2, "commit": "abc1234"}` | — |
| `POST` | `/api/estimate` | Validate inputs and return the full estimate | `200` estimate result (options, mixed, curves, recommendation, cheapest) | `400` invalid JSON, wrong shape, missing/excess hourly values, negative/non-numeric values, non-boolean flags |
| `POST` | `/api/scenarios` | Save scenario inputs only | `201 {"id": "...", "name": "...", "created_at": "..."}` | `400` invalid JSON/name/input; `503` missing `DATABASE_URL`; `500` database failure |

`POST /api/estimate` and `POST /api/scenarios` accept JSON. The estimate body is `{ rps, users, storage, out, osControl?, onCampus?, shared? }`: `rps` must contain exactly 24 finite numbers from 0 to 1,000,000; `users`, `storage` and `out` are finite numbers in the same range; flags are booleans and optional (default `false`). The scenario body is `{ name, input }`, where `name` is 1–80 characters after trimming and `input` uses the estimate shape. Structured errors look like `{"error": "rps[8] must be a non-negative number up to 1000000."}`.

Pages: `/` console homepage · `/estimate` form, results, charts, mixed plan, break-even, save and print · `/scenario/[id]` saved scenario recomputed · `/compare?a=&b=` side-by-side comparison · `/how-we-decide` rules, assumptions and rate card.

## 7. Links

- Live app: <https://cloudwise-hazel.vercel.app>
- Live health check: <https://cloudwise-hazel.vercel.app/health>
- Architecture diagram: [PNG](docs/architecture.png) · [PDF](docs/architecture.pdf) · [SVG source](docs/architecture.svg)
- Database: Neon `cloudwise-db` (Free, `sin1`) via the Vercel Marketplace integration, connected to Vercel project `cloudwise`; table schema in [`db/schema.sql`](db/schema.sql)
- Environment names: [`.env.example`](.env.example)
- Core files: [`lib/config.ts`](lib/config.ts) · [`lib/estimate.ts`](lib/estimate.ts) · [`lib/rules.ts`](lib/rules.ts) · [`lib/estimate.test.ts`](lib/estimate.test.ts) · [`lib/breakeven.ts`](lib/breakeven.ts)
- Source code (GitHub): <https://github.com/anidotdev/cloudwise> (`main` branch). No custom domain. Vercel deploys are currently made with the Vercel CLI, not a GitHub auto-deploy integration.

## 8. Declaration with AI tools

AI tools used: **OpenCode coding agent** running **DeepSeek V4.1 Flash** (Token Harbor, free). It was used to scaffold the Next.js app, write and test the code, write this README and the architecture diagram, and perform browser/DOM verification. Skills loaded as guidance: ponytail, interface-design, frontend-design, design-taste-frontend, better-ui, improve-animations, browser, ponytail-audit.

The project idea, parameters, formulas, recommendation rules, test expectations, palette and scope came from the student's Cloud Hackathon 2026 build contract. All prices are fictional (ABES Cloud rate card). No company website, logo, copy or image was copied; the homepage uses only CSS and inline SVG. The AI did not add any paid service, paid plan or payment card.

The submitting student should add any other tools they used, fill in their name, and be able to explain every file and make a live change in the viva:

- Student name: ______________________
- Roll number: **2500321540023** (also set as `ROLL_NO`)
- Other AI tools, if any: ______________________
- Signature / date: ______________________

## 9. Ponytail audit

See the audit report below; it is a read-only review of the whole repository at this commit.

Audit date: 30 December 2026. Read-only review of the whole repository, re-checked after the Neon database was provisioned and the live save/read path was verified.

**What this repo does:** It recommends a cloud service and deployment model, prices five options over a 24-hour scaling simulation, and saves scenario inputs for comparison. Assumed load: 800 distinct users over a demo day with bursty concurrency (tens of simultaneous requests), not 800 requests per second.

**Must fix:** none found.

**Should fix:**

1. **A public save endpoint can be filled without limit** (`app/api/scenarios/route.ts`, `lib/db.ts`)
   - **What this is:** `POST /api/scenarios` validates a name and inputs, then inserts a row with no login, rate limit, or retention.
   - **Problem:** One script sending valid requests in a loop can grow the table without bound, use up Neon's free allowance, and push older scenarios out of the newest-50 picker.
   - **Fix:** Add a small per-IP or per-token rate limit and a retention or pagination rule before public promotion. The existing loop is already bounded by validation; only the write volume is open.
   - **If we skip it:** A single abuser can exhaust the free database tier; this is the first failure in the 800-user scaling section.

2. **The Neon save/read path has no automated test** (`lib/db.ts`, `app/api/scenarios/route.ts`, `app/scenario/[id]/page.tsx`, `app/compare/page.tsx`)
   - **What this is:** `saveScenario`, `getScenario`, and `listScenarios` are the only code that talks to Neon.
   - **Problem:** The live path has now been checked manually (browser save from `/estimate`, `/scenario/{id}`, `/compare`, and a production `POST /api/scenarios` returning `201`), but none of the 32 unit tests touches Neon. A future SQL or driver change would pass tests and build, then fail only at runtime.
   - **Fix:** Add a small integration test that runs save → get → list → delete against a Neon test branch, and include `DATABASE_URL` in the test environment. Keep the manual smoke check as a backstop.
   - **If we skip it:** A database regression is caught only when someone saves a scenario manually, not by `pnpm test`.

3. **Two assumption flags do not change any calculation** (`lib/config.ts` `ASSUMPTIONS.billFromHourOrdered`, `ASSUMPTIONS.breachUtilisation`)
   - **What this is:** Three assumptions live in config. `storageAndTransfer` is read by `makeOption`; the other two are only shown in notes.
   - **Problem:** If someone changes `billFromHourOrdered` to `false` or edits `breachUtilisation` during a live change, the billing and breach formulas do not change because `simulate()` and `neededInstances()` use their own logic and `UTILISATION`.
   - **Fix:** Either remove those two config fields and keep the notes as text, or wire them into `simulate()` and `neededInstances()`. Removing them is smaller and avoids implying a switch that is not wired.
   - **If we skip it:** A viva question about changing an assumption flag exposes that only one of the three flags is connected to the engine.

**Nice to have:**

4. **The table schema is written twice** (`lib/db.ts` inline DDL and `db/schema.sql`)
   - **What this is:** Both files define `scenarios(id, name, input, created_at)`.
   - **Problem:** A future column change can update one copy and forget the other; the automatic DDL is what actually runs at runtime.
   - **Fix:** Keep the inline DDL as the single source and describe `db/schema.sql` as a generated/manual reference, or import the SQL from one shared constant.
   - **If we skip it:** The two definitions drift over time; current behaviour is correct.

5. **A few tiny helpers are copied** (`lib/estimate.ts`, `lib/breakeven.ts`, `app/compare/CompareBoard.tsx`, `components/ElasticityChart.tsx`, `app/HomeConsole.tsx`)
   - **What this is:** `round2` exists in three files; hour formatting exists in three files.
   - **Problem:** A change to rounding or time labels has to be made in several places. Each copy is only a few lines.
   - **Fix:** Export `round2` and `hourLabel` from `lib/format.ts` and import them; about ten lines leaner. No dependencies change.
   - **If we skip it:** Slightly more editing for the next change; no wrong result today.

**Verdict:** Healthy for the hackathon demo. The Neon path is provisioned and verified live; add save-endpoint rate limiting/retention and an automated Neon integration test before calling it production-ready.

**Lean:** about -10 lines possible; no dependencies removable.

**Not checked:** an automated Neon integration test (the live path was checked manually), the native print dialog/PDF output (print CSS and `window.print()` wiring were checked instead), OS-level `prefers-reduced-motion` emulation, and GitHub-to-Vercel auto-deploy (the repository is on GitHub, but Vercel is deployed via CLI).
