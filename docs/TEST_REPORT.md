# Test and Verification Report

## Phase 1 human-executed smoke tests

Independent human verification reported these results:

- Backend restarted successfully after hardening; the deprecated express-rate-limit warning did not appear.
- MongoDB Atlas connected successfully, and the health endpoint returned HTTP 200.
- Registration succeeded; duplicate registration returned HTTP 409.
- Login succeeded after hardening and returned a JWT access token.
- The protected user endpoint succeeded. Missing and invalid JWTs returned HTTP 401.
- Invalid credentials returned HTTP 401. Invalid registration input returned HTTP 400.
- Unauthorized CORS origin received no `Access-Control-Allow-Origin` header.
- Public user response excluded `passwordHash`.
- Live rate limit: one initial successful login plus nine subsequent successful requests, followed by three HTTP 429 responses.
- SIGINT shutdown handler triggered successfully.
- MongoDB Atlas Data Explorer confirmed a persisted user document. The stored `passwordHash` used bcrypt cost factor 12; no plaintext password field was present.
- MongoDB `_id_` and `email_1` indexes both showed `UNIQUE` and `READY`.
- `git check-ignore` confirmed `server/.env` is ignored; `git ls-files` confirmed it is not tracked.

The first registration attempt encountered a connection interruption. Registration succeeded on retry; the root cause was not confirmed. No credentials, password hashes, tokens, connection strings, or screenshots are included here.

## Task 1.5 implementation checks

Local checks completed earlier with dummy values:

- Syntax checks passed for all JavaScript source files.
- Project JWT utility check verified HS256, subject, and 86,400-second lifetime; valid token accepted, expired and wrong-signature tokens rejected.
- bcryptjs hash and correct/incorrect comparison checks passed.
- Schema checks passed for email/name normalization and the 72 UTF-8 byte password limit.
- Named `rateLimit` import loaded without a deprecated-export warning; an isolated limiter returned HTTP 429 at its configured threshold.
- Isolated CORS and safe diagnostic identifier checks passed.
- Graceful shutdown ordering and deadline were source-inspected. The SIGINT handler trigger was manually confirmed, but complete shutdown under active load was not verified.

The first isolated limiter/CORS harness attempt used a route pattern unsupported by the installed Express 5 router; after correcting the harness, the isolated checks passed.

## Phase 2, Task 2.1 isolated verification

Separate independent verification results supplied for Task 2.1 reported 20 JavaScript source files checked with zero syntax failures, 1,000 generated references with zero observed duplicates, reference format and model validation passed, `Open` default and null lifecycle timestamps verified, three declared indexes verified, and MongoDB connection state 0. It also confirmed existing Phase 1 application files were unchanged at the Task 2.1 checkpoint and `CODE0_EXPERIENCE.md` contained Activities 01-02 with Activities 03-06 planned. These are supplied independent results, not all re-executed in this Task 2.2 turn.

Executed without connecting to MongoDB or loading application environment configuration:

- `Get-ChildItem src -Recurse -Filter *.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }` from `server/` - passed for all server source JavaScript files.
- Isolated Mongoose validation accepted a valid incident, rejected missing required fields, invalid category/priority/status/reference, title and description lengths outside their minimum/maximum bounds, invalid history status and actor ObjectId, and history longer than three entries.
- Confirmed defaults: status `Open`, null `startedAt`/`resolvedAt`, empty `resolutionNotes`, and timestamp schema option. A valid initial `null`-to-`Open` history entry validated; its subdocument had no generated `_id`.
- Isolated Zod checks accepted valid ObjectId/create/status inputs and rejected malformed IDs, unknown fields, all supplied server-controlled fields, status/resolution notes on create or metadata update, root and nested MongoDB operator-shaped inputs, empty metadata updates, resolution without nonempty notes, and resolution notes for non-Resolved targets. Resolution notes were trimmed.
- Confirmed the shared lifecycle transition mapping matches `Open -> In Progress -> Resolved`, with no transition after `Resolved`.
- Reference format and UTC date behavior passed. Generated 1,000 references; observed duplicate count was **0**. This sample does not guarantee uniqueness.
- `Incident.schema.indexes()` returned exactly three declared indexes: unique `referenceId`, `{ createdBy: 1, createdAt: -1 }`, and `{ createdBy: 1, status: 1 }`.

The first isolated command attempt did not execute because PowerShell stripped embedded JavaScript quotes; it was corrected and rerun. An initial harness also used Mongoose's deprecated `validateSync()` and emitted warnings; validation was changed to async `validate()` and the complete check was rerun successfully without warnings. These were harness issues, not implementation changes.

These checks establish schema/validator behavior in isolation only. They do not establish database uniqueness, runtime immutability, owner isolation, persisted indexes, initial history creation by a service, or atomic/concurrent lifecycle safety.

## Phase 2, Task 2.2 independent live verification

The supplied independent verification reported:

