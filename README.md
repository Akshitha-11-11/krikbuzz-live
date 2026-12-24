# Krikbuzz Live

A real-time cricket fan engagement platform combining live ball-by-ball updates, predictions, leaderboards, interactive chat and AI-powered cricket insights.

Built as part of a five-day development challenge, with an emphasis on real-time reliability, secure authentication, scalable architecture and cost-efficient serverless deployment.

## Development Status

**Day 2 — December 24, 2026**

The authentication backend, cricket simulation engine, persistent match storage and real-time delivery infrastructure are implemented, tested and deployed.

The production demo automatically generates cricket deliveries at a target interval of 2.8 seconds and starts a new match after each completed match.

The simulator operates independently of the developer's local machine.

Fan engagement features, AI generation and the frontend are under development.

## Live Deployment

| Resource | URL |
|---|---|
| Production backend | https://krikbuzz-live.aksh-dev.workers.dev |
| Health endpoint | https://krikbuzz-live.aksh-dev.workers.dev/api/health |
| Live demo match | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo |
| Match listing | https://krikbuzz-live.aksh-dev.workers.dev/api/matches |
| Recent replay example | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo/balls?since=0&limit=10 |

Demo match ID: `demo`

The backend is deployed on Cloudflare Workers with SQLite-backed Durable Objects.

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

### Real-Time Infrastructure

- Native WebSockets
- Durable Object WebSocket Hibernation API
- Durable Object alarms
- Cron-based alarm recovery
- Persistent event history
- Checkpoint-based state recovery
- Streaming REST responses

### Frontend (Planned)

- React
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- Lucide icons

### Artificial Intelligence

- Cloudflare Workers AI
- Batched commentary persistence — implemented
- AI commentary generation — planned
- AI chat moderation — planned
- Grounded cricket question answering — planned

### Testing and Deployment

- Vitest
- Node.js integration tests
- WebSocket load testing using `ws`
- SQLite storage testing
- Wrangler
- Playwright — planned
- GitHub Actions — planned

## Feature Status

### Authentication and Security

| Feature | Status |
|---|---|
| Health API | Implemented |
| Fan registration | Implemented |
| Fan login | Implemented |
| Admin authentication | Implemented |
| JWT authentication | Implemented |
| Role-based access control | Implemented |
| Authentication rate limiting | Implemented |
| SQLite user persistence | Implemented |
| Secure admin provisioning | Implemented |
| Admin-only manual simulation | Implemented |

### Cricket and Real-Time Infrastructure

| Feature | Status |
|---|---|
| Cricket simulation engine | Implemented |
| T20 match lifecycle | Implemented |
| Runs, wickets and extras | Implemented |
| Batter and bowler statistics | Implemented |
| Strike rotation | Implemented |
| Bowler rotation and over limits | Implemented |
| No-ball and free-hit handling | Implemented |
| Innings transitions | Implemented |
| Target and result calculation | Implemented |
| Automatic match restart | Implemented |
| Persistent ball history | Implemented |
| Match state checkpoints | Implemented |
| State recovery from stored deliveries | Implemented |
| Live WebSocket updates | Implemented |
| Ordered reconnection and replay | Implemented |
| REST replay streaming | Implemented |
| Optional replay pagination | Implemented |
| Optimized WebSocket catch-up | Implemented |
| Replay quota protection | Implemented |
| Cron-based alarm recovery | Implemented |
| Cloud deployment | Implemented |

### Fan Engagement and AI

| Feature | Status |
|---|---|
| Fan predictions | Planned |
| Prediction scoring | Planned |
| Leaderboard | Planned |
| Live chat | Planned |
| AI chat moderation | Planned |
| Commentary storage infrastructure | Implemented |
| AI ball commentary generation | Planned |
| Cricket question assistant | Planned |
| AI innings summary | Planned |

### Frontend and Additional Features

| Feature | Status |
|---|---|
| Responsive frontend | Planned |
| Offline PWA support | Planned |
| Voice-based questions | Planned |
| Wicket notifications | Planned |
| Fan Pulse | Planned |
| While You Were Away | Planned |
| Lite Mode | Planned |
| Audio commentary | Planned |

## Cricket Simulation

The demo simulates T20 matches between two fictional teams:

- Hyderabad Hawks (HYH)
- Mumbai Titans (MBT)

Each team contains eleven players.

The simulation supports:

- Twenty overs per innings.
- Six legal deliveries per over.
- A maximum of ten wickets per innings.
- Normal deliveries, wides, no-balls, byes and leg-byes.
- Free-hit restrictions.
- Batter and bowler scorecards.
- Strike rotation and wicket replacement.
- Bowler selection and bowling limits.
- Phase-dependent delivery probabilities.
- Chase-aware batting aggression.
- Automatic innings transitions.
- Wins by runs, wins by wickets and ties.

