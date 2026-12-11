# CloudOps Tracker

CloudOps Tracker is a MERN stack incident management assessment project for Frigga Labs. Phase 1 backend foundation and secure JWT authentication implementation and smoke testing are complete. Phase 2 Tasks 2.1-2.8 and the documentation/database-verification portion of Task 2.9 are complete. The final Git commit and push remain pending operator verification.

## Current backend foundation

The Express app is constructed separately from the HTTP server. Startup validates environment configuration, connects to MongoDB, and only then starts listening. The API provides `GET /api/v1/health` and JWT authentication at `/api/v1/auth`, Helmet security headers, explicit frontend-origin CORS validation, a 100 KB JSON body limit, reusable authentication rate limiting, centralized JSON errors, JSON 404 responses, and SIGINT/SIGTERM shutdown handling. See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) for endpoint contracts and [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for verification status.

## Run locally

From `server/`, install dependencies with `npm install`, copy `.env.example` to `.env`, provide a MongoDB URI and a random JWT secret of at least 32 characters, then run `npm run dev`. Do not commit `.env` or put credentials in documentation. The default frontend origin is `http://localhost:5173` and the default server port is `5000`.

The health endpoint returns HTTP 200 only when MongoDB is connected. It returns HTTP 503 with the standard JSON error shape when the database is disconnected.

## Roadmap

1. Backend foundation and authentication. **Phase 1 core implementation and smoke testing complete.** Remaining verification limits are recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).
2. Incident management. **Tasks 2.1-2.8 complete; Task 2.9 documentation and database verification complete. Final Git commit/push await operator verification.** See [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md), [docs/INCIDENT_API.md](docs/INCIDENT_API.md), [docs/DEMO_DATA.md](docs/DEMO_DATA.md), [docs/QUERY_PLAN_REPORT.md](docs/QUERY_PLAN_REPORT.md), and [docs/TEST_REPORT.md](docs/TEST_REPORT.md).
3. React, Vite, and Tailwind responsive frontend. **Pending.**
4. Deployment, final documentation, and demonstration. **Pending.**

See [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md), [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md), and [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for scope and status.

## Code0-assisted development

Four genuine Code0 activities are recorded. Activity 03 (Task 2.8) is a read-only incident security review; Activity 04 has eight completed review checkpoints (04-A, 04-B, 04-C, 04-D1 through 04-D3, 04-E, and 04-F). Code0 review, its blocked terminal attempt, human-operated verification, and standalone Codex implementation are separately attributed in [docs/CODE0_EXPERIENCE.md](docs/CODE0_EXPERIENCE.md). Evaluator acceptance of the workflow is unconfirmed.

## Automated backend tests

From `server/`, run `npm test`, `npm run test:coverage`, or `npm run test:query-plans`. Tests use MongoDB Memory Server and Supertest; they do not use Atlas credentials. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) and [docs/QUERY_PLAN_REPORT.md](docs/QUERY_PLAN_REPORT.md) for measured results and limitations.