- MongoDB connected and health endpoint working.
- Two independent users registered and received tokens. Each created an incident with a distinct reference.
- Initial null-to-Open history, correct owners, and null lifecycle timestamps were verified. Initial history timestamps matched `createdAt` and `updatedAt`.
- Each user's list contained one incident; neither user could see the other's incident. Owner retrieval and metadata update succeeded; reference, owner, and status remained unchanged.
- All 15 negative/security checks passed: four 404 cases, two 401 cases, and nine 400 cases.
- Six subsequent data-integrity checks passed.
- Legitimate deletion succeeded; retrieval afterward returned 404 and the owner's remaining incident count was zero.
- Login, protected profile, and health regression checks passed.
- Atlas incidents collection showed one remaining document. All four live indexes were `READY`: `_id_`, unique `referenceId_1`, `createdBy_1_createdAt_-1`, and `createdBy_1_status_1`.
- Persisted incident fields were verified through API retrieval. The separate Atlas Documents screenshot remains pending.
- Reference collision retries were tested through controlled mocks, not forced against MongoDB.

These are supplied human results, not tests executed in this implementation turn. No credentials, tokens, or password hashes are recorded.

## Phase 2, Task 2.2 isolated verification

Executed using controlled model mocks and an in-memory Express HTTP server with a dummy JWT secret. No Atlas connection or real environment credentials were used; the test harness asserted Mongoose connection state remained 0.

- Service mock checks passed for server-assigned owner, generated reference, `Open` state, null lifecycle timestamps, single initial history entry, and matching server-generated `createdAt`, `updatedAt`, and history `changedAt`.
- A reference-specific code 11000 error with `keyPattern.referenceId` retried and succeeded on the third attempt with distinct generated references. `keyValue.referenceId` retry exhaustion stopped at five total attempts and returned a sanitized 500 AppError. Email duplicate metadata, missing duplicate metadata, and arbitrary database errors each stopped after one attempt.
- Mocked list query included owner scope, descending `createdAt`/`_id` order, and limit 20. Retrieve, update, and delete filters included both ID and owner.
- Mocked update used only `$set` fields from the explicit metadata allowlist and enabled Mongoose `runValidators`.
- Missing get/update/delete results produced the same 404 message.
- In-memory HTTP checks passed for all five routes, required-auth gating, invalid IDs and unknown fields stopping before incident model operations, request/response status envelopes, route mount order before not-found, and five registered routes with `requireAuth` applied.
- Source inspection confirmed existing auth and health route files were not changed; the only `app.js` integration was importing/mounting incidents before not-found handling.

One in-memory harness assertion initially counted five `requireAuth` text occurrences; the actual source has six because the import is also counted. The full in-memory HTTP harness was rerun with the corrected count and passed. Mocks and in-memory HTTP checks do not prove database ownership enforcement, persisted unique-index behavior, or concurrency safety.

## Phase 2, Task 2.3 isolated verification

Executed without a live database connection. The in-memory HTTP harness used a dummy JWT secret and controlled User/Incident model methods; it asserted MongoDB connection state remained 0.

- Controlled service mocks passed for `Open` -> `In Progress` and `In Progress` -> `Resolved`, timestamp assignment/preservation, history actor and timestamps, and the expected conditional update filter.
- A two-step mocked lifecycle starting with the Task 2.2 initial history produced exactly three entries at `Resolved`.
- Invalid direct, backward, repeated, and post-Resolved transitions returned 409 before the update query.
- Status-schema checks rejected missing, whitespace-only, and over-2,000-character resolution notes; notes on non-resolution transitions; unknown fields; and server-owned fields. Valid resolution notes were trimmed.
- The atomic update mock asserted `$set` and `$push` were combined, update validators were enabled, the owner and expected status were in the filter, and the history-capacity predicate was present.
- Simulated conditional-update conflict with a still-owned incident returned 409; a concurrent deletion/missing owner result returned the shared 404.
- In-memory HTTP checks passed for missing/invalid authentication, malformed IDs and invalid payloads (400), both valid transitions (200), direct transition rejection (409), and owner-scoped 404 behavior.
- A local Mongoose query-casting check retained the `statusHistory.2: { $exists: false }` predicate. No database operation was run.
- Source comparison confirmed Phase 1 auth/health files were unchanged and `app.js` only added the incident route before not-found handling.

One HTTP harness assertion initially inspected a query-capture variable that had been overwritten by the follow-up existence check. The capture was separated and the harness rerun successfully. Initial PowerShell commands also expanded JavaScript `$set`/`$push` keys; building those keys without shell `$` interpolation fixed the Mongoose cast and lifecycle simulation checks. These were harness issues, not application failures. Mocks do not prove actual database concurrency safety.

## Phase 2, Task 2.3 independent live verification

The independent human verification supplied for finalization reported:

- All 13 initial negative lifecycle/security checks passed. Both backward and repeated `In Progress` transition attempts returned HTTP 409, and all three attempts to transition a resolved incident returned HTTP 409. The expanded negative lifecycle/security suite passed 18/18 checks.
- `Open` to `In Progress` succeeded with correct `startedAt`, null `resolvedAt`, and two history entries. `In Progress` to `Resolved` succeeded with trimmed notes, preserved `startedAt`, correct `resolvedAt`, unchanged owner/reference, and exactly three history entries. Each lifecycle timestamp matched the corresponding history timestamp; all 13 lifecycle data assertions passed.
- Five parallel PowerShell background-job requests attempted the same transition: one returned HTTP 200 and four returned HTTP 409. The final incident was `In Progress` with exactly two history entries. This is a successful live parallel-request smoke test, not exhaustive concurrency proof and not proof that every request reached the database simultaneously.
- Health, protected profile, and persisted resolved-incident regression checks passed.
- `git diff --check` reported no whitespace errors; Git emitted only LF-to-CRLF advisory warnings.