The target delivery interval is 2,800 milliseconds.

After a match finishes, its final state and result are archived. A new match cycle begins while the global delivery sequence continues increasing.

The simulator uses controlled cricket rules and probabilistic outcomes rather than reproducing actual professional matches.

## Local Development

### Prerequisites

- Node.js
- npm
- Git
- Cloudflare account for cloud deployment

Development environment tested with Node.js 26.15.1.

### Installation

Clone the repository:

```bash
git clone https://github.com/Akshitha-11-11/krikbuzz-live.git
cd krikbuzz-live
npm ci
```

### Environment Configuration

Copy the example environment file:

```bash
cp .dev.vars.example .dev.vars
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `JWT_SECRET` in `.dev.vars`.

`ADMIN_SETUP_SECRET` is optional at runtime and should only be configured during administrator provisioning.

Never commit actual environment files, passwords or secret values.

### Start the Backend

```bash
npx wrangler dev --env-file .dev.vars --port 8788
```

On Windows Git Bash, `npx.cmd` may be used instead of `npx`.

Local backend:

```text
http://127.0.0.1:8788
```

Health check:

```bash
curl http://127.0.0.1:8788/api/health
```

Expected response:

```json
{"status":"ok"}
```

Initialize or retrieve the demo match:

```bash
curl http://127.0.0.1:8788/api/matches/demo
```

The match is initialized automatically when needed.

Local Durable Object data is persisted in Wrangler's local storage directory and is separate from production data.

## Implemented API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/provision-admin` | Setup secret required |
| GET | `/api/matches` | Public |
| GET | `/api/matches/:id` | Public |
| GET | `/api/matches/:id/balls` | Public |
| POST | `/api/matches/:id/simulate` | Admin only |
| WebSocket | `/ws` | Public |

The admin provisioning endpoint is disabled in production after initial administrator creation.

### Fan Registration

`POST /api/auth/signup`

Example request:

```json
{
  "name": "Example Fan",
  "email": "fan@example.com",
  "password": "ExamplePassword123"
}
```

Successful registration returns HTTP 201 with a JWT and public user information.

The credentials above are illustrative examples, not registered production credentials.

### Login

`POST /api/auth/login`

Example request:

```json
{
  "email": "fan@example.com",
  "password": "ExamplePassword123"
}
```

Successful login returns HTTP 200 with a JWT and public user information.

### Authentication Header

Protected routes use:

```text
Authorization: Bearer <token>
```

JWTs expire after 24 hours.

### Match Listing and State

`GET /api/matches`

Returns an array of available matches.

`GET /api/matches/demo`

Returns the current match state, including teams, innings, scorecards, match cycle, delivery sequence and match status.

### Historical Ball Replay

`GET /api/matches/demo/balls?since=100`

Returns stored deliveries with sequence numbers greater than 100, ordered by sequence.

The default response includes all available deliveries after the supplied cursor, subject to replay quota protection.

Optional pagination:

```text
GET /api/matches/demo/balls?since=100&limit=50
```

| Parameter | Description |
|---|---|
| `since` | Non-negative delivery sequence cursor |
| `limit` | Optional page size between 1 and 1,000 |

Replay responses include:

- `X-Replay-Count`
- `X-Replay-Next-Since`
- `X-Replay-Has-More`

Large REST responses are streamed in bounded batches to reduce server-side memory consumption.

Invalid cursors return HTTP 400. A cursor beyond the latest sequence returns an empty REST replay array.

### Manual Simulation

`POST /api/matches/demo/simulate`

Requires a valid administrator JWT.

Generates and persists one additional delivery and broadcasts it to connected clients.

| Condition | Response |
|---|---|
| Missing or invalid authentication | HTTP 401 |
| Authenticated fan | HTTP 403 |
| Authenticated administrator | HTTP 200 |
| Unknown match | HTTP 404 |

## WebSocket Protocol

Production connection example:

```text
wss://krikbuzz-live.aksh-dev.workers.dev/ws?matchId=demo&since=0
```

Local connection example:

```text
ws://127.0.0.1:8788/ws?matchId=demo&since=0
```

### Connection Lifecycle

1. The client supplies its last processed sequence.
2. The server sends a `connected` message.
3. Missing deliveries are replayed in ascending sequence order.
4. The server sends a `replay_complete` message.
5. Subsequent deliveries are broadcast in real time.

### Message Types

| Type | Purpose |
|---|---|
| `connected` | Connection metadata and latest sequence |
| `ball` | Historical or live delivery |
| `replay_complete` | Historical replay completed |
| `pong` | Response to a client ping |

