# Demo Data Seeding

The seed command creates or reuses one dedicated demo account and upserts 36 deterministic cloud-operations incidents. It does not run automatically when the server starts.

## Windows PowerShell execution

From the repository root, provide the explicit authorization flag, dedicated email, and a dedicated password for this demo account. The password must be at least 8 characters and no more than 72 UTF-8 bytes.

```powershell
$env:ALLOW_DEMO_SEED = 'true'
$env:DEMO_USER_EMAIL = 'cloudops-demo@example.com'
$secureDemoPassword = Read-Host 'Enter the dedicated demo password' -AsSecureString
$env:DEMO_USER_PASSWORD = (New-Object System.Net.NetworkCredential('', $secureDemoPassword)).Password
Push-Location .\server
npm run seed
$seedExitCode = $LASTEXITCODE
Pop-Location
Remove-Item Env:ALLOW_DEMO_SEED, Env:DEMO_USER_EMAIL, Env:DEMO_USER_PASSWORD -ErrorAction SilentlyContinue
Remove-Variable secureDemoPassword -ErrorAction SilentlyContinue
if ($seedExitCode -ne 0) { throw 'Demo seed failed; review the sanitized seed message.' }
```

Use a local development/test database URI for `MONGODB_URI`. The seed refuses `NODE_ENV=production`. `server/.env.example` contains placeholders only; it sets `ALLOW_DEMO_SEED=false` by default. Do not store real demo credentials in source control or documentation.

## Account safety

- `ALLOW_DEMO_SEED=true` is required for every execution.
- `DEMO_USER_EMAIL` must use the dedicated `cloudops-demo` email namespace. The password comes only from `DEMO_USER_PASSWORD` and is hashed with bcryptjs cost 12 when a new account is created.
- If the email already exists, the script reuses it only when its display name matches `CloudOps Tracker Demo Account` and the supplied password verifies against its stored hash. Otherwise it aborts without changing that account or its credentials.
- A reused account's password is never reset. Passwords and hashes are never printed.

## Dataset and lifecycle

The deterministic dataset contains 36 distinct, meaningful incident records covering six categories (six each) and four priorities (nine each):

| Status | Count |
| --- | ---: |
| Open | 12 |
| In Progress | 10 |
| Resolved | 14 |

The data includes five unresolved Critical incidents and four resolved Critical incidents. It covers infrastructure, network, database, security, application, and other operational scenarios. Creation dates span 1–29 days before the fixed `2026-12-11 UTC` demo timeline anchor. Stable SHA-256-derived reference suffixes are paired with each record's UTC creation date.

Every record is validated with the Incident Mongoose model before writes. Open records have one null-to-Open history event and no lifecycle timestamps. In Progress records have two events, a start timestamp, and no resolution timestamp. Resolved records have three events, start/resolution timestamps, and scenario-specific resolution notes. History actors are all the dedicated demo owner; lifecycle and `updatedAt` times align with history events.

Expected dashboard values for this fixture:

- Total: 36; Open: 12; In Progress: 10; Resolved: 14.
- Priorities: 9 each. Categories: 6 each.
- Critical unresolved: 5. Resolution rate: 38.89%.
- Average time to start: 2.25 hours. Mean time to resolution: 11.45 hours.
- Recent incidents: 5.

These values are calculated from the generated fixture and are not evidence of database persistence.

## Repeatability and mutation scope

The reference IDs are stable for this version of the fixture and identify the 36 intended seed records. A preflight query checks those references for foreign ownership and conflicting creation dates. Each write is an upsert filtered by both the demo owner's ObjectId and one deterministic `referenceId`. Existing matching seed records are refreshed; the script never deletes incidents. Manually created incidents with other references remain untouched. A unique-index race or reference collision aborts with a sanitized message. Rerunning after a transient failure safely fills or refreshes the same fixture records; a persistent foreign-owner collision must be reviewed and resolved before rerunning.

The timeline anchor is intentionally fixed to preserve references and idempotency. If the demo dataset must represent a newer date window, update the anchor and treat the resulting reference set as a new fixture version; do not silently rotate it during ordinary reruns.

## Live verification after seeding

Independent live Task 2.6 verification reported first execution inserted 36 records, second execution inserted zero and refreshed zero, and all 29 live API checks passed. It verified the stated distributions and dashboard metrics, recent limit, unique references, histories/timestamps, and owner isolation; existing owners retained two and zero incidents. The initial seven-character password was rejected. An initial login connection interruption resolved on retry with root cause unknown. Task 2.7 separately verifies stable persisted database IDs and references across reruns only in an isolated MongoDB instance. The following additional target-environment checks remain useful:

1. Run the command above and confirm the sanitized completion count.
2. Sign in using the dedicated demo account, then check the dashboard for the expected counts and metrics above.
3. Page through the demo owner's incidents and confirm 36 records, lifecycle history, reference dates, and timestamps.
4. Rerun the seed and verify the same 36 seed references remain without duplicate records; verify unrelated manually created demo-owner incidents remain present.
5. Confirm another user's incident list and dashboard do not include the seed records.

## Known limitations

- Independent live seed/idempotency smoke verification was reported for the demo dataset. Automated stable-ID/reference reruns, conflict handling, concurrent account creation, partial bulk-write recovery, and unrelated-data protection were executed against MongoDB Memory Server; this is not a production/Atlas persistence guarantee.
- A race after the preflight check may leave some deterministic records upserted before a unique-reference error stops the ordered bulk write. A later run refreshes matching seed records but still aborts while a foreign-owner reference conflict remains. No unrelated record is overwritten or deleted.
- Atlas execution plans and analytics at larger account sizes remain unverified.
- No seed data includes secrets, credentials, tokens, or real customer data.