Task 2.3 was complete at this checkpoint. Forced ordinary-create reference collision and comprehensive automated tests were then pending; Task 2.7 later exercised collision retry against an isolated real unique index and completed the automated suite. The separate Atlas Documents screenshot remains pending. These supplied independent results were not re-executed during Task 2.4.

## Phase 2, Task 2.4 isolated verification

Executed without importing the application bootstrap or connecting to MongoDB. `node --check` passed for every JavaScript file under `server/src`. A temporary isolated Node harness used the installed Zod/Mongoose modules and controlled model method mocks; MongoDB connection state remained 0.

- Query-schema checks passed for defaults, explicit page/limit, limit 100, status/category/priority enums, combined filters, trimmed search and empty search.
- Invalid zero, negative, decimal, exponent, blank, and over-limit numeric strings were rejected; page above 10,000 and limit above 100 were rejected. Unknown keys, owner override, `$where`, nested query keys/objects, repeated-array values, invalid enums, long search, and invalid sort fields/directions were rejected.
- Middleware checks confirmed parsed query values are stored in `req.validatedQuery`, `req.query` is not mutated, and invalid query values produce a 400 AppError.
- Mocked service inspection confirmed every filter includes the authenticated owner; status/category/priority and search predicates combine in the same filter; search produces case-insensitive escaped literal regexes on title, description, and reference; and the count uses the same effective filter.
- Mocked query inspection passed ascending/descending allowlisted sorts with `_id` tie-breaking, bounded skip/limit, and priority aggregation ranks Low=1, Medium=2, High=3, Critical=4 (descending puts Critical first).
- Pagination metadata passed for normal, empty, and out-of-range results. The harness confirmed zero total pages for no matches, `hasNextPage: false` beyond the last page, and previous-page metadata when earlier matching pages exist.
- Source inspection confirmed incident routes still apply `requireAuth` before validation/controller, and auth, health, CRUD, lifecycle, error middleware, and router mount order remain unchanged. Existing auth/health and live CRUD/lifecycle regression results are recorded in the earlier sections above; the Task 2.4 harness did not exercise Atlas or those endpoints end-to-end.
- `Incident.schema.indexes()` remains three declared indexes: unique `referenceId`, `{ createdBy: 1, createdAt: -1 }`, and `{ createdBy: 1, status: 1 }`. No live explain plan was run.

Two early Task 2.4 harness attempts did not complete: a data-URL module could not resolve the bare `mongoose` import, then an assertion expected Zod to retain an absent optional `search` key. The harness was rerun as a temporary file with imports resolved from the server package and expectations matching actual Zod output; all listed isolated checks then passed. No application change was required for these harness issues.

## Phase 2, Task 2.4 independent live verification

Independent human live smoke verification reported all 32 checks passed: all 16 functional assertions, all 15 invalid-query requests returning HTTP 400, and a missing-authentication request returning HTTP 401. MongoDB connectivity was confirmed through the health endpoint.

- Default page and limit were verified. Owner A had two incidents and owner B had zero; owner isolation was verified.
- Case-insensitive title/description search and reference search passed. Combined status, category, and priority filters passed.
- Pagination size, total pages, next/previous flags, distinct records across pages, and empty out-of-range results were verified.
- A search containing literal regex metacharacters returned zero matches as expected. Ascending and descending creation-date sorts passed.
- Priority sorting returned success, but ordering across multiple severity values was not independently verified.
- Repeated, nested, operator-shaped, unknown, and ownership-override query parameters were rejected.
- `git diff --check` had no whitespace errors; Git emitted LF-to-CRLF advisory warnings only.

Task 2.4 implementation and live smoke verification were complete at this checkpoint. MongoDB execution-plan inspection and multi-severity priority ordering were then outstanding and were completed later; see the Task 2.7 and Task 2.9 verification sections below.

## Phase 2, Task 2.5 isolated verification

Executed syntax validation for all `server/src` JavaScript files and a temporary in-memory HTTP harness using the actual Express app, dashboard route, auth middleware, request validator, controller, and service. The harness set dummy environment values and changed to a fresh temporary working directory with no `.env`; `User.findById` and `Incident.aggregate` were controlled mocks. It confirmed Mongoose connection state remained 0 and made no Atlas connection.

- HTTP request checks passed: authenticated dashboard request returned 200; missing and invalid tokens returned 401; unknown and owner query parameters returned 400 before aggregation.
- The captured aggregation pipeline starts with `createdBy` matching a BSON ObjectId from the authenticated user, followed by `$facet`. No client owner value enters the pipeline.
- Deterministic mocked facet data exercised and passed response calculations for total, status, priority and category counts (including zero-filled groups), critical unresolved count, 66.67% resolution rate, and two-decimal average start/resolution hours.
- Pipeline inspection confirmed date-type and chronological-order guards in duration conditions, and Resolved status requirement for resolution duration. The mock does not evaluate MongoDB expressions; it verifies pipeline structure, while service mapping/rounding executes against controlled facet values.
- Recent-incident checks passed for `$limit: 5`, `createdAt`/`_id` descending order, selected aggregation fields, and response allowlisting of ID/reference/title/category/priority/status/timestamps.
- Empty mocked facets returned zero total/status/priority/category/critical counts, zero rate, null duration metrics, and an empty recent list.
- Source inspection confirmed dashboard mounting before not-found and existing health, authentication, incident CRUD/lifecycle/list routes retained. Prior independent health/auth/incident regression results are recorded above; Task 2.5 did not re-exercise those endpoints end to end.

