
# Krikbuzz Live

A real-time cricket fan engagement platform combining live
ball-by-ball updates, predictions, leaderboards, interactive
chat and AI-powered cricket insights.

## Development Status

Day 1 of the five-day development challenge.

The authentication backend is implemented, tested and deployed.
The cricket simulation engine and frontend are under development.

## Live Deployment

Backend:
https://krikbuzz-live.aksh-dev.workers.dev

Health endpoint:
https://krikbuzz-live.aksh-dev.workers.dev/api/health

## Technology Stack

### Backend
- TypeScript
- Hono
- Cloudflare Workers
- Cloudflare Durable Objects
- SQLite
- Zod
- Web Crypto API
- JWT authentication

### Frontend (Planned)
- React
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- Lucide icons

### Real-Time and AI (Planned)
- Native WebSockets
- Durable Object alarms
- Cloudflare Workers AI

### Testing and Deployment
- Vitest
- Node.js integration tests
- Playwright (planned)
- GitHub Actions (planned)
- Wrangler

## Feature Status

| Feature | Status |
| --- | --- |
| Health API | Implemented |
| Fan registration | Implemented |
| Fan login | Implemented |
| Admin authentication | Implemented |
| JWT authentication | Implemented |
| Role-based access control | Implemented |
| Authentication rate limiting | Implemented |
| SQLite user persistence | Implemented |
| Secure admin provisioning | Implemented |
| Cloud deployment | Implemented |
| Cricket simulation engine | Planned |
| Live WebSocket updates | Planned |
| Reconnection and replay | Planned |
| Fan predictions | Planned |
| Leaderboard | Planned |
| Live chat | Planned |
| AI chat moderation | Planned |
| AI ball commentary | Planned |
| Cricket question assistant | Planned |
| Responsive frontend | Planned |
| Innings summary | Planned |
| Offline PWA support | Planned |
| Voice-based questions | Planned |
| Wicket notifications | Planned |
| Fan Pulse | Planned |
| While You Were Away | Planned |
| Lite Mode | Planned |
| Audio commentary | Planned |

## Local Development

### Prerequisites

- Node.js
- npm
- Git
- Cloudflare account for cloud deployment

Development environment tested with Node.js 26.15.1.

### Installation

Clone this repository and install dependencies:

    npm ci

### Environment Configuration

Copy the example environment file:

    cp .dev.vars.example .dev.vars

Generate a secure JWT secret:

    node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

Set JWT_SECRET in .dev.vars.

ADMIN_SETUP_SECRET is optional at runtime and should only
be configured during administrator provisioning.

Never commit actual environment files or credentials.

### Start the Backend

    npx wrangler dev --env-file .dev.vars --port 8788

On Windows Git Bash, npx.cmd may be used instead of npx.

Local backend:

    http://127.0.0.1:8788

Health check:

    curl http://127.0.0.1:8788/api/health

Expected response:

    {"status":"ok"}

## Implemented API Endpoints

| Method | Endpoint | Access |
| --- | --- | --- |
| GET | /api/health | Public |
| POST | /api/auth/signup | Public |
| POST | /api/auth/login | Public |
| POST | /api/auth/provision-admin | Setup secret required |

The admin provisioning endpoint is disabled in production
after initial administrator creation.

### Fan Registration

POST /api/auth/signup

Example request:

    {
      "name": "Example Fan",
      "email": "fan@example.com",
      "password": "ExamplePassword123"
    }

Successful registration returns HTTP 201 with a JWT
and public user information.

The credentials above are illustrative examples,
not registered production credentials.

### Login

POST /api/auth/login

Example request:

    {
      "email": "fan@example.com",
      "password": "ExamplePassword123"
    }

Successful login returns HTTP 200 with a JWT
and public user information.

### Authentication Header

Protected routes use:

    Authorization: Bearer <token>

## Authentication Rate Limits

| Operation | Limit |
| --- | --- |
| Login per IP | 10 requests/minute |
| Login per account | 20 requests/minute |
| Signup per IP | 5 requests/minute |
| Admin provisioning per IP | 3 requests/minute |

Rate limits use SQLite-backed fixed-window counters.

Requests exceeding a limit receive HTTP 429
with a Retry-After header.

## Testing

Type checking:

    npm run typecheck

Automated tests:

    npm test

Local integration tests:

    node tests/auth-integration.mjs
    node tests/auth-rate-limit.mjs

Start the local backend before running integration tests.

Production smoke tests:

    node tests/auth-production.mjs
    node tests/rate-limit-production.mjs

Production tests send requests to the deployed backend.
The authentication smoke test creates a test account.
Run these tests intentionally, not continuously.

### Day 1 Verification

- 67 automated unit and storage tests passed.
- 11 local authentication integration checks passed.
- 12 local HTTP rate limiting checks passed.
- 6 production authentication checks passed.
- Production login throttling verified.
- Production administrator creation and login verified.
- Administrator provisioning disabled after setup.

## Security

- Salted PBKDF2-SHA256 password hashing.
- Signed JWTs with expiration.
- Role-based authorization middleware.
- Strict request validation.
- Authentication request body limits.
- Persistent authentication rate limiting.
- Parameterized SQL queries.
- Sensitive authentication responses are not cached.
- Single-administrator database constraint.
- Temporary admin provisioning secret removed after setup.
- Production secrets managed through Cloudflare.

## Deployment

Production deployment uses Cloudflare Workers.

    npx wrangler deploy

Configure JWT_SECRET using Wrangler secret management.

Production administrator credentials are not stored
in this repository.

## Test Accounts

Fans can register through the signup API.

Production administrator access is restricted.
Evaluator access will be arranged separately before
final submission.

## Known Limitations

- The cricket engine and frontend are not implemented yet.
- JWT revocation and password recovery are not implemented.
- Authentication uses a centralized User Durable Object.
- Fixed-window rate limits allow bursts at window boundaries.
- PBKDF2 uses 100,000 iterations due to runtime constraints,
  below commonly recommended PBKDF2-SHA256 work factors.
- Continuous free-tier operation has not yet been verified.
- Detailed CPU, storage and AI quota testing remains pending.

## Documentation

- [Architecture](ARCHITECTURE.md)
- [AI Usage](AI_USAGE.md)
