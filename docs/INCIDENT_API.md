# Incident CRUD API

Base path: `/api/v1/incidents`. Every endpoint requires `Authorization: Bearer <access-token>` from the existing Phase 1 authentication flow. Authentication runs before incident request validation and controllers.

## Owner-scoped dashboard analytics

`GET /api/v1/dashboard/stats` requires the same bearer token. It accepts no query parameters; any supplied parameter is rejected with HTTP 400. The authenticated user's database ObjectId is the first aggregation match and is the only source of ownership scope.

Missing/invalid authentication returns HTTP 401. Aggregation failures use the existing centralized sanitized HTTP 500 response envelope.

The HTTP 200 response is `{ "success": true, "data": { ... } }` with this structure:

```json
{
  "success": true,
  "data": {
    "totalIncidents": 0,
    "statusCounts": { "Open": 0, "In Progress": 0, "Resolved": 0 },
    "priorityCounts": { "Low": 0, "Medium": 0, "High": 0, "Critical": 0 },
    "categoryCounts": {
      "Infrastructure": 0,
      "Network": 0,
      "Database": 0,
      "Security": 0,
      "Application": 0,
      "Other": 0
    },
    "criticalUnresolved": 0,
    "resolutionRate": 0,
    "averageTimeToStartHours": null,
    "meanTimeToResolutionHours": null,
    "recentIncidents": []
  }
}
```

`resolutionRate` is `Resolved / totalIncidents * 100`; it is zero when there are no incidents. `criticalUnresolved` counts Critical incidents whose status is not Resolved. `averageTimeToStartHours` averages `startedAt - createdAt` for started incidents. `meanTimeToResolutionHours` averages `resolvedAt - createdAt` for Resolved incidents. Both durations are in hours, rounded to two decimals; missing, non-date, or earlier-than-created timestamps are excluded. A duration is `null` when no incident qualifies. Empty status/priority/category groups are zero-filled using the shared domain constants.

`recentIncidents` contains at most five items sorted by `createdAt` descending and `_id` descending. Each item contains only `id`, `referenceId`, `title`, `category`, `priority`, `status`, `createdAt`, and `updatedAt`. The pipeline uses one owner-scoped `$match` and `$facet` for summary counts, group counts, and recent records; it does not load the complete collection into application memory.

The endpoint reports current aggregate state and resolution durations only; it does not invent historical trends. It reuses the owner/date index where useful, but other facet groupings still process all matching owner records. No live explain plan or Atlas aggregation was run during implementation. Database execution cost and behavior require independent live verification.

## Endpoints

### Create an incident

`POST /api/v1/incidents`

```json
{
  "title": "API unavailable",
  "description": "Production API is returning errors.",
  "category": "Application",
  "priority": "High"
}
```

Returns HTTP 201:

```json
{
  "success": true,
  "data": {
    "incident": {
      "_id": "64a000000000000000000001",
      "referenceId": "INC-20261211-A1B2C3D4",
      "createdBy": "64a000000000000000000002",
      "title": "API unavailable",
      "description": "Production API is returning errors.",
      "category": "Application",
      "priority": "High",
      "status": "Open",
      "resolutionNotes": "",
      "startedAt": null,
      "resolvedAt": null,
      "statusHistory": [
        {
          "fromStatus": null,
          "toStatus": "Open",
          "changedBy": "64a000000000000000000002",
          "changedAt": "2026-12-11T00:00:00.000Z"
        }
      ],
      "createdAt": "2026-12-11T00:00:00.000Z",
      "updatedAt": "2026-12-11T00:00:00.000Z"
    }
  }
}
```

Owner, reference, status, lifecycle fields, history, and timestamps are server-controlled. Creation starts at `Open` and stores one initial `null`-to-`Open` history entry using the authenticated user and one server-generated timestamp.

### List incidents

`GET /api/v1/incidents`