The first isolated HTTP run passed its assertions but failed while deleting its temporary working directory because Windows does not allow deleting the current directory. The harness cleanup was corrected to close the server, restore the original working directory, then remove the temporary directory; the full rerun passed. This was a harness cleanup issue, not an application failure.

## Phase 2, Task 2.5 independent live verification

Independent human live smoke verification reported that all 27 original dashboard checks ultimately passed. The first safe-projection assertion expected `_id`, while the API intentionally exposes `id`; the corrected allowlist check passed. A later combined assertion failed because PowerShell property counting was unreliable. A separate check using arrays of property names confirmed both recent incidents had valid 24-character hexadecimal IDs, exactly eight fields, all required fields, and no unexpected fields. No application code change was required.

- Total incidents, status counts, priority counts, and category counts matched persisted records. Resolution rate was 50%; both duration calculations were independently checked against incident timestamps.
- Empty dashboard, owner isolation, and authentication checks passed. Unsupported and ownership-override query parameters returned HTTP 400.
- MongoDB connectivity was confirmed. `git diff --check` reported no whitespace errors.

Task 2.5 implementation and current live smoke testing were complete at this checkpoint. Larger-dataset analytics and query plans were then outstanding; subsequent Task 2.6/2.7/2.9 verification is recorded below. These supplied results were not rerun during Task 2.6.

## Phase 2, Task 2.6 isolated seed verification

Executed syntax checks for server source and seed JavaScript, parsed `server/package.json`, and ran a temporary deterministic Node assertion harness against the installed Mongoose, Zod/auth validator, and bcryptjs modules. No seed entry point was executed, no database connection was opened, and no records were persisted.

- Generated exactly 36 records with 12 Open, 10 In Progress, and 14 Resolved; six incidents per category and nine per priority. The dataset contained five unresolved Critical incidents and four resolved Critical incidents.
- Validated every generated record with the Incident Mongoose model. Checks passed for unique deterministic reference IDs and format/date consistency, distinct titles, lifecycle history length and transition sequence, authenticated history actors, timestamp ordering, `updatedAt` alignment, notes, and unresolved lifecycle defaults.
- Independently derived fixture analytics: total 36, resolved 14, critical unresolved 5, resolution rate 38.89%, average time to start 2.25 hours, and mean time to resolution 11.45 hours.
- Safety checks passed for missing authorization, production mode, missing credentials, non-dedicated email, normalized dedicated email, bcrypt cost 12, dedicated existing-account reuse without credential changes, and mismatch abort.
- Controlled model mocks confirmed 36 deterministic owner/reference-scoped upserts, repeatable references, no delete operations, foreign-owner collision abort before writes, and sanitized duplicate-reference failure handling. These mocks do not prove database persistence or idempotency.
- Installed Mongoose bulk-write casting accepted a representative upsert without executing a database operation; owner/reference/date identity and lifecycle update fields remained present. Source inspection confirmed the seed runner disconnects in `finally` after both successful and failed database operations.

The seed command itself (`npm run seed`) was not run. No live persistence, reference-index interaction, or real rerun idempotency is claimed.

## Remaining limitations

- Concurrent registration is covered by a coordinated isolated MongoDB integration test. Ordinary incident creation collision retry was exercised against a real isolated unique index; exhaustion and unrelated error classification use controlled fault injection.
- Complete graceful shutdown under active load remains unverified. Connected and disconnected database health behavior was subsequently verified against an isolated database.
- Activity 04's eight review checkpoints and Activity 03's Task 2.8 review are complete as reported; detailed evidence and limits are recorded below and in `CODE0_EXPERIENCE.md`.
- Task 2.2 live authenticated CRUD, two-user IDOR, persisted fields, and index readiness were independently verified as reported above. The separate Atlas Documents screenshot remains pending.
- Task 2.3 live lifecycle tests and a five-request parallel smoke test were independently reported successful; they do not prove exhaustive concurrency safety.
- Task 2.4 live functional/validation smoke checks passed independently. Multi-severity priority ordering and local MongoDB plans passed; two owner-scoped query plans were subsequently verified on Atlas. Production-scale query behavior is not established.
- Case-insensitive substring searches are not claimed to be index-optimized. Local and limited Atlas explain evidence is in `QUERY_PLAN_REPORT.md`; representative large-scale workload testing remains outstanding.
- Task 2.5 live results and Task 2.6 seeded dashboard verification are recorded above. Nonzero critical unresolved counts and recent-five behavior were verified; larger-scale analytics performance remains outstanding.
- Task 2.6 live seed verification and Task 2.7 isolated persistence/idempotency tests are reported above. No live Atlas seed was run as part of Task 2.7; this remains true.

## Phase 2, Task 2.6 independent live verification update

