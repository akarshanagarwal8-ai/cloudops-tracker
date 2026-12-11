# Authentication API

Base path: `/api/v1/auth`

Register and login use the shared authentication rate limiter. Request validation errors use the standard JSON error response. Passwords are never stored in plaintext; the database stores a bcryptjs hash with 12 salt rounds.

Errors use this envelope:

```json
{
  "success": false,
  "error": {
    "status": 401,
    "message": "Authentication required"
  }
}
```

## Register

`POST /register`

Request JSON:

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "correct-horse"
}
```

Name is trimmed and must contain 1–100 characters. Email is trimmed, lowercased, and validated. Password must contain at least 8 characters and no more than 72 UTF-8 bytes.

Success: HTTP 201.

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "<user-id>",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "createdAt": "<timestamp>",
      "updatedAt": "<timestamp>"
    },
    "accessToken": "<jwt>"
  }
}
```

Duplicate email: HTTP 409 with the standard error envelope.

## Login

`POST /login`

Request JSON:

```json
{
  "email": "ada@example.com",
  "password": "correct-horse"
}
```

Success: HTTP 200 with the same success envelope as registration. Incorrect email or password: HTTP 401 with `Invalid email or password`.

## Current user

`GET /me`

Send `Authorization: Bearer <accessToken>`.

Success: HTTP 200.

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "<user-id>",
      "name": "Ada Lovelace",
      "email": "ada@example.com",
      "createdAt": "<timestamp>",
      "updatedAt": "<timestamp>"
    }
  }
}
```

Missing, invalid, expired, or no-longer-existing user tokens return HTTP 401.

## Rate limiting

Registration and login use the configured in-process authentication rate limiter. Its default memory store is local to one Node.js process; counters are not shared across multiple instances and reset when an instance restarts. A multi-instance deployment should configure a shared rate-limit store and verify proxy/IP configuration before rollout.

## Token and CORS behavior

Access tokens are signed and verified with HS256 using the validated `JWT_SECRET`, expire after 24 hours, and use the user ID as the `sub` claim. The application reloads the user for `/me`; token payloads contain no user credentials.

CORS returns allow headers for the origin represented by configured `CLIENT_URL`. Requests without an `Origin` header continue normally without CORS headers, and an unknown origin is not reflected or allowed. CORS is a browser policy and does not authenticate or authorize a request.

The explicit-origin CORS behavior has isolated Supertest coverage for allowed, unknown, and preflight origins. Deployment-origin behavior should still be confirmed in the target environment. See [TEST_REPORT.md](TEST_REPORT.md) for evidence and limitations.
