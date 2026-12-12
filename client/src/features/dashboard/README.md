# Dashboard feature

The protected `/dashboard` route loads owner-scoped live analytics from `GET /api/v1/dashboard/stats`. The API module validates the documented response contract and the data hook cancels stale requests on owner changes/unmount, supports refresh, and preserves last successful data when a refresh fails. No metrics are fabricated in the client.

Charts use the installed Recharts package and display only current backend counts; the API does not provide historical trends. Automated dashboard tests use isolated mock API responses and do not access Atlas.