The independently supplied live results later confirmed the first seed inserted 36 records and the second inserted zero and refreshed zero. All 29 live API checks passed. Persisted distributions were 12 Open, 10 In Progress, 14 Resolved; nine incidents per priority; six per category. Five incidents were Critical and unresolved; resolution rate was 38.89%, average start time 2.25 hours, and mean resolution time 11.45 hours. The recent limit of five, unique references, semantic priority sorting, valid history/timestamps, and owner isolation were verified. Existing owners retained two and zero incidents respectively. The initial seven-character password was rejected. An initial login connection interruption resolved on retry; its cause is unknown. At that checkpoint stable database IDs across reruns still needed automated verification; Task 2.7 now verifies stable persisted IDs and references in an isolated database, not in Atlas.

## Phase 2, Task 2.7 automated verification

### Independently supplied baseline before final corrections

The human operator independently reported: unit 4/4 suites, 26/26 tests in 4.424 seconds; integration 1/1 suite, 22/22 tests in 9.825 seconds; coverage 5/5 suites, 48/48 tests in 13.458 seconds; zero failures and skips. The earlier Codex coverage report was 98.54% statements, 87.12% branches, 100% functions, and 98.88% lines. These values predate final corrections and are historical baseline only.

### Environment and isolation

- Runtime: Node.js v24.20.0; npm v12.0.2. Installed test-only versions: Jest 30.4.2, Supertest 7.3.2, mongodb-memory-server 12.0.0. Existing app dependency versions are recorded in `server/package.json`.
- Integration and query-plan checks use MongoDB Memory Server 7.0.14 on loopback. The helper requires `NODE_ENV=test`, explicit local `mongodb://`, and a unique `cloudops_test_<32 hex>` database; it rejects remote/Atlas hosts, SRV URIs, production-like names, and any mismatched active cleanup target including host, port, or database name. Jest `setupFiles` runs an early bootstrap that sets dummy values and changes CWD to a fresh OS temporary directory before test modules import the app, preventing dotenv discovery of repository `server/.env`. `setupFilesAfterEnv` registers Jest hooks. This is defensive hardening; the Code0 claim that `setupFilesAfterEnv` runs after test modules is technically inaccurate, not a confirmed Jest defect. Tests import `createApp`, never `server.js`, and have no application URI fallback.
- Teardown drops only the validated generated test DB, disconnects Mongoose, and stops MongoDB. Jest runs in-band with open-handle detection and no `forceExit`. Coverage, generated databases, build output, logs, and `node_modules` are ignored by Git.

### Executed automated results

- `npm.cmd test` passed twice consecutively: each run had 38/38 unit tests in 6/6 suites (4.552 s; repeat 4.555 s) and 33/33 real MongoDB/Supertest integration tests in 1/1 suite (10.415 s; repeat 10.929 s). Zero failures or skips.
- `npm.cmd run test:coverage` passed: 71/71 tests across seven suites in 14.714 s. Scoped coverage: 96.16% statements, 85.15% branches, 98.63% functions, and 96.46% lines. Earlier percentages are historical only.
- Unit tests cover authentication validators, UTF-8 bcrypt boundaries, HS256/expiry/signature, public projection, model and domain rules, strict query schemas, reference generation, seed dataset rules, and controlled reference collision behavior.
- Real integration tests cover foundation and error envelopes, connected/disconnected health, CORS/preflight, auth registration/login/profile/rate limit and duplicate race, incident CRUD/owner isolation/validation, lifecycle and coordinated concurrent requests, search/filter/sort/pagination, dashboard calculations/empty states/projection, and real seed persistence, stable IDs/references on rerun, account/reference conflicts, concurrent account creation, and partial ordered-write recovery.
- Real MongoDB lifecycle coordination released all five requests only after all five owner-scoped reads completed. Exactly one status update returned 200 and four returned 409; final state/history were checked. This is a controlled concurrent integration test with demonstrated overlapping reads, not an exhaustive linearizability proof under arbitrary production load.
- `npm run test:query-plans` ran against 500 isolated documents and initialized indexes. Actual measurements and limitations are in [`QUERY_PLAN_REPORT.md`](QUERY_PLAN_REPORT.md). Default date and status/date plans use the refined compound indexes without a blocking sort; reference lookup uses the unique index; semantic priority sort still blocks; regex search remains a post-fetch filter.
- Final focused regressions cover signed JWT tokens with missing/malformed expiry or subject, invalid subject, future `iat`, and overlong expiry; ordinary incident collision retry against a real isolated unique index; bounded exhaustion and unrelated-error no-retry via controlled fault injection; owner-scoped CRUD with foreign-record invariance; lifecycle history integrity and concurrent losing requests; deleted/reassigned lifecycle records; regex brackets/backslashes; equal-timestamp page boundaries; all priority levels in both sort orders; persisted dashboard owner/recent-five behavior; and seed authorization/production refusal before connect. Real isolated MongoDB operations establish index, persistence, and owner-query behavior for these tests, not Atlas behavior.
- Coverage scope is core services, validators, selected middleware/utilities, and seed/index/query-summary helpers. Models, controllers, routes, app configuration, and the query-plan runner are excluded from Istanbul percentages; route and model behavior is exercised through integration tests. Current `indexMigration.js` coverage is 91.37% statements, 74.28% branches, 100% functions, 89.79% lines. Remaining uncovered paths are primarily defensive error/catalog conflicts; no known critical auth or lifecycle branch remains uncovered.

