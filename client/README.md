# CloudOps Tracker client

The React/Vite frontend provides sign-in and registration, a protected operations dashboard, and the incident console and lifecycle workflows. It uses the backend API contract and keeps account data scoped through authenticated API requests.

## Local development

```powershell
npm.cmd install
Copy-Item .env.example .env.local
# Set VITE_API_BASE_URL in .env.local to the backend API, normally:
# http://localhost:5000/api/v1
npm.cmd run dev
```

The frontend is available at `http://localhost:5173`. Start the backend separately. `.env.local` is ignored by Git. `VITE_` variables are embedded in browser code, so use them only for public configuration such as the API base URL; do not put credentials or secrets there.

## Application workflows

- `/login` and `/register`: validated email/password authentication using `/auth/login`, `/auth/register`, and `/auth/me`.
- `/dashboard`: owner-scoped metrics, charts, and recent incidents.
- `/incidents`: search, filters, sorting, pagination, and create/edit/delete workflows.
- `/incidents/:id`: incident details, lifecycle transitions, resolution notes, and read-only status history.

Sessions are kept in tab-scoped `sessionStorage`. The client verifies identity with `/auth/me` before restoring protected access. A failed temporary verification shows retry/sign-out options and does not grant access from cached user data. If browser storage is denied, login remains active in memory and the application explains that refresh may end the session. Passwords are not persisted. See `src/features/auth/README.md` and `../docs/AUTHENTICATION.md`.

## Architecture and accessibility

`src/app` owns providers and routing; `src/features` contains authentication, dashboard, and incident behavior; `src/pages` composes route screens; `src/components/ui` and `src/components/layout` provide shared controls and navigation; `src/services` owns the Axios API client; `src/styles` contains design tokens and responsive styles; and `src/tests` contains frontend regression tests. Route-level screens and dashboard chart modules load lazily.

The UI includes light/dark/system themes, mobile navigation, semantic landmarks and form labels, visible keyboard focus, focus-managed dialogs, announced loading and notifications, text summaries for charts, and reduced-motion support. Browser verification is recorded separately from automated tests in `../docs/TEST_REPORT.md`.

## Quality checks

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

The latest recorded frontend automated suite passed 86 tests across 13 files; an earlier Task 3.10 run passed 84 before the two focused Activity 06 regression tests were added. The production build had no large-chunk warning. The measured initial JavaScript entry decreased from 1,116.59 kB (339.36 kB gzip) to 494.55 kB (163.79 kB gzip); the deferred dashboard chart chunk is 443.07 kB (124.82 kB gzip). Total emitted JavaScript is 1,119,673 bytes, slightly above the unsplit baseline because code splitting adds chunk overhead. Measurement methods and limitations are in `../docs/TEST_REPORT.md`.
