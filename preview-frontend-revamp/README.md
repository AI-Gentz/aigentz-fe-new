# AIGENTZ frontend

React app for AIGENTZ: an AI chat assistant for Meta ad accounts, plus analytics dashboards and AI recommendations you can simulate, approve, and revert.

## Stack

React 19 · Vite 7 · React Router 7 · TanStack Query 5 · Tailwind 4 (plus per-page CSS) · Vitest + Testing Library.

## Run it locally

You need Node 22+ and the backend, [`marketing-be`](../marketing-be), running on port 8000.

```powershell
# 1. Backend (separate terminal)
cd ..\marketing-be
.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload

# 2. Frontend
npm ci
npm run dev        # http://localhost:5173
```

In development, Vite proxies every `/api/*` request to `http://localhost:8000`, so no environment variables are needed.

## Environment variables

| Variable | When | Value |
|---|---|---|
| `VITE_API_BASE_URL` | **Required for production builds** | Backend origin, e.g. `https://api.example.com` (no trailing `/api`). `npm run build` fails without it. |

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` (needs `VITE_API_BASE_URL`) |
| `npm run preview` | Serve the production build locally |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run format` / `format:check` | Prettier |

CI (`.github/workflows/revamp-ci.yml` at the repo root) runs lint, format check, tests, and a build whenever this folder changes.

## Pages

| Route | Page |
|---|---|
| `/`, `/chat/:conversationId` | Full-screen chat with conversation history and suggested actions (start page) |
| `/dashboard` | Overview: KPIs, spend trend, platforms, audience, priority actions, brief, campaigns |
| `/dashboard/recommendations` | Pending AI recommendations (simulate/approve) and approved ones (revert) |
| `/dashboard/explorer` | Performance explorer: campaigns, ad sets, ads |
| `/dashboard/executive-brief` | Reports: weekly synthesis, executive brief, board-ready summary export |
| `/login`, `/onboarding` | Sign-in and first-run preferences |

## Code map

```
src/
  App.jsx                  routes (pages are lazy-loaded), error boundary
  components/
    AigentzLandingPage.jsx chat page (streams answers from /api/agent/chat)
    Dashboard.jsx          dashboard shell: title bar + floating sidebar
    HomeDashboard.jsx      overview page
    RecommendationsPage.jsx, ExplorerPage.jsx, ReportsPage.jsx
    recommendationsData.js normalizes recommendation API payloads
  hooks/
    useDashboardData.js    React Query hooks for dashboard data
    use*Recommendation.js  one hook per recommendation source
    useExplanationPreferences.js  Simple/Detailed answer style
  services/api.js          axios clients, auth interceptor (single shared token refresh)
  context/AuthContext.jsx  session, login/logout (clears cached data on both)
  utils/format.js          Intl-based number and date formatting
```

## Auth

Login sets an HttpOnly cookie and returns an access token, kept in `sessionStorage` as a fallback for browsers that block third-party cookies. On a 401, every waiting request shares one `/api/auth/refresh` call; if that fails the app redirects to `/login` once.