| Scoped file/group | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| `src/services/incident.service.js` | 98.82% | 90.90% | 100% | 98.63% |
| `src/services/auth.service.js` | 95.00% | 87.50% | 100% | 94.44% |
| `src/services/dashboard.service.js` | 100% | 84.00% | 100% | 100% |
| `src/utils/token.js` | 100% | 100% | 100% | 100% |
| `src/validators/incident.validator.js` | 100% | 100% | 100% | 100% |
| `src/validators/auth.validator.js` | 100% | 75.00% | 100% | 100% |
| `src/middleware/auth.js` | 94.11% | 81.81% | 100% | 92.85% |
| `scripts/seedData.js` | 95.78% | 91.66% | 100% | 95.45% |
| `scripts/indexMigration.js` | 91.37% | 74.28% | 100% | 89.79% |
| `scripts/queryPlanSummary.js` | 89.28% | 75.00% | 83.33% | 100% |

Lower branch coverage is concentrated in defensive branches such as error normalization, unsupported/malformed explain structures, and migration catalog conflicts. These branches are not hidden or excluded from the configured scope.
- Corrected query-plan output: owner/date 20 documents/20 keys; owner/status/date 20/20; literal regex 20/20; reference lookup 1/1; offset pagination 20 documents/120 keys. Priority cursor: 250 returned, 250 documents/keys examined; separate aggregate execution returned 20 final records. Final pipeline execution counters unavailable. All plans reported zero collection scans; isolated observed timings were 0-2 ms, not benchmarks. See `QUERY_PLAN_REPORT.md`.

### Defect and harness corrections

- **Confirmed application defect, low severity:** registration and login Zod object schemas accepted unknown keys by stripping them, so a registration request containing an unsupported `role` field could still create an account. Both credential schemas now use strict objects; the API regression test confirms HTTP 400. This is recorded in `BUG_LOG.md`.
- Test-harness corrections: imported Jest globals explicitly for ESM; replaced a shell-encoding-corrupted Unicode literal with `String.fromCodePoint` so 72/76-byte boundary cases are real UTF-8; fixed an average-duration expectation from independent fixture arithmetic; made invalid-timestamp records older than the deterministic recent-five fixture; and limited the concurrency barrier mock to initial reads so conflict-resolution existence queries use real Mongoose queries. These harness issues did not require weakening assertions.
- Mongoose emitted a deprecation warning for the legacy `new: true` option during the first integration run. Updated the two incident update queries to `returnDocument: 'after'`; subsequent full runs passed without that warning.
- **Environment-isolation deviation and correction:** Earlier test attempts ran from `server/`; imported `dotenv.config()` may have opened `server/.env` despite dummy process values. No contents or secret values were printed, logged, used by app configuration, or sent to a database; the URI was explicit loopback. `tests/bootstrap.js`, configured via Jest `setupFiles`, now changes to a unique temporary CWD before application imports. An integration assertion confirms the current test CWD is isolated without opening the repository `.env`. Because an earlier dotenv open may have occurred, this report does not claim zero `.env` file access.

### Audit and still-pending evidence

- Approved `npm.cmd audit` reported 18 moderate advisories in the development-only Jest/glob/minimatch tree, zero high/critical; `npm.cmd audit --omit=dev` found zero production vulnerabilities. The available fix required an out-of-range Jest upgrade via `--force`; none was applied. Initial sandbox audit requests could not reach the advisory endpoint.
- Syntax check passed for 44 project source/script/test/config JavaScript files. A first overly broad command included `node_modules` and failed on JSX in a dependency; the corrected scope passed. `git diff --check` had no whitespace errors (LF-to-CRLF advisories only). Safe Git metadata confirmed `.env`, `node_modules`, coverage/build outputs, and log artifacts are ignored; `.env.example` is trackable; `server/.env` is not tracked.
- No Atlas connection or live seed occurred. No secret values were printed, logged, used by application configuration, or used for a database connection; however, the earlier dotenv working-directory caveat above means zero `.env` file access cannot be claimed. Atlas index reconciliation/explain plans, full active-load shutdown, and evaluator acceptance remain outside these checks.

## Code0 Activity 04 supplied review evidence

The independent Code0 Activity 04 repository review reported use of repository search, overview, skills discovery, symbol lookup/references, partial call tracing, graph inspection, seed audit, baseline comparison, resolved dependency inspection, and source-level dependency mapping. Native feature mapping and dependency analysis were unavailable; symbol definitions remained unresolved while lexical references were available. Graph views reported Modules: 9 nodes/16 edges and Files: 16 nodes/25 edges. The native index was incomplete; equivalent source analysis was performed. The activity reported 29/29 syntax checks passed, `git diff --check` passed, and no confirmed application bugs. It identified the seed preflight/bulk-write race and possible partial writes as risks. Code0 writes had previously failed; standalone Codex implements and Code0 independently reviews. This supplied evidence is not represented as a Codex-executed Code0 session. Selected Activity 04 screenshots are integrated under `docs/screenshots/code0/code0/`; no assessment marks are claimed. The operator later reported all eight checkpoints complete; their evidence and attribution are recorded in `CODE0_EXPERIENCE.md`.

## Phase 2 final independent verification and Task 2.9 closure

### Automated, static, and dependency verification

The independent operator reported 38/38 unit tests and 33/33 integration tests passed: 71/71 tests across seven suites, zero failures and zero skips. Independent coverage execution took 14.954 seconds. Scoped coverage was 96.16% statements, 85.15% branches, 98.63% functions, and 96.46% lines. These percentages cover the configured core logic scope described above, not the entire application. Passing regressions include seed authorization and production-mode rejection before a database connection. Connected and disconnected health behavior was verified using an isolated database.