Ball events include match ID, cycle, sequence, innings, over, ball position, players, delivery outcome, score snapshot and timestamp.

Commentary fields are present in the stored event representation. AI-generated commentary is not yet active.

### Reconnection Strategy

The client should retain its last successfully processed delivery sequence and supply it when reconnecting.

Default WebSocket replay preserves full historical replay semantics, subject to the replay quota.

An optional optimized mode is available:

```text
/ws?matchId=demo&since=100&replay=optimized
```

Optimized mode permits direct WebSocket catch-up for gaps of up to 500 deliveries.

Larger gaps return HTTP 409 and require REST catch-up before reconnecting.

Clients should use the current match sequence to select the appropriate catch-up strategy.

## Rate Limits and Resource Protection

### Authentication Rate Limits

| Operation | Limit |
|---|---|
| Login per IP | 10 requests/minute |
| Login per account | 20 requests/minute |
| Signup per IP | 5 requests/minute |
| Admin provisioning per IP | 3 requests/minute |

Authentication rate limits use SQLite-backed fixed-window counters.

Requests exceeding a limit receive HTTP 429 with a `Retry-After` header.

### Replay Quota Protection

Historical REST and WebSocket replay share a global daily reservation budget.

- Estimated replay read budget: 2,000,000 rows per UTC day.
- Estimated read multiplier: two rows per delivery.
- Minimum nonempty replay reservation: 200 rows.
- Reservations are not refunded when clients disconnect.
- Exhausted replay budgets return HTTP 429.
- Live delivery generation does not depend on the replay budget.

The budget is an application-level estimate, not a direct measurement of Cloudflare billing.

Large historical replays can be rejected when insufficient budget remains. Clients should prefer current state snapshots, recent history and incremental catch-up.

## Testing

### Type Checking and Automated Tests

```bash
npm run typecheck
npm test
```

The automated suite covers authentication, rate limiting, cricket scoring, simulation probabilities, match lifecycle, SQLite persistence, checkpoint recovery, commentary storage and replay budget protection.

### Local Integration Tests

Start the local backend before running these tests.

```bash
node tests/auth-integration.mjs
node tests/auth-rate-limit.mjs
node tests/admin-simulation.mjs
node tests/websocket-load.mjs
node tests/websocket-catchup.mjs
node tests/replay-stream.mjs
node tests/match-restart.mjs
```

The WebSocket catch-up test requires more than 500 stored deliveries.

The REST streaming test requires more than 1,000 stored deliveries to verify multi-batch replay.

The match restart test waits for a natural match completion and subsequent restart.

### Production Smoke Tests

```bash
node tests/auth-production.mjs
node tests/rate-limit-production.mjs
```

Production WebSocket load test:

```bash
BASE_URL=https://krikbuzz-live.aksh-dev.workers.dev node tests/websocket-load.mjs
```

Production WebSocket catch-up test:

```bash
BASE_URL=https://krikbuzz-live.aksh-dev.workers.dev node tests/websocket-catchup.mjs
```

Production REST streaming test:

```bash
BASE_URL=https://krikbuzz-live.aksh-dev.workers.dev node tests/replay-stream.mjs
```

Production administrator authorization test:

```bash
node --env-file=.env.admin-test.local tests/admin-production.mjs
```