Returns HTTP 200 with `{ "success": true, "data": { "incidents": [], "pagination": { "page": 1, "limit": 20, "totalItems": 0, "totalPages": 0, "hasNextPage": false, "hasPreviousPage": false } } }`.

Supported query parameters:

| Parameter | Rules and default |
| --- | --- |
| `search` | Optional trimmed literal substring, maximum 100 characters. Empty after trimming means no search. |
| `status` | Optional existing status enum. |
| `priority` | Optional existing priority enum. |
| `category` | Optional existing category enum. |
| `page` | Positive integer from 1 to 10,000; default 1. |
| `limit` | Positive integer from 1 to 100; default 20. |
| `sortBy` | `createdAt`, `updatedAt`, `title`, or `priority`; default `createdAt`. |
| `sortOrder` | `asc` or `desc`; default `desc`. |

Example: `GET /api/v1/incidents?search=api%20outage&status=Open&page=2&limit=10&sortBy=priority&sortOrder=desc`.

All supplied filters combine with AND semantics. Search is an OR across `title`, `description`, and `referenceId`; user input is escaped and used as a case-insensitive literal substring, not as a regular expression pattern. Empty search adds no search predicate. The authenticated owner is always part of both the retrieval and count filters; owner IDs and unknown, repeated, nested, malformed, or operator-shaped query parameters are rejected with HTTP 400.

Sorting accepts only the listed fields and adds `_id` in the same direction as a deterministic tie-breaker. Priority sorts by severity `Low < Medium < High < Critical`, so descending priority starts with `Critical`. Page/limit are bounded and applied in the database; the API does not load the whole collection into memory.

`totalItems` counts only the authenticated user's incidents matching all active filters. `totalPages` is zero when there are no matches; an empty dataset returns an empty `incidents` array and both page flags false. A requested page beyond the final page also returns an empty array; `hasNextPage` is false and `hasPreviousPage` is true when the requested page is greater than one and matching results exist on earlier pages. The response is paginated and is not a complete dataset when multiple pages exist.

### Retrieve one incident

`GET /api/v1/incidents/:id`

Returns HTTP 200 with `{ "success": true, "data": { "incident": {} } }` when the valid 24-hex ObjectId belongs to the authenticated user.

### Update incident metadata

`PATCH /api/v1/incidents/:id`

At least one supported field is required. Only these fields may be changed:

```json
{
  "title": "API service unavailable",
  "priority": "Critical"
}
```

Returns HTTP 200 with the updated incident in the same envelope as retrieval. Status and lifecycle fields remain server-controlled on this metadata route.

### Transition incident status

`PATCH /api/v1/incidents/:id/status`

Only these transitions are accepted:

- `Open` to `In Progress`
- `In Progress` to `Resolved`

For example, begin work with:

```json
{
  "status": "In Progress"
}
```

Resolve with nonempty trimmed notes of at most 2,000 characters:

```json
{
  "status": "Resolved",
  "resolutionNotes": "Restarted the service and confirmed recovery."
}
```

Success returns HTTP 200 with `{ "success": true, "data": { "incident": {} } }`. Starting work sets `startedAt`; resolution preserves `startedAt`, sets `resolvedAt`, and stores resolution notes. Each successful transition appends a history entry with the authenticated actor and the same server timestamp used for lifecycle fields and `updatedAt`.

Direct resolution from `Open`, backward or repeated transitions, and stale concurrent transitions return HTTP 409. The service conditionally updates the incident by ID, owner, expected current status, and available history capacity in one operation using `$set` and `$push`. If that update misses, an owner-scoped existence check returns 404 for deleted/missing/cross-owner records and 409 when the owner's record remains.

### Delete an incident

`DELETE /api/v1/incidents/:id`

Permanently deletes an incident owned by the authenticated user. Returns HTTP 200:

```json
{
  "success": true,
  "message": "Incident deleted successfully"
}
```

## Validation and errors

