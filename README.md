# CloudOps Tracker

CloudOps Tracker is a MERN stack incident-management assessment project for Frigga Labs. It gives authenticated operations users an owner-scoped dashboard and an incident console for triage, search, lifecycle updates, history, and resolution notes.

## Project status

- **Phase 1, backend foundation and authentication:** complete, with limits documented in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).
- **Phase 2, incident management and database verification:** Tasks 2.1–2.9 complete. Backend source is frozen at `58511c8`.
- **Phase 3, React frontend:** implementation and verification complete. Frontend checks pass; the operator separately confirmed final browser, lifecycle, and responsive verification. Git commit and push remain pending.
- **Phase 4, deployment and final submission:** pending. No deployment, submission, demo link, or screenshot is claimed.

## Features

- Email/password registration and login with client-side validation and the backend JWT API.
- Tab-scoped session restoration verified through `/api/v1/auth/me`; protected routes do not trust cached user details. If browser storage is unavailable, the session remains in memory with a notice that a refresh may end it.
- Owner-scoped analytics for incident totals, lifecycle/status, priority, category, resolution rates, durations, and recent incidents.
- Incident search, category/priority/status filters, sortable columns, and pagination.
- Create, edit, and delete workflows; incident details, timestamps, status history, and supported Open → In Progress → Resolved transitions with resolution notes.
- Light/dark/system themes and responsive desktop/mobile navigation.
- Accessible labels, keyboard focus and dialog handling, loading/error announcements, chart text summaries, skip-to-content, and reduced-motion support.

## Architecture

The client is a React 19/Vite application using React Router, React Hook Form/Zod, Axios, Tailwind CSS, Lucide icons, and Recharts. Route screens and dashboard charts load lazily. The backend is Express/Mongoose with MongoDB, JWT authentication, strict validation, owner-scoped incident operations, and dashboard aggregation. Frontend API contracts are documented in [docs/INCIDENT_API.md](docs/INCIDENT_API.md) and [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## Run locally

Install dependencies in `server/` and `client/` with `npm install` (Windows PowerShell users can use `npm.cmd install`). Copy the safe `server/.env.example` to `server/.env` and configure a MongoDB URI and a random JWT secret of at least 32 characters. Do not commit actual environment files or put secrets in source or documentation. Start the backend from `server/` with `npm run dev`.

Copy `client/.env.example` to the ignored `client/.env.local`. Set the public `VITE_API_BASE_URL` to the backend API, typically `http://localhost:5000/api/v1`. Vite embeds `VITE_` values into browser code; never put secrets there. Start the frontend from `client/` with `npm run dev` or `npm.cmd run dev`.

The backend defaults to port 5000 and allows the configured frontend origin, normally `http://localhost:5173`. Health checks return 200 while MongoDB is connected and 503 when it is disconnected.

## Verification

From `server/`, `npm test`, `npm run test:coverage`, and `npm run test:query-plans` run backend suites using isolated MongoDB Memory Server fixtures; those tests do not use Atlas credentials. Previously reported backend result: 71/71 tests across seven suites.

From `client/`, run `npm run lint`, `npm test`, and `npm run build` (or the `npm.cmd` variants on Windows). The final frontend suite passed 84/84 tests across 13 files. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for automated checks, operator-confirmed browser checks, measured bundle sizes, and limitations.

## Assessment and delivery records

[docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md) maps the supplied assessment requirements to implemented evidence and pending delivery work. Genuine Code0 activities and their limits are recorded in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) and [docs/CODE0_EXPERIENCE.md](docs/CODE0_EXPERIENCE.md). Evaluator acceptance is unconfirmed. Git commit/push, deployment, screenshots, demonstration, and submission remain pending Phase 4.
