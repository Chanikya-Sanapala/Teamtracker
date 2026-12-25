# Team EGO — Utilization Tracker

Structured project layout built from `https://teamego-utilization.vercel.app/`.

> **Important transparency note**
> - **Frontend (`public/`):** **Exact verbatim code** extracted byte-for-byte from the live site's single-file `index.html` and split cleanly into `css/styles.css` + 20 classic `<script>` modules loaded in the exact original order (`original/index.html` keeps the untouched snapshot).
> - **Backend (`api/`):** **Reconstructed from frontend contracts.** Vercel does not expose private server-side source code, so `api/*.js` implements the exact endpoints, HTTP methods, request payloads, and JSON response schemas that the frontend calls.
> - **Database (`supabase/schema.sql`):** Combines the exact `CREATE TABLE` / `ALTER TABLE` SQL embedded in the frontend comments with inferred schemas for the remaining referenced tables.

## Project Structure

```text
Teamtracker/
├── public/                        # Frontend (exact split from live site)
│   ├── index.html                 # HTML shell, modals, CDN libs, script/css links
│   ├── css/
│   │   └── styles.css             # Exact extracted stylesheet
│   └── js/                        # Classic scripts in exact original load order
│       ├── 00-pdf-worker.js       # PDF.js worker config
│       ├── 01-config-state.js     # Supabase config, TASKS, QUOTES, state, utils
│       ├── 02-capa-tracker.js     # CAPA tracker helpers & localStorage store
│       ├── 03-kpi-metrics.js      # KPI Metrics engine, levers, Word export, Smart Assist
│       ├── 04-capa-view.js        # CAPA tracker UI & handlers
│       ├── 05-core-api-views.js   # Supabase REST helpers, stats, employees, log, dashboard
│       ├── 06-audit-ca-agenda.js  # CSV modal, Audit Tracker, CA Agenda & Word export
│       ├── 07-gmed-agenda.js      # GMED Practices Agenda module & Word export
│       ├── 08-gmed-scorecards.js  # GMED Levers, Practice Grade & Summary grid
│       ├── 09-reports-export.js   # Report / Excel / Agenda export builders
│       ├── 10-issue-tracker.js    # Issue Tracker, Smart Assist, Quarterly Wins
│       ├── 11-appeal-tracker.js   # Appeal Tracker
│       ├── 12-email-report.js     # Email Report modal & HTML/text generators
│       ├── 13-home-overview.js    # Home / Overview dashboard
│       ├── 14-ar-analysis-hub.js  # AR Analysis Hub, file parser, pre-compute, Excel export
│       ├── 15-evbv-qa-tracker.js  # EB & Auth QA Tracker & XLSX download
│       ├── 16-practice-audit.js   # Practice Audit Tracker & AI analysis
│       ├── 17-auth-session.js     # renderAll, dataFingerprint, Auth, session timeout
│       ├── 18-todo-list.js        # To-Do List, scolding engine, deadline watcher
│       └── 19-my-goals.js         # My Goals module & app boot
├── api/                           # Vercel Serverless Functions (reconstructed)
│   ├── login.js                   # POST /api/login
│   ├── aranalyze.js               # POST /api/aranalyze
│   ├── goals-compute.js           # GET  /api/goals-compute?employee_id=&year=&month=
│   └── goals-ai-assist.js         # POST /api/goals-ai-assist
├── supabase/
│   └── schema.sql                 # Full SQL schema (exact comments + inferred tables)
├── original/
│   └── index.html                 # Untouched byte-for-byte snapshot from Vercel
├── server.js                      # Zero-dependency local dev server (public/ + /api/*)
├── vercel.json                    # Vercel deployment config
├── package.json
└── .env.example
```

## Run Locally

1. Copy `.env.example` to `.env` and fill in your values:
   - `APP_USERS_JSON` (or Supabase `app_users` table) for `/api/login`
   - `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`) for `/api/aranalyze` and `/api/goals-ai-assist`
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` for `/api/goals-compute`
2. If using your own Supabase project, run `supabase/schema.sql` in the Supabase SQL Editor and update `SB_URL` / `SB_KEY` in `public/js/01-config-state.js`.
3. Start the local server (requires Node.js 18+):
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

## Deploy to Vercel

`vercel.json` is preconfigured with `"outputDirectory": "public"` and `api/*.js` serverless functions. Add the variables from `.env.example` in your Vercel project settings and deploy.
