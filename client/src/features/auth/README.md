# Authentication feature

Task 3.2 provides login and registration forms, strict client-side Zod validation, API wrappers for the backend's `/auth/register`, `/auth/login`, and `/auth/me` contracts, and route protection through `AuthProvider` and focused route guards.

The provider restores a saved tab session by verifying identity with `/auth/me`. A 401 clears the saved session. A network or server failure leaves it in place and shows a retry/sign-out screen, so temporary service trouble is distinct from an invalid token. Authenticated API requests receive a bearer token through the shared Axios interceptor. A session version prevents a late 401 for an earlier request from clearing a newer login, even if the server issued an identical token string.

## Session storage

The access token and public user profile are kept in `sessionStorage`. This keeps the session across refreshes in the same tab and clears it when that tab's session ends. JavaScript running in the origin can read this value, so an XSS vulnerability could expose the bearer token. Passwords are kept only in the active form and request, never in browser storage or logs. The backend remains the authority for identity and authorization; this client does not replace server checks.

## Local verification

From `client/`, run `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build`. Tests mock authentication responses and do not contact a live API or database. For manual local API verification, configure the public `VITE_API_BASE_URL` from `.env.example`, start the backend separately, and use the login/register flows in the browser. Do not place secrets in `VITE_` variables.
