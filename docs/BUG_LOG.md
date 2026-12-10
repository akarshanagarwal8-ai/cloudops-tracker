# Bug Log

## Addressed

- **Deprecated rate limiter import:** changed to the supported named `rateLimit` import. Independent restart verification reported no deprecation warning; isolated enforcement returned HTTP 429.
- **Unsafe lifecycle diagnostics:** startup and shutdown logs use allowlisted error names/codes and omit raw database messages, secrets, connection strings, and stacks.
- **Unbounded graceful shutdown:** a 10-second deadline, repeated-signal guard, HTTP close before MongoDB disconnect, deadline force-close, and successful timer cleanup are implemented. SIGINT handler trigger was verified, but complete shutdown under active load remains unverified.
- **Unknown-origin CORS:** independent testing confirmed no `Access-Control-Allow-Origin` header for an unauthorized origin.

## Phase 1 independent verification

Backend restart, MongoDB connectivity, health 200, registration/login, rate limiting, user persistence, bcrypt cost factor 12, absence of a plaintext password field, and unique ready `_id_`/`email_1` indexes were reported as verified. Full results are in [TEST_REPORT.md](TEST_REPORT.md).

## Open limitations

- Concurrent duplicate registration runtime testing remains pending.
- Complete graceful shutdown under active load remains unverified.
- Database disconnection and health HTTP 503 behavior remain unverified.
- The initial registration connection interruption resolved on retry; its root cause is unconfirmed.
- Automated feature tests are scheduled for Phase 2 and have not been run.

The independent CodeZero extension review reported zero Critical, zero High, one Medium, and two Low findings. Review scope and workflow limitations are recorded in [CODE0_USAGE.md](CODE0_USAGE.md).