The operator also reported 44 JavaScript files passed syntax checks and `git diff --check` found no whitespace errors; Windows LF-to-CRLF notices are non-blocking. Production dependency audit reported zero vulnerabilities. Full audit reported 18 moderate development dependency advisories in the Jest dependency chain, with no high or critical findings; forced dependency upgrades were intentionally avoided.

### Independent Atlas index reconciliation and query verification

Against MongoDB Atlas database `cloudops_tracker`, the operator reported 38 incidents before reconciliation, zero duplicate reference groups, and six indexes. The existing tested reconciliation function removed two recognized obsolete indexes after verifying replacement indexes. The catalog then contained four indexes, and the incident/document count remained 38.

The live owner/date query returned 20 records, examining 20 documents and 20 keys; winning index `createdBy_1_createdAt_-1__id_-1`. The live owner/status/date query returned 12 records, examining 12 documents and 12 keys; winning index `createdBy_1_status_1_createdAt_-1__id_-1`. Both plans used LIMIT, FETCH, and IXSCAN, with no collection scans or blocking sorts. No hints were forced. Owner identifiers, credentials, and connection strings are intentionally omitted.

Six isolated query plans were independently verified using 500 fixture documents: owner/date 20 returned and 20 documents/keys examined; owner/status/date 20/20/20; literal regex 20/20/20; reference lookup 1/1/1; offset pagination 20 returned, 20 documents and 120 keys examined; priority aggregation examined 250 cursor records, with 20 final results obtained by a separate aggregate execution. The computed priority sort is a blocking pipeline sort. Final aggregation execution statistics were unavailable. These fixture results and live plans do not establish production-scale performance.

### Code0 Activity 03 / Task 2.8

The independent Code0 extension completed a focused read-only review of incident CRUD, ownership, lifecycle, and dashboard security. Verdict: **PASS WITH LIMITATIONS**, with zero confirmed Critical, High, Medium, or Low defects. The review performed source inspection and partial native dependency mapping; its native dependency graph reported two files and 25 imports. Symbol-reference and call-hierarchy capabilities were identified but not used in this review. Code0 inspected existing regression-test source but did not execute tests or access a database. Database-level history tamper protection was not independently assessed. No corrective implementation was required. This Code0 review is distinct from standalone Codex implementation and human-operated testing; its selected original screenshot is integrated under `docs/screenshots/code0/code0/03-incident-security-audit.webp`.

### Current limitations and status

- Development-only moderate advisories remain; production audit is clear. No forced dependency upgrade was applied.
- Authentication rate limiting uses an in-memory per-process store. Multi-instance deployments do not share counters without a shared store.
- Seed writes and index reconciliation are non-transactional. Production-scale performance and concurrency are not established by current fixture/smoke evidence.
- Graceful shutdown under active load remains unverified. Code0 evaluator acceptance is not guaranteed; the separate Atlas Documents screenshot remains pending.
- **Dotenv isolation deviation:** An earlier test run from `server/` may have caused `dotenv.config()` to open `server/.env`; no values were printed or used for a database connection, but zero file access cannot be claimed. The later Jest bootstrap changes to an isolated temporary working directory before application imports, and a regression assertion verifies this without opening the actual `.env`.

Tasks 2.1 through 2.8 are complete. Task 2.9 documentation and database verification are complete. Final Git commit and push remain pending operator verification; this report does not claim either was performed.

## Phase 3 final implementation and verification

The frontend implements validated registration/login and `/auth/me` session restoration; a protected responsive shell with theme controls; owner-scoped dashboard analytics and recent incidents; incident search, category/priority/status filters, sorting, and pagination; create/edit/delete workflows; detail pages, timestamps, status history, and Open → In Progress → Resolved transitions with resolution notes. Shared features, pages, layouts, services, schemas, design tokens, and tests are separated under `client/src`. Route screens and dashboard chart code are lazy-loaded. See `client/README.md` and the API/authentication documentation for setup and contracts.

Accessibility work includes semantic page landmarks and form labels, a skip-to-content link, visible keyboard focus, focus-managed dialogs, announced loading/notifications, textual chart summaries, reduced-motion support, and a non-blocking explanation when session storage is unavailable. This is not a WCAG conformance claim.

### Automated and tool-executed verification

In the Task 3.10 frontend run, `npm.cmd run lint` passed, all **84 tests across 13 files passed**, and `npm.cmd run build` passed. The final Vite build transformed 3,465 modules and reported no chunk-size warning. `git diff --check` exited 0; Git printed only LF-to-CRLF working-copy notices for modified Markdown files and `.gitignore`. These frontend checks do not repeat or replace the previously reported backend result of 71/71 tests across seven suites; no backend tests were rerun for Phase 3.

### Bundle measurements

The pre-optimisation Vite build had a single JavaScript entry of **1,116.59 kB (339.36 kB gzip)**. The final build entry is **494.55 kB (163.79 kB gzip)**, a **55.7%** reduction in entry size and **51.7%** in its Vite-reported gzip size. The largest final chunk is that entry; deferred dashboard charts are **443.07 kB (124.82 kB gzip)**. No warning threshold was raised or disabled.

