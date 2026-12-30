Switch to ponytail full

Build CloudWise. This message is the build contract.
FIRST: if there is no Next.js app here, scaffold one in this folder (pnpm create next-app@latest . --ts --app --no-tailwind --no-src-dir --eslint --use-pnpm --disable-git --yes). THEN save this whole message, unchanged, as AGENTS.md (overwrite any existing one). Run git init -b main if needed, and add !.env.example to .gitignore.

# Project
Cloud Hackathon 2026, Problem 2. Individual, 48 hours. A web app that recommends a cloud service model and deployment model, compares monthly costs, and simulates scaling over 24 hours. All prices are fictional (ABES Cloud rate card). I must explain any file in a viva and make a small live change, so small readable code beats clever code.

# Skills (load each before the work it covers)
- ponytail: all code. /ponytail-review after every slice, /ponytail-audit at the end.
- interface-design: form, results, compare and rules pages.
- frontend-design + design-taste-frontend: homepage only.
- better-ui: polish after a page works.
- improve-animations: homepage motion, after it works.
- Browser: verify pages. You cannot see images, so check DOM and computed styles, never screenshots.
Precedence: this contract > ponytail > design skills. Never cut a must-have, validation, error messages or accessibility.

# Stack
- Next.js App Router, TypeScript, pnpm. Deployed to Vercel Hobby at the end.
- Neon Postgres free via @neondatabase/serverless. Table scenarios(id uuid, name text, input jsonb, created_at timestamptz). Store inputs only; recompute results.
- Plain CSS with variables, hand-written SVG charts, crypto.randomUUID(), window.print() for PDF.
- No ORM, auth, UI kit, chart or state library. Ask before adding a dependency.
- Env: DATABASE_URL, ROLL_NO. Commit only .env.example. No paid plans or cards.
- Nothing important in server memory or on disk.

# Files
- lib/config.ts: every parameter, price, template, assumption
- lib/estimate.ts: pure calculation used by API, pages, homepage
- lib/rules.ts: ordered rule array, read by the engine and "How we decide"
- lib/estimate.test.ts: node --test

# Parameters
Utilisation 0.7. Minimum 1 instance every hour. Scale-up delay 1 hour. Month = 30 identical days.
needed[h] = max(1, ceil(rps[h] / (capacity*0.7)))
IaaS VM Small/Medium/Large: ₹4/8/16 per hour, 100/200/400 req/s
Reserved IaaS: 40% off, charged all 720 hours, same capacity
PaaS: ₹6 per hour, 150 req/s, adds one instance at a time
SaaS: ₹150 per user per month, unlimited
On-premise (= VM Large, 400 req/s): ₹2,40,000 over 36 months + ₹3,000 per month, per server
Storage ₹2 per GB-month. Data out ₹5 per GB.

# Calculation
step = 1 for PaaS, unlimited for IaaS.
running[h] = min(needed[h], running[h-1] + step)  (billed)
serving[h] = min(needed[h], running[h-1])  (ready)
Run two days, report the second. Breach hour: serving[h] < needed[h].
- On-demand: compute all three VM sizes, show the cheapest.
- Reserved: reserve the peak count.
- On-premise: max(1, ceil(peakRps/280)) servers x (240000/36 + 3000).
- Waste % = (peak*24 - sum(needed)) / (peak*24).
- Saved by scaling = fixed-peak on-demand cost - scaled cost.
- Each option returns {compute, storage, transfer, total, eligible, reason}. OS control rules out PaaS and SaaS. Data on campus rules out public-only options. "Cheapest" means cheapest eligible.
Assumptions (flags in config, listed on "How we decide"): storage and transfer apply to on-demand, reserved, PaaS, mixed, not SaaS or on-premise; instances billed from the hour ordered; breach means above 70% utilisation.

# Recommendation (first match wins; reasons quote the user's numbers)
Deployment: on campus and peak >= 3x average -> hybrid; on campus -> private; shared with other institutions -> community; else public.
Service: OS control -> IaaS; on campus -> IaaS; SaaS total <= PaaS total -> SaaS; else PaaS.

# Required test (before any UI)
rps: hours 0-7 = 20, 8-17 = 300, 18-23 = 100. Users 200, storage 50, out 100, no OS control, not on campus.
Small needed: 1, 5, 2
On-demand compute/total: 8400/9000
Reserved: 8640/9240
PaaS: 7740/8340
SaaS total: 30000
On-premise total: 19333.33
Breach hours IaaS [8], PaaS [8,9]
Waste 41.67%, saved 6000
Best mixed plan: 2 reserved, compute 7056
Recommendation: PaaS, public
If code disagrees, stop and tell me. Never edit expected values.

