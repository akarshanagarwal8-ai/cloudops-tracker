# Bug Log

## Addressed

- **Unsupported authentication fields accepted — low severity, confirmed by the Task 2.7 integration suite.** Reproduction: `POST /api/v1/auth/register` with otherwise valid registration fields plus an unsupported `role` returned 201 because Zod's default object behavior stripped the extra key. Root cause: register/login schemas were not strict. Both schemas now reject unknown keys; regression test verifies the unsupported field returns HTTP 400. Verification: `npm test` passed twice and the coverage suite passed.
- **Mongoose update-option deprecation warning — maintenance finding.** The real integration run reported `new: true` deprecated under installed Mongoose 9. Replaced both incident update options with `returnDocument: 'after'`; subsequent full runs passed without the warning.
- **JWT expiry not required by verification — medium severity, confirmed by signed-token regression testing.** Reproduction: a valid HS256 signature with a valid subject but no `exp` was accepted by `jsonwebtoken.verify`. `verifyAccessToken` now requires integer `iat`/`exp`, a valid 24-hex subject, no future `iat`, and an expiry no more than 24 hours from issuance/current time. Signed missing/malformed expiry, missing/invalid subject, future issuance, and overlong expiry cases are rejected; issued-token HS256/24-hour behavior remains covered.
- **Test database cleanup identity omitted port and unsafe mismatch teardown — medium test-safety finding.** Cleanup previously checked only database name/host; close could disconnect in `finally` after a target mismatch. The helper now verifies test name, loopback host, and exact port before any drop/disconnect. Isolated tests confirm mismatched name/host/port cleanup refuses and leaves the active DB and connection intact.
- **Aggregation explain summary conflated cursor and pipeline counts — low reporting defect.** The previous summary treated cursor `nReturned` as final aggregation output and did not make the source clear. `queryPlanSummary.js` now separates cursor `executionStats`, physical winning plan, logical pipeline stages, and a separately executed final result count; unavailable final pipeline execution counters are explicitly null/unavailable. Parser fixtures cover nested cursor shape and rejected-plan exclusion; six plans were rerun.
- **Index replacement rollout lacked a safe reconciliation procedure — operational gap, addressed.** Added `scripts/indexMigration.js`, which checks duplicate references, creates/verifies required replacement indexes first, then drops only exact recognized obsolete compound indexes. Populated isolated MongoDB tests verified data retention, preservation of unrelated indexes, replacement ordering, and duplicate-data abort. The operator subsequently ran it against Atlas: two recognized obsolete indexes were removed after replacement verification; the incident count remained 38 and the final index count was four. See `QUERY_PLAN_REPORT.md`.

- **Deprecated rate limiter import:** changed to the supported named `rateLimit` import. Independent restart verification reported no deprecation warning; isolated enforcement returned HTTP 429.
- **Unsafe lifecycle diagnostics:** startup and shutdown logs use allowlisted error names/codes and omit raw database messages, secrets, connection strings, and stacks.
- **Unbounded graceful shutdown:** a 10-second deadline, repeated-signal guard, HTTP close before MongoDB disconnect, deadline force-close, and successful timer cleanup are implemented. SIGINT handler trigger was verified, but complete shutdown under active load remains unverified.
- **Unknown-origin CORS:** independent testing confirmed no `Access-Control-Allow-Origin` header for an unauthorized origin.
- **Production direct-route refresh returned 404 — corrected.** The client Vercel SPA rewrite sends application paths to `/index.html`; the operator reports that the deployed rewrite passed direct-route refresh retesting.
- **First authentication request could time out during a free-tier cold start — mitigated with a bounded timeout.** The shared Axios timeout remains 12 seconds; registration, login, and `/auth/me` use 75 seconds. No automatic mutation retries were added. Standalone Codex added regression coverage; production cold-start duration is not independently measured here.

## Reviewed and not confirmed as defects

- **Duplicate `/api/v1` prefix:** The Activity 06 follow-up verified the configured API root and route fragments compose the prefix once. URL composition regression tests passed; no endpoint convention change was needed.

## Phase 1 independent verification

Backend restart, MongoDB connectivity, health 200, registration/login, rate limiting, user persistence, bcrypt cost factor 12, absence of a plaintext password field, and unique ready `_id_`/`email_1` indexes were reported as verified. Full results are in [TEST_REPORT.md](TEST_REPORT.md).

## Open limitations

- Concurrent duplicate registration is covered by an isolated coordinated integration test; this does not prove production-scale concurrency behavior.
- Complete graceful shutdown under active load remains unverified.
- Connected and disconnected health responses were verified against an isolated database.
- The initial registration connection interruption resolved on retry; its root cause is unconfirmed.
- The independent Activity 03 Task 2.8 review reported PASS WITH LIMITATIONS and zero confirmed defects at all severity levels. Database-level status-history tamper protection was not independently assessed.
- Development dependency audit still reports 18 moderate Jest-chain advisories; no high or critical findings, and production dependencies have zero reported vulnerabilities.
- Production-scale performance/concurrency and graceful shutdown under active load remain unverified. Authentication rate limiting is per-process; seed and index reconciliation operations are non-transactional. The final Code0 assessment compliance audit returned PASS WITH LIMITATIONS with no confirmed mandatory technical blocker; formal evaluator acceptance remains unconfirmed.

The independent CodeZero extension review reported zero Critical, zero High, one Medium, and two Low findings. Review scope and workflow limitations are recorded in [CODE0_USAGE.md](CODE0_USAGE.md). The separately supplied Activity 04 review reported no confirmed application bugs and identified demo seed preflight/write race and potential partial-write risks.

## Phase 3 corrective verification

- **Session restoration concern — not a confirmed defect.** Activity 05 raised the possibility that a non-401 `/auth/me` failure could allow cached user data to authorize a protected route. Source inspection and frontend regression tests confirmed that the provider sets `unavailable` and `ProtectedRoute` renders the unavailable/retry screen without its protected outlet. Network and 503 failures block protected content; retry restores access after successful identity verification. No route-guard fix was needed.
- **Missing storage-persistence notice — confirmed UX gap, corrected.** `AuthProvider` already allowed a session to remain in memory when `sessionStorage` access or writes threw and exposed whether persistence succeeded. `ProtectedRoute` now displays a non-blocking warning that refreshing may end the session. Regression tests verify access denial and write failure, successful login and logout, and no `localStorage` fallback. The browser-storage concern was genuine as a missing explanation, not a crash or authentication bypass.
- **Operator-confirmed frontend verification:** The operator separately confirmed successful final browser, lifecycle, and responsive checks. This confirmation is not represented as a Codex-run browser test or as a screenshot artifact; see `TEST_REPORT.md`.