Summing emitted JavaScript files with the same Node `gzipSync` measurement used for both comparisons, total JS output changed from **1,116,594 bytes / 336,298 gzip bytes** before splitting to **1,119,673 bytes / 343,224 gzip bytes** after splitting (about **+0.28%** raw and **+2.06%** gzip). The optimization reduces the initial entry transfer; it does not reduce total emitted JS. All measurements are production-build artifact sizes, not runtime performance or network-transfer benchmarks.

### Operator-confirmed browser verification

The operator separately confirmed successful final browser, incident lifecycle, and responsive verification. This is operator-supplied confirmation, not a browser session or viewport check performed by standalone Codex in this run. At the time of this verification entry, screenshot artifacts and browser logs were not included in the report. Task 4.5.2 later integrated nine application screenshots and twelve Code0 screenshots under `docs/screenshots/`; these do not represent a Codex-run live browser session. No browser logs are claimed. The demonstration video is recorded and uploaded; its link is in the root `README.md`.

### Repository readiness checks

The checked-out `HEAD` remains frozen at backend commit `58511c8`; `git diff 58511c8 -- server` was empty. Actual root/server/client environment files and generated `node_modules`, build, and coverage directories appeared only as ignored paths in Git status and were not opened. Root ignore rules cover `.env`, `.env.*` (with the `.env.example` exception), node modules, build/coverage output, logs, and common temporary/swap files; the client ignore file additionally excludes local env, Vite output, and node modules. `server/.env.example` remains tracked; `client/.env.example` is present and not ignored.

A limited pattern scan covered intended frontend source/config and documentation while excluding actual environment files, build output, dependencies, and coverage. It found 14 synthetic credential/password-like test inputs (values withheld), zero non-test source/documentation literal candidates, and no credential-bearing database URI or private-key pattern. Safe examples use placeholders/public local API URLs. This narrow scan does not guarantee the repository contains no secrets of other forms.

### Activity 05 corrective verification

Code0 Development Activity 05 returned **PASS WITH LIMITATIONS** with no confirmed Critical or High defects. It used `search_code` and `get_graph`; local source inspection was also used, while symbol references and call hierarchy were available but not used. Code0 did not run tests or perform browser verification. Standalone Codex confirmed the non-401 `/auth/me` path retains cached user data only for an unavailable-session message and that `ProtectedRoute` does not render protected content until verification succeeds. Added regression coverage for network/503 failures and successful retry. Storage review confirmed login/logout remain functional in memory for denied access or writes; standalone Codex added a non-blocking persistence warning and regression tests without a localStorage fallback. No route-guard correction was needed. Attribution and detail are in `CODE0_EXPERIENCE.md` and `CODE0_USAGE.md`.

## Phase 3 status and remaining delivery work

Phase 3 implementation and verification are complete. Production deployment and operator-confirmed production workflow verification are complete; the Vercel SPA rewrite and scoped authentication timeout correction are complete. Task 4.5.2 integrated nine application screenshots and twelve Code0 evidence screenshots; the previous screenshot privacy review and local README link check passed. The demonstration video has been recorded and uploaded. Final GitHub delivery is performed by committing/pushing this package; assessment submission remains pending. Operator browser confirmation is recorded separately above; this report does not attribute live browser testing to Codex or Code0.

## Final project reconciliation (Task 4.5.3)

- **Automated tests:** Backend **71/71** across seven suites and frontend **86/86** across 13 files passed in separate verification runs (**157 total passing cases**, not one combined run). An earlier Task 3.10 frontend run passed 84 before two focused Activity 06 regression tests were added. Backend scoped coverage remains 96.16% statements, 85.15% branches, 98.63% functions, and 96.46% lines; it is not whole-application coverage.
- **Quality and dependency checks:** Frontend lint and production build passed. The server and client production dependency audits each reported zero vulnerabilities. A prior full audit reported 18 moderate development-only advisories in the Jest dependency chain; no forced upgrades were applied.
- **Production:** Render, Vercel, and Atlas deployment is complete. The operator confirmed production login recovery, incident create/edit/lifecycle/persistence/delete, direct-route refresh after the Vercel rewrite, and restoration of the original 36-incident demo count. The scoped 75-second timeout for authentication calls and unchanged 12-second shared timeout are recorded under Activity 06; automatic mutation retries were not added. These production observations are not Codex-executed live tests.
- **Code0:** Original Activity 06 verdict **FAIL** and subsequent corrective follow-up **PASS WITH LIMITATIONS** remain distinct. The final Code0 assessment compliance audit returned **PASS WITH LIMITATIONS**, with no confirmed mandatory technical blocker. Five assessment-facing development activities group the six preserved internal activity records. Code0 did not run tests, builds, dependency audits, or live production checks.
- **Screenshots and documentation:** Nine application and twelve original Code0 screenshots are integrated. The prior screenshot privacy review and local README link check passed. Screenshots supplement evidence and do not certify production behavior. Detailed records remain in the README and linked internal reports.
- **Remaining work and limitations:** Final GitHub delivery is performed by committing/pushing this package; assessment submission remains pending. The demonstration video is recorded and uploaded. Development-only advisories, per-process rate limiting, scoped coverage, non-transactional seed/index operations, and unverified production-scale performance/concurrency remain documented. Formal evaluator acceptance is not guaranteed.
