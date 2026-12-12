# CloudOps Tracker

**CloudOps Tracker** is a full-stack incident management application built for the Frigga Cloud Software Developer Intern MERN assessment. It gives operations users a clear way to review service health, triage incidents, track ownership and lifecycle history, and record resolutions.

## Live application

- **Frontend:** [cloudops-tracker-virid.vercel.app](https://cloudops-tracker-virid.vercel.app)
- **Backend health:** [cloudops-tracker.onrender.com/api/v1/health](https://cloudops-tracker.onrender.com/api/v1/health)

The health endpoint reports service and MongoDB connection status. Production login and incident workflows were verified by the operator; those checks are distinct from automated test results below. The application requires an account to access protected pages. No demo password is published in this repository.

## The problem and user workflows

Operational work becomes difficult when incident records, ownership, response progress, and service-level metrics are spread across separate tools or informal notes. CloudOps Tracker combines these needs in an authenticated workspace with per-user data isolation.

An operations user can:

1. Register or sign in, then restore a tab-scoped session after the application verifies identity with the API.
2. Review an owner-scoped dashboard with incident counts, status, priority and category summaries, resolution metrics, and recent incidents.
3. Search incidents and combine category, priority, and status filters; sort and page through results.
4. Create, inspect, edit, and delete incidents.
5. Move an incident from **Open** to **In Progress** to **Resolved**, review its status history, and enter resolution notes.

## Features

- Validated registration and login with protected routes and session restoration.
- Dashboard analytics and recent-incident summaries scoped to the signed-in user.
- Incident reference IDs, metadata editing, owner-scoped CRUD, filters, sorting, and pagination.
- Bounded status history, lifecycle timestamps, and resolution notes.
- Light, dark, and system themes; responsive mobile navigation and incident layouts.
- Semantic landmarks and form labels, keyboard focus handling, accessible dialogs and announcements, text chart summaries, and reduced-motion support. These are implemented accessibility improvements, not a claim of WCAG certification.
- Route-level lazy loading, deferred dashboard charts, and a Vercel SPA rewrite for direct-route refreshes.

## Technology stack

Versions below are the package manifest's declared version ranges unless marked as exact; they are not a claim about every deployed runtime's resolved version.

| Layer | Technologies |
| --- | --- |
| Frontend | React `^19.3.1`, React DOM `^19.3.1`, Vite `^8.4.0`, React Router DOM `^7.18.7`, Tailwind CSS `^4.3.5` |
| Client data and forms | Axios `^1.22.0`, React Hook Form `^7.93.0`, Zod `^4.6.7`, Recharts `^3.11.3`, Lucide React `^1.90.0` |
| Backend | Node.js (ES modules), Express `^5.3.0`, Mongoose `^9.13.4`, MongoDB Atlas, Zod `^4.6.7` |
| Security and middleware | `jsonwebtoken` `^9.0.3`, `bcryptjs` `^3.0.3`, Helmet `^9.0.0`, `cors` `^2.8.6`, `express-rate-limit` `^8.7.6` |
| Verification | Jest `30.4.2`, MongoDB Memory Server `^12.0.0`, Supertest `^7.3.2`, Vitest `^5.1.2`, Testing Library React `^16.3.3`, Oxlint `^1.94.0` |
| Hosting | Vercel frontend, Render API, MongoDB Atlas database |

The backend manifest does not pin a Node.js runtime version with an `engines` field. Use a Node/npm version compatible with the installed package requirements.

## Architecture

```mermaid
flowchart LR
    User[Operations user] -->|HTTPS| Vercel[React SPA on Vercel]
    Vercel -->|Bearer token, JSON REST API| API[Express API on Render]
    API --> Auth[Authentication and validation middleware]
    Auth --> Services[Controllers and domain services]
    Services -->|Mongoose queries and aggregation| Atlas[(MongoDB Atlas)]
    Vercel -.->|VITE_API_BASE_URL| API
```

The client is a Vite single-page application. It calls the existing versioned API at `/api/v1`; the backend separates routes, controllers, services, models, validators, and middleware. The API enforces ownership from the authenticated user rather than trusting client-supplied owner IDs. The frontend's `client/vercel.json` rewrites direct navigation to the SPA entry point.

## Repository layout

```text
client/
  src/app/                 Providers and route composition
  src/components/          Shared UI controls and layouts
  src/features/            Authentication, dashboard, incident workflows
  src/pages/                Route-level screens
  src/services/             Axios API client
  src/styles/               Design tokens and responsive styles
  src/tests/                Frontend unit and component tests
  vercel.json               SPA direct-route rewrite
server/
  src/config/               Environment validation and MongoDB connection
  src/controllers/          HTTP request handlers
  src/middleware/           Authentication, validation, errors, rate limits
  src/models/               Mongoose User and Incident schemas
  src/routes/               Versioned API route definitions
  src/services/             Authentication, incident, and dashboard logic
  src/validators/           Strict request schemas
  scripts/                  Demo seed, query-plan, and index utilities
docs/                       API, testing, requirements, Code0, and operations records
```

## Data model and indexes

### User

`User` stores a trimmed name, normalized unique email, and `passwordHash`; the hash is excluded from normal Mongoose selection. Mongoose timestamps provide `createdAt` and `updatedAt`. Passwords are hashed with bcryptjs at cost 12.

### Incident

`Incident` stores an immutable `referenceId` and `createdBy` owner, title, description, category, priority, status, resolution notes, lifecycle timestamps, and embedded `statusHistory`. Status history has no independent subdocument IDs and is bounded to three entries: initial creation, start, and resolution. Mongoose timestamps are enabled; the version key is disabled.

The declared incident indexes are:

| Index | Purpose |
| --- | --- |
| Unique `referenceId` | Stable incident lookup and persisted duplicate guard |
| `{ createdBy: 1, createdAt: -1, _id: -1 }` | Owner-scoped date ordering and deterministic pagination |
| `{ createdBy: 1, status: 1, createdAt: -1, _id: -1 }` | Owner/status filtering with date ordering |

MongoDB also maintains its default `_id` index. Independent Atlas verification confirmed the two owner-scoped list shapes used their compound indexes without collection scans or blocking sorts in the observed dataset. This small observed dataset does not establish performance at production scale. Literal substring search and computed priority sorting can still require additional work; see [docs/QUERY_PLAN_REPORT.md](docs/QUERY_PLAN_REPORT.md).

## API reference

All endpoints are under `https://cloudops-tracker.onrender.com/api/v1` in production, or the local API base during development. Successful responses use a JSON success envelope; errors use a sanitized error envelope.

| Method | Endpoint | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health and database connectivity check; 503 when the database is disconnected |
| `POST` | `/auth/register` | Public, rate limited | Create an account and return an access token |
| `POST` | `/auth/login` | Public, rate limited | Authenticate and return an access token |
| `GET` | `/auth/me` | Bearer token | Verify token and return the current user |
| `GET` | `/dashboard/stats` | Bearer token | Return owner-scoped dashboard analytics |
| `POST` | `/incidents` | Bearer token | Create an incident |
| `GET` | `/incidents` | Bearer token | Search, filter, sort, and paginate incidents |
| `GET` | `/incidents/:id` | Bearer token | Retrieve one owned incident |
| `PATCH` | `/incidents/:id` | Bearer token | Update allowed metadata fields |
| `PATCH` | `/incidents/:id/status` | Bearer token | Perform a permitted lifecycle transition |
| `DELETE` | `/incidents/:id` | Bearer token | Delete an owned incident |

Incident list query parameters include `search`, `status`, `priority`, `category`, `page`, `limit`, `sortBy`, and `sortOrder`. Page size is bounded (maximum 100). The allowed lifecycle is `Open → In Progress → Resolved`; resolution requires nonempty notes. Detailed request and response contracts are in [docs/INCIDENT_API.md](docs/INCIDENT_API.md) and [docs/AUTHENTICATION.md](docs/AUTHENTICATION.md).

## Authentication, authorization, and safeguards

- The backend signs HS256 access tokens with a 24-hour expiry and user ID subject. It validates token claims and reloads the user for protected requests.
- The browser stores the session in tab-scoped `sessionStorage`, then verifies identity through `/auth/me` before granting protected access. Cached user data alone does not authorize a route. Storage denial keeps the session in memory and displays a refresh warning.
- `sessionStorage` is readable by JavaScript and is not an HttpOnly cookie; an XSS flaw could expose a token. The app does not persist tokens in `localStorage`.
- Incident reads and writes always include the authenticated owner. Cross-owner or missing incident IDs return the same not-found response. Client-supplied owner, reference, status, or lifecycle fields cannot override server-controlled values.
- Zod schemas validate and reject unknown fields, malformed ObjectIds, invalid enums, nested/operator-shaped query input, and invalid lifecycle requests. Passwords are limited to 8–72 UTF-8 bytes; incident title and description lengths are bounded.
- Passwords use bcryptjs hashing. Helmet sets security headers, JSON request bodies are limited to 100 KB, and registration/login are limited to 10 requests per 15 minutes per server process.
- CORS allows the exact origin derived from `CLIENT_URL`. CORS is a browser policy, not authentication. The authentication rate limiter uses in-process memory; multi-instance deployments need a shared store for shared counters.
- List and analytics operations scope data to the authenticated account. Status changes use an owner- and expected-status-conditional database update to prevent stale transitions from appending duplicate history.

## Local installation and setup

Requirements: Node.js/npm and a reachable MongoDB instance (local MongoDB or a MongoDB Atlas database). No credentials are included in this README.

1. From the repository root, copy the safe example environment files:

   ```powershell
   Copy-Item server/.env.example server/.env
   Copy-Item client/.env.example client/.env.local
   ```

2. Configure `server/.env` for your local database and generate a private random JWT secret of at least 32 characters. Keep the actual `.env` file untracked. Set these values:

   | Variable | Example or purpose |
   | --- | --- |
   | `NODE_ENV` | `development` |
   | `PORT` | `5000` |
   | `MONGODB_URI` | Local MongoDB URI, such as `mongodb://127.0.0.1:27017/cloudops_tracker` |
   | `CLIENT_URL` | `http://localhost:5173` |
   | `JWT_SECRET` | Generate a private random value with at least 32 characters; do not copy a real secret into source control |
   | `ALLOW_DEMO_SEED` | `false` by default; enable only for an intentional local seed run |

3. Start the backend in a PowerShell terminal:

   ```powershell
   Set-Location server
   npm.cmd install
   npm.cmd run dev
   ```

4. In a second terminal, keep `client/.env.local` set to `VITE_API_BASE_URL=http://localhost:5000/api/v1`, then start the frontend:

   ```powershell
   Set-Location client
   npm.cmd install
   npm.cmd run dev
   ```

5. Open `http://localhost:5173`. The frontend requires a public API base URL; `VITE_` values are embedded into browser assets and must never contain secrets. Check the backend at `http://localhost:5000/api/v1/health`.

If using Atlas for local development, place the connection string only in the ignored server environment file. Do not enable demo seeding against production. The project does not run migrations or seed data automatically at startup.

## Demo data

The opt-in `npm run seed` command creates/reuses a dedicated demo account and upserts 36 deterministic incidents; it refuses production mode and requires `ALLOW_DEMO_SEED=true` and dedicated demo credentials. The expected distribution is 12 Open, 10 In Progress, and 14 Resolved incidents. The operator reports that production demo data was restored to 36 incidents after verification; no production seed command is documented as part of this README task.

Follow the safety checks and PowerShell instructions in [docs/DEMO_DATA.md](docs/DEMO_DATA.md). Never use a personal account or publish demo credentials. The live application does not expose a demo password in this repository.

## Testing and verified results

The backend uses Jest unit tests and integration tests backed by isolated MongoDB Memory Server fixtures; the Atlas/query-plan evidence is documented separately. The frontend uses Vitest and Testing Library for API contracts, validation, session behavior, and component workflows. Oxlint checks the client, and Vite creates the production bundle. Operator-performed live checks are reported separately and are not counted as automated tests.

Run the automated checks from each package directory:

```powershell
# Run from the repository root
Push-Location server
npm.cmd test
Pop-Location

# Frontend
Push-Location client
npm.cmd run lint
npm.cmd test
npm.cmd run build
Pop-Location
```

The recorded results come from separate verification runs, not one combined test session: **157 passing automated test cases total** (71 backend and 86 frontend).

| Scope | Recorded result |
| --- | --- |
| Backend automated tests | **71 passed** across seven suites |
| Backend scoped coverage | **96.16% statements, 85.15% branches, 98.63% functions, 96.46% lines**. Coverage is limited to the configured backend core scope, not the whole repository. |
| Frontend automated tests | **86 passed** across 13 files |
| Frontend lint and production build | Passed; no large-chunk warning in the recorded build |
| Production dependency audits | Server and client production dependency audits each reported **0 vulnerabilities** |
| Operator verification | Production login, incident create/edit, lifecycle transitions, persistence, route refresh, and deletion reported successful; temporary test data was deleted and the 36-incident demo count restored |

The last documented full dependency audit also reported **18 moderate development-only advisories** in the Jest dependency chain; no forced dependency upgrade was applied. Production-only audit results do not cover development dependencies. See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for the scope and limits of automated, operator, and Atlas verification.

## Production deployment and performance

The deployed architecture uses a Vercel-hosted Vite SPA, a Render-hosted Express API, and MongoDB Atlas. Configure the frontend's public `VITE_API_BASE_URL` with the production API root (`https://cloudops-tracker.onrender.com/api/v1`) and configure the backend `CLIENT_URL` with the frontend origin (`https://cloudops-tracker-virid.vercel.app`). Do not include credentials in frontend variables. The API CORS source checks the exact configured origin. `client/vercel.json` rewrites application routes to `/index.html`, allowing direct-route refreshes; the operator reports that this fix was deployed and retested successfully.

Render's free tier may sleep when idle, so a first request can take longer while the service starts. Registration, login, and `/auth/me` have a bounded 75-second client timeout; other API requests retain the shared 12-second timeout. The client does not automatically retry requests, including mutations. The longer authentication timeout does not guarantee service availability or eliminate every cold-start failure.

The measured frontend optimization reduced the initial JavaScript entry from **1,116.59 kB (339.36 kB gzip)** to **494.55 kB (163.79 kB gzip)**, about **55.7%**. Dashboard chart code is deferred to a **443.07 kB (124.82 kB gzip)** chunk. The split entry is smaller, but total emitted JavaScript is about **1.12 MB** and slightly exceeds the unsplit baseline because chunking adds overhead. These are build artifact sizes, not real-user network or runtime performance measurements.

## Code0-assisted development

Code0 was used for independent source review and development guidance. Standalone Codex performed implementation and automated verification; operators performed the documented browser, live API, and Atlas checks. Code0 did not directly implement changes. The original production audit verdict remains **FAIL**; its separate corrective follow-up audit returned **PASS WITH LIMITATIONS**. The two outcomes are distinct.

| Consolidated activity | How Code0 helped | Independent verification and outcome |
| --- | --- | --- |
| **1. Backend architecture and authentication security** | Reviewed registration, login, protected-user flows, and backend foundations; suggested rate-limit import, safer diagnostics, and bounded shutdown improvements. | Standalone Codex implemented the changes. Isolated checks and operator-reported authentication, health, and rate-limit smoke tests passed. Complete shutdown under active load remains unverified. |
| **2. Incident domain design and secure CRUD/lifecycle review** | Reviewed domain/database design recommendations and separately audited owner-scoped CRUD, lifecycle, and dashboard security. Activity 03 returned **PASS WITH LIMITATIONS**, with zero confirmed severity-level defects. | Standalone Codex implemented models, strict validation, owner-scoped CRUD, bounded history, and conditional lifecycle updates. Automated tests and separately reported live CRUD/lifecycle checks passed; smoke evidence is not proof of exhaustive concurrency safety. |
| **3. Automated testing and database query verification** | Reviewed repository/test strategy across Activity 04 checkpoints, including isolation, authorization, integrity, seeding, coverage, and query plans. Code0's terminal execution attempt was blocked; it did not run Jest or query plans. | Standalone Codex ran the backend suite and isolated plans; the operator separately reported live Atlas index/query verification. Results and limitations are recorded in the test and query-plan reports. |
| **4. Frontend architecture and API integration review** | Activity 05 used `search_code` and `get_graph`, with local inspection. It raised session-restoration and browser-storage concerns and reported no Critical or High defects. | Standalone Codex verified route guards, added the storage-persistence notice and regression tests; frontend tests, lint, and build passed. The operator separately confirmed browser, lifecycle, and responsive behavior. |
| **5. Production deployment readiness and corrective re-audit** | The original Activity 06 production audit returned **FAIL**. A separate follow-up used local PowerShell source reads, `git status`, `git diff`, and `rg`; it reviewed five modified files and documentation attribution. Follow-up verdict: **PASS WITH LIMITATIONS**, with zero confirmed Critical, High, Medium, or Low defects in scope. It rejected duplicate API-prefix composition, verified the auth-only 75-second timeout, shared 12-second timeout, no automatic retries, SPA rewrite, and exact-origin CORS source. | Standalone Codex separately added the timeout regression coverage and ran frontend checks/audits. The operator separately confirmed production login recovery, incident workflows, route-refresh retest, and restored demo data. Code0 did not run tests, builds, dependency audits, or live production checks. |

Detailed activity records, limitations, and attribution are preserved in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) and [docs/CODE0_EXPERIENCE.md](docs/CODE0_EXPERIENCE.md). Code0's verdicts do not certify the application or guarantee assessment acceptance.

## Screenshots and demonstration

The screenshots below are existing repository assets. Dashboard and incident examples show the dedicated demo account (`cloudops-demo@example.com`, an `example.com` address) and seeded sample incidents; they do not show a password, access token, personal account, or customer record. The assets were inspected for readability and exact duplicates; no exact duplicate images were found.

### Desktop application

**Login**

![CloudOps Tracker login screen](docs/screenshots/01-login.png)

**Dashboard — dark theme**

![Desktop dashboard in dark theme](docs/screenshots/02-dashboard-dark.png)

**Dashboard — light theme**

![Desktop dashboard in light theme](docs/screenshots/03-dashboard-light.png)

**Incident console and status filters**

![Incident list with status filter options](docs/screenshots/04-incidents.png)

**Incident details and lifecycle history**

![Incident detail screen with lifecycle and timestamps](docs/screenshots/05-incident-details.png)

**Create incident dialog**

![Create incident dialog](docs/screenshots/06-create-incident.png)

**Priority filtering**

![Incident list with priority filter options](docs/screenshots/09-priority-filter.png)

### Mobile view

![Mobile dashboard with responsive navigation and analytics](docs/screenshots/07-mobile-dashboard.png)

### Production deployment evidence

The application is deployed at [cloudops-tracker-virid.vercel.app](https://cloudops-tracker-virid.vercel.app). The backend's [Render health endpoint](https://cloudops-tracker.onrender.com/api/v1/health) is also linked here; its screenshot shows the healthy response and connected database reported during operator verification.

![Render backend health response](docs/screenshots/08-backend-health.png)

Authenticated demo access requires valid credentials supplied separately. **Demonstration video:** [Watch the CloudOps Tracker walkthrough](https://drive.google.com/file/d/1BJHPQG607aQYMkM241ko9ihFqFY2Pnw8/view?usp=drivesdk).

## Code0 evidence screenshots

These are the original Code0 screenshots present in `docs/screenshots/code0/code0/`. The README's five assessment-facing activities group the six detailed internal activity records; the complete written records remain in [docs/CODE0_USAGE.md](docs/CODE0_USAGE.md) and [docs/CODE0_EXPERIENCE.md](docs/CODE0_EXPERIENCE.md).

| Assessment-facing activity | Original Code0 evidence |
| --- | --- |
| **1. Backend architecture and authentication security** | [Activity 01 — backend security review](docs/screenshots/code0/code0/01-backend-security-review.webp) |
| **2. Incident domain design and secure CRUD/lifecycle review** | [Activity 02 — incident domain design](docs/screenshots/code0/code0/02-incident-domain-design.webp); [Activity 03 — incident security audit](docs/screenshots/code0/code0/03-incident-security-audit.webp) |
| **3. Automated testing and database query verification** | [04-C — test isolation](docs/screenshots/code0/code0/04-C-test-isolation.webp); [04-D1 — authentication/API security](docs/screenshots/code0/code0/04-D1-auth-api-security.webp); [04-D3 — seed security](docs/screenshots/code0/code0/04-D3-seed-security.webp); [04-E — query-plan audit](docs/screenshots/code0/code0/04-E-query-plan-audit.webp); [04-F — documentation review](docs/screenshots/code0/code0/04-F-documentation-review.webp); [repository risk summary](docs/screenshots/code0/code0/04-repository-risk-summary.webp); [supplemental repository review](docs/screenshots/code0/code0/04-repository-supplemental-review.webp) |
| **4. Frontend architecture and API integration review** | [Activity 05 — frontend review](docs/screenshots/code0/code0/05-frontend-review.webp) |
| **5. Production deployment readiness and corrective re-audit** | [Activity 06 — production follow-up audit](docs/screenshots/code0/code0/06-production-follow-up-audit.webp) |

The original Activity 06 **FAIL** verdict is preserved in the written record. Its separate corrective follow-up returned **PASS WITH LIMITATIONS**. The final Code0 assessment compliance audit also returned **PASS WITH LIMITATIONS**, with no confirmed mandatory technical blocker; this does not guarantee evaluator acceptance. The screenshots document source-review activity; Code0 did not execute tests, builds, dependency audits, or live production checks. Those results remain attributed separately to standalone Codex and the operator in the detailed records.

## Limitations and trade-offs

- Free-tier hosting can introduce cold starts. The longer authentication timeout is bounded and scoped; ordinary requests still time out after 12 seconds.
- Tokens in `sessionStorage` are tab-scoped but remain accessible to browser JavaScript. This trades a simpler client session for exposure if an XSS flaw is introduced; it is not equivalent to an HttpOnly cookie design.
- Authentication rate limits are in-process and do not share counters across multiple Render instances without a shared store.
- Backend coverage figures apply to a scoped core, not the full application. Automated test totals reflect separate runs.
- Query-plan verification covered representative shapes and a small observed dataset. Substring search, priority sorting, dashboard aggregation at scale, production throughput, and exhaustive concurrency remain unverified.
- A production dependency audit reporting zero vulnerabilities does not imply zero development dependency advisories or prove overall application security.
- No WCAG certification, production-scale performance guarantee, perfect security, or assessment evaluator acceptance is claimed.

## Project and delivery status

Production deployment, operator-confirmed workflow verification, nine application screenshots, twelve original Code0 screenshots, and demonstration video recording/upload are complete. Final GitHub delivery is performed by committing this documentation and evidence package to `main` and pushing it to `origin`; assessment submission remains pending.

## Assessment coverage and supporting documentation

| Assessment area | Evidence |
| --- | --- |
| MERN stack and practical workflows | Architecture, model, API, and workflow sections above |
| Functional frontend/backend and database integration | Live deployment links, API reference, `docs/INCIDENT_API.md`, and `docs/TEST_REPORT.md` |
| Validation, security, and maintainable structure | Safeguards, folder map, `docs/AUTHENTICATION.md`, and `docs/BUG_LOG.md` |
| Automated and independent verification | Test table, `docs/TEST_REPORT.md`, and `docs/QUERY_PLAN_REPORT.md` |
| Code0-assisted development with evidence limits | Five-activity summary and detailed Code0 records |
| GitHub documentation | Setup, configuration, workflows, APIs, limitations, and traceability in this README and linked records |
| Screenshots, demonstration assets, and evaluator acceptance | Nine application screenshots, twelve Code0 evidence screenshots, and the uploaded demonstration video are linked; formal assessment decision remains pending |

Additional records:

- [Project plan](docs/PROJECT_PLAN.md)
- [Requirements traceability](docs/REQUIREMENTS_TRACEABILITY.md)
- [Test and verification report](docs/TEST_REPORT.md)
- [Query-plan report](docs/QUERY_PLAN_REPORT.md)
- [Demo data safety and setup](docs/DEMO_DATA.md)
- [Bug log](docs/BUG_LOG.md)
- [Client architecture and checks](client/README.md)
