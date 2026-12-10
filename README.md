# CloudOps Tracker

CloudOps Tracker is a MERN stack incident management assessment project for Frigga Labs. Work is being delivered in four sequential phases. Phase 1 backend foundation and secure JWT authentication implementation and smoke testing are complete. Phase 2 has not started.

## Current backend foundation

The Express app is constructed separately from the HTTP server. Startup validates environment configuration, connects to MongoDB, and only then starts listening. The API provides `GET /api/v1/health` and JWT authentication at `/api/v1/auth`, Helmet security headers, explicit frontend-origin CORS validation, a 100 KB JSON body limit, reusable authentication rate limiting, centralized JSON errors, JSON 404 responses, and SIGINT/SIGTERM shutdown handling. See [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md) for endpoint contracts and [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for verification status.

## Run locally

From `server/`, install dependencies with `npm install`, copy `.env.example` to `.env`, provide a MongoDB URI and a random JWT secret of at least 32 characters, then run `npm run dev`. Do not commit `.env` or put credentials in documentation. The default frontend origin is `http://localhost:5173` and the default server port is `5000`.

The health endpoint returns HTTP 200 only when MongoDB is connected. It returns HTTP 503 with the standard JSON error shape when the database is disconnected.

## Roadmap

1. Backend foundation and authentication. **Phase 1 core implementation and smoke testing complete.** Remaining verification limits are recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md).
2. Incident CRUD, ownership, lifecycle, search, filters, statistics, and automated tests. **Pending.**
3. React, Vite, and Tailwind responsive frontend. **Pending.**
4. Deployment, final documentation, and demonstration. **Pending.**

See [docs/PROJECT_PLAN.md](docs/PROJECT_PLAN.md), [docs/REQUIREMENTS_TRACEABILITY.md](docs/REQUIREMENTS_TRACEABILITY.md), and [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for scope and status.