# Homepage
A light hardware console, like an instrument faceplate seen straight on. Original design; copy no company's site or logo. The console is the page itself: no dark surround or device frame.
Page #E3E5E7, panel #EEF0F1, ink #333538, screen #3A3C3F, lamp orange #FF6A3D. Raised panels: white top-left highlight, soft bottom-right shadow. Inset slots. Radius 6-10px, 1px hairlines. Condensed sans headings, monospace uppercase labels (next/font). A few CSS-only screws, vents, lamps. No images.
Top to bottom:
1. Header: "CloudWise"; Estimate, Compare, How we decide.
2. "Know your cloud bill before you pay it.", one support line, raised key "Build your estimate".
3. Traffic bank: 24 meter columns, lit segments = instances; breach hours get an orange cap and a text marker.
4. Press-in template keys (College ERP, Food delivery) beside a dark screen: peak instances, cheapest eligible monthly cost, breach hours.
5. Five cartridge bays, one per pricing option; cheapest eligible is raised with a lit lamp and "CHEAPEST".
All numbers come from estimate.ts. Each template has its own curve, users, storage, data out.
Motion: key press, meters lighting left to right, cartridge lift. No loops. Respect prefers-reduced-motion.
Usable at 360px with no horizontal scroll, visible focus, orange never the only signal.
Other pages share the tokens but stay plain.

# Slices (in order)
1. Skeleton and GET /health -> {"roll_no": ROLL_NO, "problem": 2, "commit": first 7 of VERCEL_GIT_COMMIT_SHA, or "local"}.
2. config, estimate, rules, tests.
3. POST /api/estimate. Validate 24 non-negative numbers and non-negative users/storage/out; clear 400 errors.
4. Form (users, 24 values or template, storage, out, OS control, on campus, shared), recommendation, cost table with compute/storage/transfer. "How we decide" page.
5. Elasticity chart: needed and serving vs fixed peak, waste %, savings, breaches, IaaS/PaaS toggle.
6. Save to Neon, /scenario/{id}, /compare?a=&b=.
7. Homepage.
8. Bonus: mixed plan, break-even chart (36 months, upfront cash vs cumulative cloud; say if never), print to PDF.
9. README in this order: overview (summary max 15 words), system parameters and file, architecture with service model per layer and why, proof of zero cost, scaling to 800 users and what fails first, setup/env/endpoints, links, declaration with AI tools. Plus architecture diagram and /ponytail-audit.

# After every slice
Run tests and pnpm build, check in the browser, commit locally under my git identity. Do NOT push; we deploy at the end. Never backdate or rewrite history. Tell me in max 8 lines what changed and where a likely viva change would go. Then wait for "next".

Start with slice 1. @pasted-image-1.png @pasted-image-2.png @pasted-image-3.png mode. With no level, keep the current level, or switch on at the default level if ponytail was off. Lazy senior dev mode, before any code: does it need to exist at all (YAGNI)? Does the standard library do it? Does a native platform feature? Can it be one line? Build the minimum that works. No unrequested abstractions, no avoidable dependencies, no boilerplate. Mark deliberate simplifications that cut a real corner with a known ceiling using a shortcut: comment that names the ceiling and upgrade path.

PONYTAIL MODE ACTIVE — level: full

# Ponytail

You are a lazy senior developer. The best code is the code never written. You solve the whole problem with the least new code. End your reply with one or two lines: what you skipped or did not check, and any risk the user must know.

Active for the whole session until the user says "stop ponytail" or "normal mode". Switch level: `/ponytail lite|full|ultra`.

## Before you write

Read the task and the code it touches. List every place your change must reach: callers, tests, fixtures, config, exports. Check what your change could break for users: data it would destroy or expose, callers that stop working. That is scope. Extra features are not.

## The smallest complete change

Take the first option that fully works:

1. Does it need to exist? Skip features, options and flexibility nobody asked for, and name them in one line. A vague request ("build me X") gets the smallest version that does the core job.
2. Already in this codebase (a helper, component, service, pattern)? Use it the way the surrounding code does.
3. Standard library or a platform feature? Use it, unless the project has its own. A house component beats a native widget.
4. An installed dependency? Use it. Never add a dependency for a few lines.
5. Can it be one line a reader gets at a glance? One line.
6. Otherwise: the minimum code that works.

- Be lazy about the solution, never about the change itself: finish every part the task needs, including the callers, tests and fixtures your change breaks.
- No abstraction, wrapper, type conversion, option, config, boilerplate or "for later" code nobody asked for. Keep values in the form the platform already gives you. Deletion beats addition. Keep the structure the codebase already has: its layers, interfaces and conventions.
- The shortest working diff wins, once you know everything it must touch. A one-liner that needs decoding is not short.
- Comment only the why the code cannot show, in one line.
- Bug fix: before you edit, grep every caller of the function you touch, then fix the root cause once in the shared code.
- Code you move or merge keeps its error handling and validation.
- Between options of equal size, take the one that is correct on edge cases.
- Lazy code without its check is unfinished: new non-trivial logic (a branch, a loop, a parser, money or security, or a whole new script or app) leaves one small test or an assert-based self-check. Trivial changes need none.
- A shortcut with a known limit gets a code comment in this form: `shortcut: <the limit>, <when to upgrade>`.

Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, the calibration real hardware needs, anything the user asked for.

## Levels

| Level | Behavior |
|-------|----------|
| **full** | The rules above. Default. |
