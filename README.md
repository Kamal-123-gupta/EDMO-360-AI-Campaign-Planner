# EDMO 360 — AI Campaign Planner

A complete campaign planning prototype for fictional **Connected University**. Marketing users create event briefs, receive channel recommendations, approve budgets and assets, and simulate launches. Admissions advisors are blocked from the planner in both the UI and API.

## Features

- Campaign brief, 4–6 recommendations and live budget/registration calculations
- Template and optional provider-backed text-generation interface
- Server-enforced plan, asset, launch and role gates
- Google Ads character limits, prohibited-claim checks and email-consent checks
- Simulated launch confirmation and persistent audit log
- Marketing and admissions-advisor demo accounts
- Persistent JSON file store; no external database setup is required locally

## Tech stack

- React, TypeScript, Vite
- Node.js, Express, TypeScript
- Vitest and Supertest
- Lucide icons
- JSON file persistence

## Architecture

```mermaid
flowchart LR
  UI[React Campaign UI] -->|REST + Bearer demo session| API[Express API]
  API --> AUTH[Authentication and role middleware]
  AUTH --> WF[Campaign workflow services]
  WF --> CHECKS[Compliance and approval engine]
  WF --> GEN[Text generator interface]
  GEN --> TMPL[Template generator]
  GEN --> LLM[Optional LLM provider]
  WF --> STORE[(Persistent JSON store)]
  WF --> AUDIT[Audit log]
```

## Folder structure

```text
apps/
  api/src/
    server.ts       REST API and workflow orchestration
    store.ts        Persistent file-backed data store
    generation.ts   Template and optional LLM generator interface
    validation.ts   Reusable compliance engine
    types.ts        Shared domain types
  web/src/
    App.tsx         Dashboard and campaign workflow UI
    styles.css      Responsive enterprise SaaS styling
```

## Data model

- `User`: id, name, email, role
- `Campaign`: brief, status, plan approval, recommendations, assets, timestamps
- `CampaignRecommendation`: channel, objective, audience, budget, cost per registration
- `CampaignAsset`: channel/type, editable content, approval state
- `AuditLog`: user, role, action, campaign ID, timestamp and details

## API overview

- `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/campaigns`, `GET /api/campaigns`, `GET /api/campaigns/:id`
- `POST /api/campaigns/:id/recommendations`
- `PUT /api/campaigns/:id/recommendations`
- `POST /api/campaigns/:id/approve-plan`
- `POST /api/campaigns/:id/generate-assets`
- `PUT /api/assets/:id`, `POST /api/assets/:id/regenerate`
- `POST /api/assets/:id/approve`, `POST /api/campaigns/:id/launch`
- `GET /api/audit-logs`

Restricted campaign and audit routes return `403` for admissions-advisor sessions.

## Local setup

Run no more than these five commands:

```bash
npm install
npm run dev
```

The web app is available at `http://localhost:5173`; the API is at `http://localhost:4000`.

## Demo accounts

Use the sign-in screen:

- Marketing: Alex Morgan — full workflow access
- Admissions Advisor: Jordan Lee — read-only access denied

Both accounts use fictional `example.edu` addresses.

## Tests

```bash
npm test
```

The suite covers Google headline and description limits, prohibited claims, missing consent, invalid asset approval, launch gates, role access, valid launch and audit logs.

## Environment variables

Copy the optional values from `.env.example`:

- `PORT`: API port, defaults to `4000`
- `EDMO_DATA_FILE`: custom persistent JSON path
- `WEB_ORIGIN`: comma-separated list of frontend origins allowed to call the API
- `VITE_API_BASE_URL`: deployed API base URL for the frontend; leave blank for local Vite proxy
- `LLM_API_KEY` / `LLM_API_URL`: optional provider configuration

When no LLM key is available, the template generator works fully offline. Never commit a real key.

## Key decisions

- Express middleware checks roles independently of frontend routes.
- Compliance is implemented in a reusable server validation service.
- The JSON store is intentionally zero-configuration for review environments and persists across server restarts.
- Text generation uses a single interface for template and optional provider implementations.
- The advertising launch is explicitly simulated and does not call external ad platforms.

## AI coding tool disclosure

This project was implemented with assistance from an AI coding tool for scaffolding, code generation, tests and documentation. All application behavior should be verified and explained by the submitter.

## Production build

```bash
npm run build
```

### Deploy frontend on Vercel and API on Render

1. Push the project to a GitHub repository.
2. On Render, create a **Web Service** from that repository. Keep the repository root as the root directory, choose Node, and set:
   - Build command: `npm install && npm run build -w apps/api`
   - Start command: `npm run start -w apps/api`
   - Health check path: `/api/health`
3. Add a Render persistent disk mounted at `/var/data`, then set `EDMO_DATA_FILE=/var/data/edmo.json`. Set `PORT=4000`.
4. On Vercel, import the same repository with the project root left at the repository root. Set the build command to `npm run build -w apps/web` and output directory to `apps/web/dist`.
5. Add Vercel environment variable `VITE_API_BASE_URL` with the Render service origin, for example `https://edmo-campaign-api.onrender.com` (no trailing slash), and redeploy the frontend.
6. Copy the deployed Vercel origin, for example `https://edmo-campaign-planner.vercel.app`, into Render's `WEB_ORIGIN` environment variable, then redeploy the API.
7. Open the Vercel URL, sign in as Marketing, create a test campaign, and verify that data remains after a Render restart. The demo advisor role should remain blocked.

The API's demo login uses in-memory sessions, so logging in again may be necessary after an API restart. JSON persistence requires a host volume; without the Render disk, data can be lost when the service restarts or redeploys. This demo authentication is not suitable for real student or institutional data.

## Known limitations

- Demo authentication is intentionally lightweight and in-memory; production should use a real identity provider and server sessions.
- Data is stored in one JSON file, suitable for a prototype but not concurrent multi-instance production workloads.
- The LLM adapter falls back to templates until a real provider SDK/API call is configured.

## What to build next

- Real identity provider and database (PostgreSQL or MongoDB)
- Live advertising-platform integrations and OAuth
- Real LLM structured generation with provider retries
- Editable landing-page and form builders
- Automated Playwright end-to-end tests
- Experiment tracking and channel performance reporting
