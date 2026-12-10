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

## Remaining limitations

- Concurrent duplicate registration runtime testing remains pending.
- Complete graceful shutdown under active load remains unverified.
- Database disconnection and health HTTP 503 behavior remain unverified.
- Automated feature tests are scheduled for Phase 2 and have not been run.
