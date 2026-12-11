# Isolated MongoDB Query Plans and Index Reconciliation

## Method and parser semantics

`npm run test:query-plans` runs against a fresh MongoDB Memory Server 7.0.14 database with 500 deterministic records, split evenly between two owners. It creates the declared indexes, runs `explain('executionStats')` for six shapes, then drops only the validated test database and stops the process. No Atlas URI or application `.env` is used. The local plan results below were independently reverified by the operator.

`queryPlanSummary.js` reads only the winning physical plan for index and collection-scan summaries; rejected plans are excluded. For aggregation explain output it reports cursor execution statistics separately from logical pipeline stages. Aggregation `cursor.nReturned` is not presented as final pipeline output. The final aggregation result count below is an actual separate execution, and final pipeline execution statistics are marked unavailable. The parser has regression tests for nested cursor explain structures and absent statistics.

## Actual measurements

| Shape | Cursor/query returned | Final aggregate results | Documents examined | Keys examined | Winning index | Collection scans | Blocking sort | Observed time |
| --- | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: |
| Owner/date descending, limit 20 | 20 | N/A | 20 | 20 | `createdBy_1_createdAt_-1__id_-1` | 0 | No | 1 ms |
| Owner/status/date descending, limit 20 | 20 | N/A | 20 | 20 | `createdBy_1_status_1_createdAt_-1__id_-1` | 0 | No | 0 ms |
| Owner + literal case-insensitive substring regex, limit 20 | 20 | N/A | 20 | 20 | `createdBy_1_createdAt_-1__id_-1` | 0 | No physical sort | 0 ms |
| Unique reference lookup | 1 | N/A | 1 | 1 | `referenceId_1` | 0 | No | 0 ms |
| Owner/date pagination, skip 100, limit 20 | 20 | N/A | 20 | 120 | `createdBy_1_createdAt_-1__id_-1` | 0 | No | 0 ms |
| Computed semantic priority aggregation | **250 at cursor** | **20 in separate aggregate execution** | 250 at cursor | 250 at cursor | `createdBy_1_createdAt_-1__id_-1` | 0 | Yes, unabsorbed computed-rank `$sort` | 1 ms at cursor |

MongoDB's raw aggregation explain had a `$cursor` with `nReturned: 250`, followed by logical `$addFields`, `$sort`, and `$skip` stages. The optimizer coalesced the final limit into the skip stage in the reported explain structure. The separate aggregate execution returned 20 records. No final pipeline execution counters were available from this explain shape, so none are inferred. All six winning plans reported zero collection scans. Timings are isolated observations, not benchmarks.

The final rerun observed 0-2 ms across the six shapes (table values are the exact per-shape output); these are local observations, not production benchmarks. The regex fixture matched the search phrase early in every examined description, so the limit was reached after 20 documents. The owner index scopes the query; this does not mean substring regex evaluation is index-optimized. Offset pagination examines 120 keys to produce 20 records after skipping 100. The computed priority expression requires an unabsorbed blocking pipeline sort.

## Index decision

The initial owner/date and owner/status indexes were used but required blocking sorts because deterministic `_id` tie-breaking was not present in those compound keys. The existing two compound index declarations were refined to append `_id: -1`, and the status index also appends `createdAt: -1`. The isolated plans use those keys without blocking date-list sorts. The application declares three indexes: unique `referenceId` and the two refined compound indexes; Atlas also has the standard `_id_` index.

## Safe index reconciliation procedure

The implementation in `server/scripts/indexMigration.js` is tested against populated isolated MongoDB. It checks the catalog, checks for duplicate references before building a missing unique reference index, creates and verifies all required replacements before dropping anything, and drops only the two exact obsolete compound index names when their key definitions match. It preserves unrelated indexes and records. Integration cases verify duplicate-reference preflight, nonunique-index refusal, required-name conflict, unexpected obsolete-name definitions, no dropping before validation, and preservation of unrelated indexes/data.

The tested `server/scripts/indexMigration.js` function is the explicit reconciliation procedure. Its verified order is: inspect definitions, preflight duplicate references where a unique index is missing, build and verify required replacements, and only then remove the exact recognized obsolete indexes. The function never drops unrelated indexes. The following steps describe the verified procedure for auditability:

1. Back up and inspect the target collection and record its document count and complete `db.incidents.getIndexes()` output. Pause writes if required by the deployment's operational policy.
2. If `referenceId_1` is absent or is not a unique index, check for duplicates before creating it:

   ```javascript
   db.incidents.aggregate([
     { $group: { _id: '$referenceId', count: { $sum: 1 } } },
     { $match: { count: { $gt: 1 } } },
     { $limit: 20 }
   ])
   ```

   Resolve duplicate or missing reference data explicitly; do not drop existing indexes to bypass this check.

3. Build the replacements while the old indexes remain:

   ```javascript
   db.incidents.createIndex(
     { createdBy: 1, createdAt: -1, _id: -1 },
     { name: 'createdBy_1_createdAt_-1__id_-1' }
   )
   db.incidents.createIndex(
     { createdBy: 1, status: 1, createdAt: -1, _id: -1 },
     { name: 'createdBy_1_status_1_createdAt_-1__id_-1' }
   )
   ```

   Create `referenceId_1` as unique only after its duplicate-data preflight succeeds and after confirming no conflicting same-name index exists.

4. Inspect `getIndexes()` and verify each replacement's exact ordered key, the unique option on `referenceId_1`, and the built state before removal.
5. Only then remove the exact obsolete names `createdBy_1_createdAt_-1` and `createdBy_1_status_1`, and only when each catalog definition matches the expected old key. Never use a broad index-drop command or remove unrelated indexes.
6. Reinspect the complete catalog, compare the document count, and run the owner/date, owner/status/date, and reference explain checks. Keep old indexes if any replacement or verification fails.

### Independent live Atlas verification

The operator independently ran the existing tested reconciliation function against the `cloudops_tracker` database. Before reconciliation it contained 38 incidents, zero duplicate reference groups, and six indexes. The two recognized obsolete compound indexes were removed only after the required replacements were verified. The catalog then contained four indexes, and the incident count remained 38; the document count was unchanged. No broad index drop was used.

Two live, unhinted owner-scoped execution plans were verified:

| Query shape | Returned | Documents examined | Keys examined | Winning index | Stages / scans / sort |
| --- | ---: | ---: | ---: | --- | --- |
| Owner/date | 20 | 20 | 20 | `createdBy_1_createdAt_-1__id_-1` | LIMIT, FETCH, IXSCAN; no collection scan or blocking sort |
| Owner/status/date | 12 | 12 | 12 | `createdBy_1_status_1_createdAt_-1__id_-1` | LIMIT, FETCH, IXSCAN; no collection scan or blocking sort |

No index hints were forced. No owner ObjectIds, credentials, or connection strings are recorded. These two observed query shapes and the 38-document database do not establish production-scale performance or concurrency.

## Limits

The 500-document isolated dataset is not a production workload. Atlas verification covered the two owner-scoped list shapes above; it did not establish behavior for every query, larger data volumes, or production concurrency. Query selectivity, cache, replica configuration, growth, and server configuration can change plans. Regex substring search remains post-fetch work; computed priority sort remains blocking; offset pagination cost grows with page depth. Do not generalize fixture timings or small-dataset measurements into production performance guarantees.