The administrator test requires an ignored local environment file containing `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Remove temporary credential files after testing.

Production authentication and administrator tests create test fan accounts. The administrator test also generates one additional delivery.

Run production tests intentionally, not continuously.

### Day 1 Verification — December 23, 2026

- 67 automated unit and storage tests passed.
- 11 local authentication integration checks passed.
- 12 local HTTP rate limiting checks passed.
- 6 production authentication checks passed.
- Production login throttling verified.
- Production administrator creation and login verified.
- Administrator provisioning disabled after setup.

### Day 2 Verification — December 24, 2026

| Verification | Result |
|---|---|
| Automated test suite | 1,382 passed across 47 files |
| Local administrator authorization | 6/6 passed |
| Local automatic match restart | 6/6 passed |
| Production administrator authorization | 6/6 passed |
| Production WebSocket catch-up | 7/7 passed |
| Production REST streaming | 9/9 passed |
| Checkpoint recovery | Verified locally |
| Cron alarm recovery | Verified locally |
| Replay budget exhaustion handling | Verified locally |
| Continuous production simulation | Observed |
| Production match cycle progression | Observed |

### Production WebSocket Benchmark

Measured on December 24, 2026.

| Metric | Result |
|---|---|
| Concurrent WebSocket clients | 50 |
| Consecutive live deliveries | 10 |
| Expected messages | 500 |
| Received messages | 500 |
| Delivery success rate | 100% |
| Maximum measured latency | 372 ms |
| Missing messages | 0 |
| Sequence errors | 0 |
| Duplicate messages | 0 |
| All measured deliveries within one second | Yes |

Latency was estimated using the server event timestamp and the test client's local clock.

This benchmark demonstrates the observed behavior of 50 concurrent clients during a controlled test. It does not establish performance at 100,000 concurrent users.

### Production REST Streaming Benchmark

| Metric | Result |
|---|---|
| Complete historical replay | 1,123 deliveries |
| Incremental decoding | 1,124 deliveries |
| Observed HTTP chunks | 34 |
| Cursor continuity | Passed |
| Stream cancellation | Passed |
| Total checks | 9/9 passed |

HTTP chunk boundaries are transport-dependent and are not part of the API contract.

## Production Resource Monitoring

Initial production metrics were inspected on December 24, 2026, after approximately one hour of deployment activity.

The dashboard time range was 24 hours, but the deployment had not been active for the full period.

### Worker Metrics

| Metric | Observed value |
|---|---|
| Invocations | 189 |
| Reported error rate | 0.0% |
| CPU time P99 | 6.6 ms |
| Request duration | 760 ms |
| Startup time | 54 ms |

### Match Durable Object Metrics

| Metric | Observed value |
|---|---|
| Requests | Approximately 2,000 |
| SQLite rows read | Approximately 47,000 |
| SQLite rows written | Approximately 2,000 |
| Billable duration | 0.99 GB-seconds |
| Database storage | 581.63 kB |
| Median CPU time | 2.24 ms |
| CPU time P99 | 7.66 ms |
| Median request wall time | 4.89 ms |
| Median memory usage | 5.4 MB |

### Error Investigation

The Durable Object dashboard reported 58 client disconnections.

The displayed breakdown showed:

- CPU limit errors: 0.
- Memory limit errors: 0.
- Internal errors: 0.

The disconnections are consistent with WebSocket load testing, replay testing and stream cancellation. Individual disconnections were not correlated with invocation-level logs.

### Free-Tier Strategy

The backend is designed to minimize recurring infrastructure consumption through:

- SQLite-backed Durable Objects.
- Event-based simulation.
- WebSocket hibernation-compatible connections.
- State checkpoints every 24 deliveries and at lifecycle boundaries.
- Removal of unnecessary secondary indexes.
- Batched commentary persistence.
- Bounded REST streaming.
- Historical replay quota protection.
- Cron-based alarm recovery.

Initial production measurements are encouraging, but they do not constitute a complete 24-hour usage baseline.

Continuous operation through January 31, 2027, is a deployment objective, not a verified uptime guarantee.

Resource usage must be reassessed after AI and fan engagement features are introduced.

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
- Temporary administrator provisioning secret removed after setup.
- Production secrets managed through Cloudflare.
- Administrator-only manual simulation.
- Replay quota protection.
- Temporary credential files excluded from version control.

## Deployment

Production deployment uses Cloudflare Workers.

```bash
npx wrangler deploy
```

Configure `JWT_SECRET` using Wrangler secret management.

The production deployment includes:

- Match Durable Object.
- User Durable Object.
- SQLite persistence.
- Automatic simulation alarms.
- A minute-based cron watchdog.

Production administrator credentials are not stored in this repository.

The deployed backend continues operating when the local development server is stopped, subject to platform availability and resource limits.

## Test Accounts

Fans can register through the signup API.

Production administrator access is restricted.

Evaluator access will be arranged separately before final submission.

Do not publish production administrator credentials in repository documentation.

## Known Limitations

- Predictions, leaderboards, chat, AI generation and the frontend are not implemented yet.
- The simulation supports one continuously cycling demo match.
- Cricket rules are intentionally simplified; ties do not trigger a Super Over.
- JWT revocation and password recovery are not implemented.
- Authentication uses a centralized User Durable Object.
- Fixed-window authentication rate limits allow bursts at window boundaries.
- PBKDF2 uses 100,000 iterations, below commonly recommended PBKDF2-SHA256 work factors.
- The replay budget is global rather than per client.
- Large historical replays may exceed the remaining daily replay budget.
- Streaming bounds server-side processing batches, but clients using `response.json()` still accumulate the full response.
- Long-term storage growth requires monitoring.
- The automatic delivery interval is a scheduling target rather than a strict uptime or latency guarantee.
- Full 24-hour resource consumption and continuous free-tier operation remain unverified.
- Production AI quota consumption remains unverified.
- Performance at 100,000 concurrent users has not been tested.

## Documentation

- [System Architecture](ARCHITECTURE.md)
- [AI Usage and Development Log](AI_USAGE.md)