- Incident title is trimmed and must be 5-120 characters; description is trimmed and must be 10-2000 characters.
- Category is one of Infrastructure, Network, Database, Security, Application, or Other. Priority is Low, Medium, High, or Critical.
- Unknown fields, server-owned field overrides, and MongoDB operator-shaped input are rejected.
- IDs must be 24-character hexadecimal ObjectId strings.
- HTTP 400: invalid request or route ID.
- HTTP 401: missing, invalid, or expired authentication token.
- HTTP 404: incident does not exist or is owned by another user. Both cases use `Incident not found`.
- HTTP 409: invalid lifecycle transition or a concurrent status change.
- HTTP 500: sanitized internal error, including reference-retry exhaustion.

Errors retain the Phase 1 envelope: `{ "success": false, "error": { "status": 404, "message": "Incident not found" } }`.

## Ownership and reference collision policy

Every list query includes the authenticated `createdBy`; get, update, and delete queries combine the incident `_id` with that owner. No user data is populated. Client-supplied owner IDs are rejected and never used to authorize an operation.

References use UTC `INC-YYYYMMDD-XXXXXXXX` values with eight cryptographically generated uppercase hexadecimal characters. Generation is probabilistic. Independent Task 2.2 verification reported the unique `referenceId_1` index `READY`, providing the persisted collision guard in that environment. Creation retries at most five total attempts only when MongoDB error code 11000 metadata identifies `referenceId`. Other database errors are not retried. Exhaustion produces a sanitized internal error.

## Index and query-plan notes

The model declares three application indexes: unique `referenceId`, `{ createdBy: 1, createdAt: -1, _id: -1 }`, and `{ createdBy: 1, status: 1, createdAt: -1, _id: -1 }`. Isolated MongoDB 7.0.14 executionStats on 500 documents showed these compound indexes eliminate blocking sorts for owner/date and owner/status/date listing with deterministic `_id` ties. Reference lookup uses the unique reference index. Computed priority ordering still requires a blocking sort, and regex substring matching is evaluated on fetched records; it is not claimed to be fully index-optimized. Independent Atlas reconciliation on `cloudops_tracker` verified zero duplicate reference groups, removed two recognized obsolete indexes after validating replacements, reduced the index count from six to four, and left all 38 incident documents unchanged. Live owner/date and owner/status/date plans used the expected compound indexes without collection scans or blocking sorts. Full measurements and limitations are in `QUERY_PLAN_REPORT.md`.

## Current limitations

- Case-insensitive substring search and computed priority sorting may require post-fetch work or a blocking sort. Only two owner-scoped query shapes were verified live on Atlas; the 38-document observed dataset does not establish production-scale performance or concurrency.
- Task 2.6 live smoke verified its critical unresolved count and metric values; isolated integration verifies empty states, duration guards, recent-five projection, and owner scope. Larger-scale analytics performance remains unverified. See `TEST_REPORT.md`.
- Demo seed execution and safety instructions are documented in [`DEMO_DATA.md`](DEMO_DATA.md). Task 2.6 independent live seed results and Task 2.7 isolated MongoDB persistence/rerun tests are in `TEST_REPORT.md`; neither is a Task 2.7 live Atlas run.
- Independent live Task 2.3 transition results, including a parallel-request smoke test, are recorded in `TEST_REPORT.md`; the smoke test is not exhaustive concurrency proof.
- Independent live Task 2.2 CRUD, two-user ownership, persistence, and index checks are recorded in `TEST_REPORT.md`.
- Ordinary incident-create collision retry was exercised against an actual isolated MongoDB unique index. Retry exhaustion and unrelated-error no-retry paths use controlled fault injection. No Atlas collision test was run.
- Seed writes and index reconciliation are non-transactional. Authentication rate limiting is per-process. The focused Code0 security audit did not assess database-level history tamper protection; see `CODE0_EXPERIENCE.md`.
- Tasks 2.1-2.8 and Task 2.9 documentation/database verification are complete. Final Git commit/push await operator verification.
- A separate Atlas Documents screenshot remains pending; persisted incident fields were independently inspected through API retrieval.
