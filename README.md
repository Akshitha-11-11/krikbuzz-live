
# Krikbuzz Live

A real-time cricket fan engagement platform combining live ball-by-ball updates, predictions, leaderboards, interactive chat and AI-powered cricket insights.

Built as part of a five-day development challenge, with an emphasis on real-time reliability, secure authentication, scalable architecture and cost-efficient serverless deployment.

![TypeScript](https://img.shields.io/badge/TypeScript-Full%20Stack-3178C6)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020)
![SQLite](https://img.shields.io/badge/SQLite-Persistence-003B57)
![WebSocket](https://img.shields.io/badge/WebSocket-Real--Time-555555)
![Tests](https://img.shields.io/badge/Tests-2084%20Passed-228B22)
![Development](https://img.shields.io/badge/Development-Final%20Review-blue)

---

## Table of Contents

- [Development Status](#development-status)
- [Live Deployment](#live-deployment)
- [Technology Stack](#technology-stack)
- [Feature Status](#feature-status)
- [Backend Architecture](#backend-architecture)
- [Cricket Simulation](#cricket-simulation)
- [Local Development](#local-development)
- [Implemented API Endpoints](#implemented-api-endpoints)
- [WebSocket Protocol](#websocket-protocol)
- [AI Architecture](#ai-architecture)
- [Rate Limits and Resource Protection](#rate-limits-and-resource-protection)
- [Testing](#testing)
- [Production Resource Monitoring](#production-resource-monitoring)
- [Security](#security)
- [Deployment](#deployment)
- [Test Accounts](#test-accounts)
- [Known Limitations](#known-limitations)
- [Documentation](#documentation)

---

## Development Status

**Final integrated application — December 2026**

Krikbuzz Live is a deployed full-stack cricket fan engagement application developed during a five-day engineering challenge.

The application integrates secure authentication, continuous cricket simulation, durable match persistence, live WebSockets, asynchronous AI commentary, predictions, leaderboards, moderated chat and grounded match question answering.

The responsive React frontend also includes offline PWA support, personal prediction history, audio commentary, voice-based questions, wicket notifications, Fan Pulse, Lite Mode and a catch-up summary.

The production simulator targets one delivery every 2.8 seconds and automatically starts a new match after completion.

The deployed application operates independently of the developer's local machine, subject to hosting availability and resource limits.

### Development Roadmap

| Day | Development Focus | Status |
|---|---|---|
| Day 0 | Architecture and feasibility | Complete |
| Day 1 | Authentication and backend foundation | Complete |
| Day 2 | Cricket simulation, persistence and WebSockets | Complete |
| Day 3 | AI and fan engagement backend | Implemented and deployed |
| Day 4 | Responsive frontend and additional features | Implemented and deployed |
| Day 5 | Integrated testing and submission preparation | Final review |

### Application at a Glance

| Metric | Verified Result |
|---|---:|
| Automated tests passed | **2,084** |
| Automated test files | **66** |
| Automated test duration | **15.81 seconds** |
| Production concurrent WebSocket clients | **50** |
| Expected live messages | **500** |
| Received live messages | **500** |
| Delivery success rate | **100%** |
| Final measured maximum latency | **838 ms** |
| Sequence errors | **0** |
| Duplicate messages | **0** |
| Historical deliveries decoded in earlier streaming test | **39,842** |
| Prediction history integration checks | **8/8** |
| Target delivery interval | **2.8 seconds** |

Performance figures represent controlled benchmarks, not guaranteed production capacity.

---

## Live Deployment

| Resource | URL |
|---|---|
| Live application and API | https://krikbuzz-live.aksh-dev.workers.dev |
| Health endpoint | https://krikbuzz-live.aksh-dev.workers.dev/api/health |
| Live demo match | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo |
| Match listing | https://krikbuzz-live.aksh-dev.workers.dev/api/matches |
| Replay example | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo/balls?since=0&limit=10 |
| Leaderboard | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo/leaderboard |
| Chat history | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo/chat |
| Innings summaries | https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo/summaries |

Demo match ID: `demo`

The backend is deployed on Cloudflare Workers with SQLite-backed Durable Objects.

Continuous operation through January 31, 2027, is a deployment objective, subject to platform availability and resource limits.

---

## Technology Stack

### Backend

| Technology | Responsibility |
|---|---|
| TypeScript | Type-safe application development |
| Hono | HTTP routing and middleware |
| Cloudflare Workers | Serverless API execution |
| Durable Objects | Authoritative state and coordination |
| SQLite | Durable relational persistence |
| Zod | Runtime request validation |
| Web Crypto API | Password hashing and cryptographic operations |
| JWT | Authentication and authorization |

### Real-Time Infrastructure

| Technology | Responsibility |
|---|---|
| Native WebSockets | Live client communication |
| WebSocket Hibernation API | Resource-efficient persistent connections |
| Durable Object alarms | Automatic delivery generation |
| Cron triggers | Alarm recovery and watchdog execution |
| Event persistence | Historical delivery storage |
| State checkpoints | Efficient state reconstruction |
| Streaming REST responses | Bounded historical replay processing |

### Frontend

| Technology | Responsibility |
|---|---|
| React | Component-based user interface |
| TypeScript | Type-safe frontend development |
| Vite | Development and build tooling |
| Tailwind CSS | Responsive styling |
| Zustand | Client-side state management |
| Lucide | Interface icons |
| IndexedDB | Offline data persistence |
| Service Workers | PWA and offline functionality |
| Web Speech API | Voice interaction and audio commentary |

### Artificial Intelligence

| Component | Responsibility |
|---|---|
| Cloudflare Workers AI | Model inference |
| Granite 4.0 H Micro | Primary inference model |
| AI provider abstraction | Separation of application logic from inference |
| Commentary service | Factual delivery commentary |
| Moderation service | Chat abuse classification |
| Ask service | Grounded match question answering |
| Summary service | Three-highlight innings summaries |
| AI budget manager | Durable usage reservation and reconciliation |

### Testing and Deployment

| Technology | Responsibility | Status |
|---|---|---|
| Vitest | Automated testing | Implemented |
| Node.js | Integration testing | Implemented |
| ws | WebSocket load testing | Implemented |
| SQLite test adapter | Database verification | Implemented |
| Wrangler | Local development and deployment | Implemented |
| Playwright | Automated browser testing | Tooling available; full suite not verified |
| GitHub Actions | Continuous integration | Planned |

---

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
| AI commentary for individual deliveries | Implemented — constrained selection |
| Asynchronous commentary processing | Implemented |
| Factual commentary validation | Implemented |
| Deterministic commentary fallback | Implemented |
| Commentary backlog recovery | Implemented |
| AI usage budgeting | Implemented |
| AI usage reconciliation | Implemented |
| Over-based fan predictions | Implemented |
| Prediction locking at over start | Implemented |
| Duplicate prediction prevention | Implemented |
| Automatic prediction settlement | Implemented |
| Prediction scoring | Implemented |
| Persistent leaderboard | Implemented |
| Real-time fan chat | Implemented |
| AI-based abuse moderation | Implemented |
| Sliding-window chat rate limiting | Implemented |
| Grounded match Q&A | Implemented |
| Named-player statistics | Implemented |
| Strike rate and economy answers | Implemented |
| Last completed over analysis | Implemented |
| Unsupported question refusal | Implemented |
| Three-highlight innings summaries | Implemented |
| Summary persistence | Implemented |
| Summary WebSocket broadcasting | Implemented |

### Frontend and Additional Features

| Feature | Implementation |
|---|---|
| Responsive frontend | React and Tailwind CSS |
| Accessibility-oriented UI | Semantic controls, focus states and skip navigation |
| Live scoreboard | Implemented |
| Current player statistics | Implemented |
| Full scorecard | Implemented |
| Ball-by-ball commentary feed | Implemented |
| Prediction interface | Implemented |
| Personal prediction history | Implemented |
| Leaderboard interface | Implemented |
| Real-time chat interface | Implemented |
| AI question assistant | Implemented |
| Admin simulation interface | Implemented |
| Offline PWA support | Implemented |
| IndexedDB snapshot persistence | Implemented |
| Voice-based questions | Implemented; browser-dependent |
| Wicket notifications | Implemented; permission-dependent |
| Fan Pulse | Implemented |
| While You Were Away | Implemented |
| Lite Mode | Implemented |
| Audio commentary | Implemented; browser-dependent |
| Theme preferences | Implemented |
| Reconnection and catch-up | Implemented |

### Fan Experience

The frontend separates the Overview, Scorecard, Commentary, Predictions, Leaderboard, Fan Chat, AI Assistant and Settings views.

The match store maintains a single authoritative client snapshot, merges delivery events by sequence and applies commentary updates without creating duplicate deliveries.

Fan Pulse is a statistical excitement indicator calculated from recent match deliveries. It is not a measurement of audience sentiment.

While You Were Away summarizes recorded match events since the previous visit.

Audio commentary uses browser text-to-speech rather than an additional paid AI inference request.

Lite Mode reduces the initial delivery-history window and pauses audio commentary.

The PWA provides application-shell support and access to locally saved match information. Offline information is not represented as a current live score.

Browser-dependent features require compatible browsers and appropriate user permissions.

---

## Backend Architecture

Krikbuzz Live uses a modular, stateful serverless architecture incorporating layered application design and event-driven communication.

The authoritative match state is maintained by a dedicated Durable Object.

```mermaid
flowchart TD
    Client[REST and WebSocket Clients]
    Worker[Cloudflare Worker - Hono API]
    Auth[Authentication and Authorization]
    Users[UserObject]
    Match[MatchObject]
    AI[AIObject]
    UserDB[(User SQLite)]
    MatchDB[(Match SQLite)]
    AIDB[(AI Budget SQLite)]
    Model[Workers AI - Granite]
    Cron[Scheduled Watchdog]

    Client --> Worker
    Worker --> Auth
    Auth --> Users
    Worker --> Match
    Users --> UserDB
    Match --> MatchDB
    Match --> AI
    AI --> AIDB
    AI --> Model
    AI -->|Commentary and summary updates| Match
    Match -->|WebSocket events| Client
    Cron --> Match
    Cron --> AI
```

### Component Responsibilities

| Component | Responsibility |
|---|---|
| Hono Worker | Public HTTP routing, authentication and validation |
| UserObject | User persistence, authentication and account rate limits |
| MatchObject | Simulation, authoritative match state and live broadcasting |
| AIObject | Inference coordination, usage accounting and background jobs |
| SQLite | Durable storage and transactional consistency |
| Cron watchdog | Recovery of missing simulation and AI alarms |

### Architectural Principles

- Separation of concerns.
- Authoritative server-side state.
- Persist before broadcasting.
- Transactional consistency.
- Asynchronous AI processing.
- Sequence-based event ordering.
- Idempotent completion of background jobs.
- Durable recovery mechanisms.
- Resource-aware infrastructure design.

AI inference is not part of the critical live delivery persistence and broadcasting path.

### Delivery Processing Flow

```mermaid
flowchart TD
    A[Simulation alarm] --> B[Generate delivery outcome]
    B --> C[Apply cricket scoring rules]
    C --> D[Begin storage transaction]
    D --> E[Persist ball event]
    E --> F{Over or innings completed?}
    F -->|Yes| G[Settle predictions]
    F -->|No| H[Checkpoint when required]
    G --> H
    H --> I{Innings completed?}
    I -->|Yes| J[Enqueue summary job]
    I -->|No| K[Commit transaction]
    J --> K
    K --> L[Broadcast live ball]
    K --> M[Pending commentary]
    M --> N[Asynchronous AI processing]
    N --> O[Persist commentary]
    O --> P[Broadcast commentary update]
```

### Database Ownership

| Database Table | Owner | Purpose |
|---|---|---|
| users | UserObject | User accounts |
| auth_rate_limits | UserObject | Authentication throttling |
| match_state | MatchObject | Authoritative match checkpoints |
| ball_events | MatchObject | Persistent delivery history |
| match_cycles | MatchObject | Completed match archives |
| commentary_batches | MatchObject | Batched commentary persistence |
| commentary_recovery | MatchObject | Historical fallback cursor |
| predictions | MatchObject | Fan predictions and settlement |
| chat_messages | MatchObject | Accepted chat history |
| chat_rate_limits | MatchObject | Chat and Q&A request limits |
| innings_summaries | MatchObject | Summary jobs and completed summaries |
| replay_budget | MatchObject | Historical replay resource protection |
| ai_daily_usage | AIObject | Per-task daily AI usage |
| ai_reservations | AIObject | Inference reservations and reconciliation |

For detailed architectural decisions, database models and the proposed 100,000-client scaling strategy, see [ARCHITECTURE.md](ARCHITECTURE.md).

---

### Integrated Frontend and Push Architecture

~~~mermaid
flowchart TD
    Browser[React Web Application]
    UI[Zustand Client State]
    Local[(IndexedDB)]
    SW[Service Worker]
    Worker[Cloudflare Worker and Static Assets]
    Match[MatchObject]
    Users[UserObject]
    AI[AIObject]
    Push[PushObject]
    Model[Workers AI]
    Cron[Scheduled Watchdog]
    Notify[Browser Push Service]

    Browser --> UI
    UI <--> Local
    Browser <--> SW
    Browser <-->|REST and WebSocket| Worker

    Worker --> Match
    Worker --> Users
    Worker --> Push

    Match <--> AI
    AI --> Model

    Cron --> Match
    Cron --> AI
    Cron --> Push

    Push --> Match
    Push --> Notify
    Notify --> SW
~~~

The deployed application serves the frontend and APIs through the same Cloudflare Worker origin.

## Cricket Simulation

The demo simulates T20 matches between two fictional teams.

| Team | Short Name | Players |
|---|---|---:|
| Hyderabad Hawks | HYH | 11 |
| Mumbai Titans | MBT | 11 |

### Match Configuration

| Parameter | Value |
|---|---|
| Match format | T20 |
| Innings | 2 |
| Overs per innings | 20 |
| Legal deliveries per over | 6 |
| Maximum wickets | 10 |
| Maximum overs per bowler | 4 in a full T20 innings |
| Target delivery interval | 2,800 ms |
| Match restart | Automatic |
| Demo match ID | demo |

### Supported Cricket Rules

- Normal deliveries.
- Wides and no-balls.
- Byes and leg-byes.
- Free-hit restrictions.
- Batter and bowler scorecards.
- Strike rotation.
- Wicket replacement.
- Bowler rotation and bowling limits.
- Phase-dependent delivery probabilities.
- Chase-aware batting aggression.
- Automatic innings transitions.
- Target calculation.
- Wins by runs.
- Wins by wickets.
- Tied matches.

### Match Lifecycle

```mermaid
stateDiagram-v2
    [*] --> FirstInnings
    FirstInnings --> SecondInnings: Innings completed
    SecondInnings --> MatchCompleted: Target reached or innings completed
    MatchCompleted --> Archived
    Archived --> FirstInnings: Start next match cycle
```

After a match finishes, its final state and result are archived.

A new match cycle begins while the global delivery sequence continues increasing.

This preserves replay continuity across match restarts.

The simulator uses controlled cricket rules and probabilistic outcomes rather than reproducing actual professional matches.

### Persistent State Recovery

The application stores:

- Individual ball events.
- Periodic match checkpoints.
- Completed match archives.
- Commentary batches.
- Fan engagement data.

Match checkpoints are saved every 24 deliveries and at important lifecycle boundaries.

When reconstructing the current match, the application loads the latest checkpoint and reapplies subsequent persisted deliveries.

This reduces repeated full-state writes while retaining recoverability.

---

## Local Development

### Prerequisites

- Node.js
- npm
- Git
- Cloudflare account for cloud deployment and remote AI inference

Development environment tested with Node.js 26.15.1.

### Installation

Clone the repository:

```bash
git clone https://github.com/Akshitha-11-11/krikbuzz-live.git
cd krikbuzz-live
npm ci
```

### Environment Configuration

The repository includes `.env.example` as the general
environment-variable reference and `.dev.vars.example`
for Cloudflare Wrangler local development.

Copy `.dev.vars.example` to `.dev.vars` and replace the
placeholder values with locally generated secrets.

Never commit the actual `.dev.vars` or `.env` files.

Copy the example environment file:

```bash
cp .dev.vars.example .dev.vars
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the generated value in `.dev.vars`.

| Environment Variable | Required | Purpose |
|---|---|---|
| JWT_SECRET | Yes | JWT signing and verification |
| ADMIN_SETUP_SECRET | Temporary | Initial administrator provisioning |

`ADMIN_SETUP_SECRET` should only be configured during administrator provisioning.

Never commit actual environment files, passwords or secret values.

### Generate Worker Types

```bash
npx wrangler types
```

### Start the Backend

```bash
npx wrangler dev --env-file .dev.vars --port 8788 --test-scheduled
```

For Windows Git Bash:

```bash
npx.cmd wrangler dev --show-interactive-dev-session=false --env-file .dev.vars --port 8788 --test-scheduled
```

Local backend:

```text
http://127.0.0.1:8788
```

### Start the Complete Application Locally

Install dependencies and configure the required local secrets before running the application.

~~~bash
npm ci
npm run typecheck
npm run build:client
npx wrangler dev --env-file .dev.vars --port 8788 --test-scheduled
~~~

On Windows Git Bash, use npx.cmd in place of npx if necessary.

Open http://127.0.0.1:8788 to access the built application.

The Vite development server can also be used during frontend development while Wrangler runs the backend.

~~~bash
npx vite
~~~

Vite proxies API and WebSocket requests to the local backend.

Push notifications additionally require VAPID configuration. Local development secrets and private VAPID keys must not be committed to Git.

### Health Check

```bash
curl http://127.0.0.1:8788/api/health
```

Expected response:

```json
{
  "status": "ok"
}
```

### Initialize or Retrieve the Demo Match

```bash
curl http://127.0.0.1:8788/api/matches/demo
```

The match is initialized automatically when needed.

Local Durable Object data is persisted in Wrangler's local storage directory and is separate from production data.

Remote Workers AI inference may consume the same Cloudflare account allowance used by production.

Stop unnecessary local development instances when they are no longer required.

---

## Implemented API Endpoints

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| POST | `/api/auth/signup` | Public |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/provision-admin` | Setup secret required |

### Match and Simulation

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/matches` | Public |
| GET | `/api/matches/:id` | Public |
| GET | `/api/matches/:id/balls` | Public |
| POST | `/api/matches/:id/simulate` | Admin only |

### Fan Engagement and AI

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/matches/:id/predictions` | Fan only |
| GET | `/api/matches/:id/leaderboard` | Public |
| GET | `/api/matches/:id/chat` | Public |
| POST | `/api/matches/:id/chat` | Authenticated |
| POST | `/api/matches/:id/ask` | Authenticated |
| GET | `/api/matches/:id/summaries` | Public |

### Real-Time Communication

| Protocol | Endpoint | Access |
|---|---|---|
| WebSocket | `/ws` | Public |

The administrator provisioning endpoint is disabled in production after initial administrator creation.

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

### Authorization Matrix

| Operation | Public | Fan | Admin |
|---|:---:|:---:|:---:|
| View match | Yes | Yes | Yes |
| View scorecards | Yes | Yes | Yes |
| Receive WebSocket updates | Yes | Yes | Yes |
| View leaderboard | Yes | Yes | Yes |
| View chat history | Yes | Yes | Yes |
| View innings summaries | Yes | Yes | Yes |
| Submit predictions | No | Yes | No |
| Send chat messages | No | Yes | Yes |
| Ask AI questions | No | Yes | Yes |
| Manual simulation | No | No | Yes |

### Match Listing and State

`GET /api/matches`

Returns an array of available matches.

`GET /api/matches/demo`

Returns the current match state, including:

- Teams and players.
- Current innings.
- Batting and bowling scorecards.
- Match cycle.
- Global delivery sequence.
- Match status.
- Target and result information.

### Historical Ball Replay

`GET /api/matches/demo/balls?since=100`

Returns stored deliveries with sequence numbers greater than 100, ordered by sequence.

The public endpoint returns a JSON object containing the
`balls` array, as required by the challenge contract.

Example response (abridged):

```json
{
  "balls": [
    {
      "type": "ball",
      "seq": 101
    }
  ]
}
```

An empty replay returns:

```json
{
  "balls": []
}
```

The JSON object is streamed incrementally without buffering
the complete delivery history on the server.

The default response includes all available deliveries after the supplied cursor, subject to replay quota protection.

Optional pagination:

```text
GET /api/matches/demo/balls?since=100&limit=50
```

| Parameter | Description |
|---|---|
| since | Non-negative delivery sequence cursor |
| limit | Optional page size between 1 and 1,000 |

Replay response headers:

| Header | Purpose |
|---|---|
| X-Replay-Count | Number of deliveries in the response |
| X-Replay-Next-Since | Cursor for subsequent replay |
| X-Replay-Has-More | Indicates additional available deliveries |

Large REST responses are streamed in bounded batches to reduce server-side memory consumption.

Invalid cursors return HTTP 400.

A cursor beyond the latest sequence returns an empty REST replay array.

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

### Over Predictions

`POST /api/matches/demo/predictions`

Authenticated fans can predict the total runs scored in an upcoming over.

Example request:

```json
{
  "innings": 1,
  "over": 5,
  "bucket": "6-10"
}
```

Supported prediction buckets:

| Bucket | Predicted Over Total |
|---|---|
| 0-5 | Zero to five runs |
| 6-10 | Six to ten runs |
| 11+ | Eleven or more runs |

Prediction rules:

- Only authenticated fans can submit predictions.
- Predictions must refer to an eligible upcoming over.
- The first delivery locks the over.
- Wides and no-balls also trigger prediction locking.
- Only one prediction per fan, match cycle, innings and over is permitted.
- Settlement includes runs scored from extras.
- Unplayed overs are marked void.
- Prediction settlement occurs atomically with delivery persistence.

### Prediction Scoring

| Outcome | Points |
|---|---:|
| Correct bucket | 10 |
| Adjacent bucket | 3 |
| Incorrect bucket | 0 |
| Unplayed over | Void |

Example scoring matrix:

| Predicted / Actual | 0-5 | 6-10 | 11+ |
|---|---:|---:|---:|
| 0-5 | 10 | 3 | 0 |
| 6-10 | 3 | 10 | 3 |
| 11+ | 0 | 3 | 10 |

Prediction statuses:

| Status | Description |
|---|---|
| pending | Awaiting settlement |
| settled | Actual runs and points calculated |
| void | Predicted over was not played |

### Leaderboard

`GET /api/matches/demo/leaderboard`

Returns ranked users based on settled prediction points across match cycles.

Leaderboard entries include:

- User ID.
- Display name.
- Total points.
- Total settled predictions.
- Correct prediction count.
- Rank.

Ranking uses total points, correct prediction count and deterministic tie-breaking.

### Fan Chat

`POST /api/matches/demo/chat`

Example request:

```json
{
  "text": "Great batting performance!"
}
```

Authentication is required.

Messages are validated, rate-limited and moderated before persistence and WebSocket broadcasting.

```mermaid
flowchart TD
    A[Chat request] --> B[Authenticate user]
    B --> C[Validate message]
    C --> D{Rate limit available?}
    D -->|No| E[HTTP 429]
    D -->|Yes| F[AI moderation]
    F --> G{Classification}
    G -->|Abusive| H[HTTP 422]
    G -->|Unavailable| I[HTTP 503]
    G -->|Safe| J[Persist message]
    J --> K[Broadcast chat event]
    K --> L[HTTP 201]
```

| Rule | Behavior |
|---|---|
| Maximum message length | 280 characters |
| Chat rate limit | Five submissions per rolling ten seconds |
| Safe message | HTTP 201 |
| Abusive content | HTTP 422 |
| Rate-limit violation | HTTP 429 |
| Moderation unavailable | HTTP 503 |

The moderation pipeline fails closed.

Abusive messages are not persisted as accepted chat messages or broadcast to clients.

Recent messages are available through:

`GET /api/matches/demo/chat`

### Grounded Match Q&A

`POST /api/matches/demo/ask`

Example request:

```json
{
  "question": "What is the current score?"
}
```

Illustrative response:

```json
{
  "matchId": "demo",
  "cycle": 165,
  "asOfSequence": 39562,
  "answer": "Mumbai Titans are 97/4 after 8.2 overs.",
  "grounded": true,
  "source": "ai"
}
```

The response above illustrates the response structure. It is not a recorded production snapshot.

Supported question categories:

| Category | Example |
|---|---|
| Current score | What is the current score? |
| Teams | Which teams are playing? |
| Remaining deliveries | How many balls are left? |
| Target | What is the current target? |
| Innings score | What was the first innings score? |
| Batting statistics | Who is the highest scorer? |
| Bowling statistics | Who has taken the most wickets? |
| Player statistics | What is Arjun Varma's strike rate? |
| Bowling economy | What is the player's economy rate? |
| Recent delivery | What happened on the last ball? |
| Over analysis | What happened in the last over? |
| Match result | Who won the match? |

Answers are constructed from persisted match data.

The AI selects from factual answer candidates rather than generating unrestricted statistical claims.

Responses include the match ID, cycle, snapshot sequence, grounding status and answer source.

Unsupported questions are refused.

Example refusal:

```json
{
  "answer": "I cannot answer that from the available match data.",
  "grounded": false,
  "source": "fallback"
}
```

The refusal example omits snapshot metadata for brevity.

A limited deterministic fallback is available for explicitly supported questions during AI outages.

### Innings Summaries

`GET /api/matches/demo/summaries`

Optional query parameter:

```text
GET /api/matches/demo/summaries?cycle=165
```

Each completed innings creates a durable summary job.

The background processor selects three factual highlights covering relevant batting, bowling, scoring, milestones or match results.

| Status | Description |
|---|---|
| pending | Awaiting background processing |
| ready | Validated AI-selected highlights |
| fallback | Deterministically selected highlights |

Completed summaries are persisted and broadcast through WebSockets.

Historical summaries are available for innings completed after the summary feature was activated.

---

### Personal Prediction History

| Method | Endpoint | Authentication |
|---|---|---|
| GET | /api/matches/:id/predictions/me | JWT required |

Returns the authenticated user's recent prediction history, including prediction bucket, settlement state, actual runs and awarded points.

The user identity is derived from the authenticated token rather than a client-supplied user identifier.

The frontend displays statistics based on the latest returned predictions.

### Wicket Push Notifications

| Method | Endpoint | Authentication |
|---|---|---|
| GET | /api/push/public-key | Public |
| GET | /api/push/status | JWT required |
| POST | /api/push/subscribe | JWT required |
| DELETE | /api/push/subscribe | JWT required |

The user must explicitly enable notifications and grant browser permission.

The Push Durable Object manages subscriptions and bounded delivery processing. Notifications are associated with persisted wicket events.

Notification delivery is best-effort and depends on browser support, permissions, network access and the external push service.

Production VAPID configuration was verified through the public-key endpoint with HTTP 200.

---

## WebSocket Protocol

### Production Connection

```text
wss://krikbuzz-live.aksh-dev.workers.dev/ws?matchId=demo&since=0
```

### Local Connection

```text
ws://127.0.0.1:8788/ws?matchId=demo&since=0
```

### Connection Lifecycle

1. The client supplies its last processed sequence.
2. The server sends a `connected` message.
3. Missing deliveries are replayed in ascending sequence order.
4. The server sends a `replay_complete` message.
5. Subsequent deliveries are broadcast in real time.

```mermaid
sequenceDiagram
    participant C as Client
    participant W as Worker
    participant M as MatchObject
    participant DB as SQLite

    C->>W: WebSocket connection with since
    W->>M: Forward connection
    M-->>C: connected
    M->>DB: Retrieve missing deliveries
    DB-->>M: Ordered ball events
    loop Historical deliveries
        M-->>C: ball
    end
    M-->>C: replay_complete
    loop Live simulation
        M->>DB: Persist delivery
        M-->>C: ball
    end
```

### Message Types

| Type | Purpose |
|---|---|
| connected | Connection metadata and latest sequence |
| ball | Historical or live delivery |
| replay_complete | Historical replay completed |
| pong | Response to a client ping |
| commentary | Completed commentary entries |
| leaderboard_updated | Prediction settlement and ranking changes |
| chat | Newly accepted chat message |
| innings_summary | Completed innings summary |

Ball events include:

- Match ID.
- Match cycle.
- Global sequence.
- Innings.
- Over and ball position.
- Batter and bowler information.
- Delivery outcome.
- Score snapshot.
- Commentary fields.
- Timestamp.

Commentary can initially be pending and arrive later through a separate commentary event.

### Reconnection Strategy

Clients should retain their last successfully processed delivery sequence and supply it when reconnecting.

Default WebSocket replay preserves full historical replay semantics, subject to the replay quota.

An optional optimized mode is available:

```text
/ws?matchId=demo&since=100&replay=optimized
```

| Replay Mode | Behavior |
|---|---|
| full | Replay all available deliveries after the cursor, subject to budget |
| optimized | Direct replay for gaps of up to 500 deliveries |

Larger gaps in optimized mode return HTTP 409 and require REST catch-up before reconnecting.

Clients should use the current match sequence to select the appropriate catch-up strategy.

```mermaid
flowchart TD
    A[Client reconnects] --> B[Retrieve latest match state]
    B --> C[Calculate sequence gap]
    C --> D{Gap exceeds 500?}
    D -->|No| E[Optimized WebSocket replay]
    D -->|Yes| F[Paginated REST catch-up]
    F --> G[Update last processed sequence]
    G --> E
    E --> H[Receive ordered missing deliveries]
    H --> I[Resume live updates]
```

---

## AI Architecture

### Provider Abstraction

AI functionality is separated into provider interfaces and task-specific services.

| Component | Responsibility |
|---|---|
| AIProvider | Common inference interface |
| CloudflareAIProvider | Workers AI integration |
| BudgetedAIProvider | Budget enforcement |
| DurableObjectAIProvider | Internal inference communication |
| AIObject | Durable inference coordination |
| CommentaryService | Delivery commentary |
| ModerationService | Chat classification |
| AskService | Grounded Q&A |
| SummaryService | Innings highlights |

The deployed primary model is:

```text
@cf/ibm-granite/granite-4.0-h-micro
```

Alternative models were evaluated during development.

Automatic cross-model failover is not currently implemented.

### Asynchronous Commentary Pipeline

```mermaid
flowchart LR
    A[Persisted ball events] --> B[Extract delivery facts]
    B --> C[Construct factual alternatives]
    C --> D[Reserve AI budget]
    D --> E[Workers AI selection]
    E --> F{Valid selection?}
    F -->|Yes| G[AI-selected commentary]
    F -->|No| H[Deterministic fallback]
    G --> I[Persist commentary batch]
    H --> I
    I --> J[Broadcast commentary]
```

| Configuration | Value |
|---|---|
| Maximum commentary batch size | 8 deliveries |
| Normal background scheduling interval | 22,400 ms |
| Maximum commentary wait threshold | 25,000 ms |
| Maximum commentary storage length | 280 characters |
| AI request timeout | 10,000 ms |

Partial batches may be processed when sufficiently old or when an innings completes.

The maximum wait threshold is a processing condition, not a guaranteed end-to-end commentary latency.

The deployed implementation uses AI selection among factual server-generated alternatives.

This approach reduces fabricated cricket statistics and observed inference consumption.

Invalid selections or unavailable inference trigger deterministic fallback.

### Commentary Recovery

Existing production history is not submitted to AI for complete historical regeneration.

A durable recovery cursor identifies older deliveries that should receive deterministic historical fallback.

Excessive backlog can be skipped through this cursor to recover processing toward recent events.

This prevents historical catch-up from consuming the entire daily inference budget.

### AI Model Evaluation

An eight-delivery benchmark compared unrestricted generation against constrained alternative selection.

| Metric | Unrestricted Generation | Constrained Selection |
|---|---:|---:|
| Deliveries evaluated | 8 | 8 |
| Accepted commentary lines | 0 | 8 |
| Inference duration | 3,661 ms | 1,199 ms |
| Observed neuron consumption | 1.7144 | 0.9001 |
| Acceptance rate in this test | 0% | 100% |

```mermaid
xychart-beta
    title "Observed Commentary Inference Duration"
    x-axis ["Generation", "Selection"]
    y-axis "Milliseconds" 0 --> 4000
    bar [3661, 1199]
```

The unrestricted generation output failed the strict acceptance validator.

The original raw output was not retained, so rejection cannot specifically be attributed to hallucination.

Constrained selection was chosen for predictable factual output and lower observed resource consumption.

These are limited benchmark observations, not statistically representative model guarantees.

### Grounded Q&A Pipeline

```mermaid
flowchart TD
    A[User question] --> B[Authenticate and rate-limit]
    B --> C[Retrieve authoritative match snapshot]
    C --> D[Calculate factual statistics]
    D --> E[Construct answer candidates]
    E --> F[Filter relevant candidates]
    F --> G{Supported question?}
    G -->|No| H[Refuse unsupported question]
    G -->|Yes| I[AI selects candidate ID]
    I --> J{Valid selection?}
    J -->|Yes| K[Return canonical answer]
    J -->|No| L[Refusal or limited fallback]
```

The model cannot directly supply arbitrary statistical prose as the API answer.

Deterministic functions calculate the statistics and construct the canonical answers.

A valid factual candidate can still be semantically irrelevant if the relevance filter or model selection is incorrect.

### Innings Summary Pipeline

Completed innings create durable summary jobs within the match persistence transaction.

The summary processor constructs factual candidates from:

- Final innings score.
- Run rate.
- Leading batting performances.
- Leading bowling performances.
- Boundaries.
- Milestones.
- Chase target.
- Final match result.

The model selects three candidate identifiers.

The server validates candidate membership, category diversity and final-result requirements.

Completed summaries are persisted and broadcast.

Summary completion is idempotent. Background inference itself is not guaranteed to execute exactly once.

### AI Failure Handling

| Failure | Application Behavior |
|---|---|
| Commentary inference unavailable | Factual fallback |
| Invalid commentary selection | Factual fallback |
| Summary inference unavailable | Factual fallback |
| Invalid summary selection | Factual fallback |
| Moderation unavailable | HTTP 503 |
| Unsupported Q&A question | Refusal |
| Q&A inference unavailable | Limited fallback or unavailable response |
| AI budget exhausted | Task-specific fallback behavior |

Live cricket scoring does not wait for AI inference.

---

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

### Fan Engagement Rate Limits

| Operation | Limit | Strategy |
|---|---|---|
| Chat submissions | 5 per 10 seconds | Sliding window |
| AI questions | 5 per 10 seconds | Sliding window |

Chat and Q&A use separate per-user rate-limit namespaces.

Rate limiting occurs before inference to protect the AI resource budget.

### Replay Quota Protection

Historical REST and WebSocket replay share a global daily reservation budget.

| Configuration | Value |
|---|---:|
| Estimated daily replay read budget | 2,000,000 rows |
| Estimated read multiplier | 2 rows per delivery |
| Minimum nonempty replay reservation | 1,000 rows |
| Maximum optional REST page size | 1,000 deliveries |
| Optimized WebSocket catch-up limit | 500 deliveries |

Reservations are not refunded when clients disconnect.

Exhausted replay budgets return HTTP 429.

Live delivery generation does not depend on the replay budget.

The budget is an application-level estimate, not a direct measurement of Cloudflare billing.

Large historical replays can be rejected when insufficient budget remains.

Clients should prefer current state snapshots, recent history and incremental catch-up.

### AI Budget Management

The application maintains a configured daily budget of 8,000 neurons against a configured provider allowance of 10,000 neurons.

```mermaid
pie showData
    title Daily AI Neuron Allocation
    "Commentary" : 4000
    "Moderation" : 1500
    "Match Q&A" : 2000
    "Innings summaries" : 500
    "Safety reserve" : 2000
```

| Task | Daily Budget | Share of Configured Allowance |
|---|---:|---:|
| Commentary | 4,000 | 40% |
| Moderation | 1,500 | 15% |
| Match Q&A | 2,000 | 20% |
| Innings summaries | 500 | 5% |
| Application total | 8,000 | 80% |
| Safety reserve | 2,000 | 20% |
| Configured provider allowance | 10,000 | 100% |

### AI Reservation and Reconciliation

| Task | Initial Reservation |
|---|---:|
| Commentary | 2 neurons |
| Moderation | 2 neurons |
| Match Q&A | 5 neurons |
| Innings summaries | 4 neurons |

Before inference, the AIObject atomically reserves the estimated task allowance.

After inference, the reservation is reconciled against reported usage.

Unknown usage is conservatively charged at the reserved amount.

Reservations and usage records are stored durably.

Daily accounting uses UTC day boundaries.

The application budget is an internal protection mechanism, not a guarantee of provider quota availability.

---

## Testing

### Testing Strategy

| Testing Type | Purpose | Status |
|---|---|---|
| Unit testing | Individual functions and business rules | Implemented |
| Validation testing | Input constraints and invalid requests | Implemented |
| Database testing | Persistence and query correctness | Implemented |
| Transaction testing | Atomicity and rollback | Implemented |
| Integration testing | Interaction between application modules | Implemented |
| API testing | HTTP endpoints and response behavior | Implemented |
| Authorization testing | Fan and admin access restrictions | Implemented |
| Regression testing | Existing functionality after changes | Implemented |
| WebSocket load testing | Concurrent live delivery | Implemented |
| Replay testing | Historical ordering and recovery | Implemented |
| Failure-path testing | Invalid responses and unavailable services | Implemented |
| Production smoke testing | Deployed application verification | Implemented |
| Browser end-to-end testing | Complete frontend workflows | Planned |
| Accessibility testing | Accessible frontend interaction | Planned |

### Type Checking and Automated Tests

```bash
npm run typecheck
npm test
```

The automated suite covers:

- Authentication.
- Authorization.
- Rate limiting.
- Cricket scoring.
- Simulation probabilities.
- Match lifecycle.
- SQLite persistence.
- Checkpoint recovery.
- Commentary storage.
- Replay budget protection.
- AI provider response normalization.
- AI usage reservation and reconciliation.
- Prediction scoring and settlement.
- Chat validation and rate limiting.
- Q&A relevance and grounding.
- Innings summary generation and persistence.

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
node tests/predictions-integration.mjs
node tests/chat-integration.mjs
node tests/ask-integration.mjs
node tests/summary-integration.mjs
node tests/summary-websocket.mjs
```

The WebSocket catch-up test requires more than 500 stored deliveries.

The REST streaming test requires more than 1,000 stored deliveries to verify multi-batch replay.

The match restart and summary WebSocket tests may wait for natural lifecycle transitions.

### Production Smoke Tests

```bash
node tests/auth-production.mjs
node tests/rate-limit-production.mjs
```

### Production Integration Tests

The environment-independent integration scripts support the `BASE_URL` environment variable.

```bash
export BASE_URL="https://krikbuzz-live.aksh-dev.workers.dev"

node tests/predictions-integration.mjs
node tests/ask-integration.mjs
node tests/chat-integration.mjs
node tests/websocket-load.mjs
node tests/websocket-catchup.mjs
node tests/replay-stream.mjs
```

Alternatively, specify the environment for each command:

```bash
BASE_URL=https://krikbuzz-live.aksh-dev.workers.dev node tests/websocket-load.mjs
```

Production administrator authorization test:

```bash
node --env-file=.env.admin-test.local tests/admin-production.mjs
```

The administrator test requires an ignored local environment file containing `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Remove temporary credential files after testing.

Production integration tests may create test fan accounts, predictions and accepted chat messages.

The administrator test also generates one additional delivery.

Run production tests intentionally, not continuously.

### Day 1 Verification — December 23, 2026

| Verification | Result |
|---|---|
| Automated unit and storage tests | 67 passed |
| Local authentication integration | 11 checks passed |
| Local HTTP rate limiting | 12 checks passed |
| Production authentication | 6 checks passed |
| Production login throttling | Verified |
| Production administrator creation | Verified |
| Production administrator login | Verified |
| Administrator provisioning disabled | Verified |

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

### Day 2 Production WebSocket Benchmark

Measured on December 24, 2026.

| Metric | Result |
|---|---:|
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

### Day 2 Production REST Streaming Benchmark

| Metric | Result |
|---|---|
| Complete historical replay | 1,123 deliveries |
| Incremental decoding | 1,124 deliveries |
| Observed HTTP chunks | 34 |
| Cursor continuity | Passed |
| Stream cancellation | Passed |
| Total checks | 9/9 passed |

HTTP chunk boundaries are transport-dependent and are not part of the API contract.

### Day 3 Verification — December 25–26, 2026

Day 3 development continued past midnight IST.

The AI and fan engagement backend was implemented, tested and deployed to the existing production Worker.

#### Automated Verification

| Metric | Result |
|---|---:|
| Test files | 64 |
| Tests passed | 2,056 |
| Failed tests | 0 |
| Regression duration | 12.56 seconds |
| TypeScript compilation | Passed |

#### Integration Verification

| Test | Environment | Result |
|---|---|---|
| Prediction integration | Local | 8/8 |
| Grounded Q&A | Production | 10/10 |
| Chat and moderation | Production | 12/12 |
| Admin authorization | Local | 6/6 |
| Innings summary integration | Local | 14/14 |
| Innings summary WebSocket | Local | 5/5 |
| WebSocket catch-up | Production | 7/7 |
| REST streaming replay | Production | 9/9 |

#### Production Deployment

| Metric | Result |
|---|---:|
| Uncompressed bundle | 1,084.87 KiB |
| Compressed bundle | 188.40 KiB |
| Worker startup | 70 ms |
| Upload duration | 5.46 seconds |
| Trigger deployment | 2.74 seconds |

#### Production State Continuity

| Measurement | Before Deployment | After Deployment |
|---|---:|---:|
| Match cycle | 165 | 165 |
| Global sequence | 39,505 | 39,562 |

The deployment preserved the existing production match state.

Historical replay remained accessible after deployment.

#### Day 3 Production WebSocket Benchmark

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Live deliveries per client | 10 |
| Expected messages | 500 |
| Received messages | 500 |
| Delivery success rate | 100% |
| Maximum observed latency | 346 ms |
| Missing messages | 0 |
| Duplicate messages | 0 |
| Sequence errors | 0 |
| Within one-second requirement | Yes |

Latency is measured using the server event timestamp and client receipt time.

Clock differences may affect the reported value.

#### Day 3 Production Historical Replay

| Metric | Result |
|---|---|
| Initial match sequence | 39,840 |
| Complete historical replay | 39,841 deliveries |
| Incrementally decoded deliveries | 39,842 |
| Observed HTTP chunks | 1,497 |
| Multi-batch replay | Passed |
| Nonzero cursor replay | Passed |
| Replay response headers | Passed |
| Commentary field preservation | Passed |
| Invalid cursor handling | Passed |
| Future cursor handling | Passed |
| Stream cancellation | Passed |
| REST-to-WebSocket catch-up | Passed |

The replay sequence increased during testing because production simulation remained active.

#### AI Summary Verification

A real Workers AI summary was generated locally using Granite 4.0 H Micro.

| Metric | Result |
|---|---|
| Summary status | ready |
| Highlights returned | 3 |
| Observed summary delay | 21,189 ms |
| Match snapshot consistency | Passed |
| WebSocket delivery | Passed |
| Persisted summary equality | Passed |

The observed delay is not a guaranteed maximum latency.

Production prediction verification and recent production commentary counts are not included as confirmed results because their final outputs have not yet been recorded.

### Final Integrated Application Verification

The final recorded automated regression run completed successfully.

| Verification | Result |
|---|---:|
| Test files | 65/65 |
| Automated tests | 2,076/2,076 |
| Failures | 0 |
| Duration | 10.46 seconds |
| Prediction history integration | 8/8 |
| Production health endpoint | HTTP 200 |
| Production VAPID public-key endpoint | HTTP 200 |

#### Final Production WebSocket Benchmark

| Metric | Result |
|---|---:|
| Concurrent clients | 50 |
| Live deliveries observed | 10 |
| Expected messages | 500 |
| Received messages | 500 |
| Delivery success | 100% |
| Maximum observed latency | 838 ms |
| Within one second | Yes |
| Sequence errors | 0 |
| Duplicate messages | 0 |

~~~text
Message delivery verification

Expected   [####################] 500
Received   [####################] 500

Delivery success: 100%
~~~

#### Performance History

| Benchmark | Concurrent Clients | Messages | Maximum Latency |
|---|---:|---:|---:|
| Day 2 | 50 | 500/500 | 372 ms |
| Day 3 | 50 | 500/500 | 346 ms |
| Final integrated deployment | 50 | 500/500 | 838 ms |

The benchmark results demonstrate ordered delivery during short controlled tests. Variation in latency is expected in a deployed serverless environment.

#### Browser Verification

The production screen recording demonstrates incognito access, live score progression, automatic match cycling, fan authentication, prediction submission, personal prediction history, AI-assisted text commentary, grounded answers, Fan Pulse and connection recovery.

The developer also confirmed local audio playback and desktop wicket notification delivery.

Frontend review identified duplicated components and a duplicate realtime hook invocation. The dashboard was subsequently corrected to render one sidebar, one scoreboard and one realtime hook. Navigation was adjusted to reduce unnecessary scrolling.

Full automated browser coverage, comprehensive accessibility auditing, cross-browser voice behavior and actual production background notification delivery remain additional verification areas.

The historical charts below retain earlier development measurements.

### Automated Test Growth

```mermaid
xychart-beta
    title "Automated Tests Across Development Days"
    x-axis ["Day 1", "Day 2", "Day 3"]
    y-axis "Tests Passed" 0 --> 2200
    bar [67, 1382, 2056]
```

| Day | Automated Tests Passed |
|---|---:|
| Day 1 | 67 |
| Day 2 | 1,382 |
| Day 3 | 2,056 |

### Production Performance Comparison

```mermaid
xychart-beta
    title "Maximum Observed WebSocket Delivery Latency"
    x-axis ["Day 2", "Day 3", "Challenge Limit"]
    y-axis "Milliseconds" 0 --> 1000
    bar [372, 346, 1000]
```

| Metric | Day 2 | Day 3 |
|---|---:|---:|
| Concurrent clients | 50 | 50 |
| Expected messages | 500 | 500 |
| Received messages | 500 | 500 |
| Delivery success rate | 100% | 100% |
| Maximum observed latency | 372 ms | 346 ms |
| Missing messages | 0 | 0 |
| Sequence errors | 0 | 0 |
| Duplicate messages | 0 | 0 |
| Incrementally decoded replay deliveries | 1,124 | 39,842 |

Day 3's observed maximum latency was 65.4% below the one-second challenge requirement.

These are separate controlled tests and do not establish a general performance improvement.

They demonstrate that the tested workload continued to meet the delivery requirement after AI and fan engagement integration.

### Historical Replay Growth

```mermaid
xychart-beta
    title "Historical Deliveries Decoded During Streaming Tests"
    x-axis ["Day 2", "Day 3"]
    y-axis "Deliveries" 0 --> 42000
    bar [1124, 39842]
```

The production replay tests demonstrate bounded server-side processing across growing historical datasets.

They do not establish unlimited replay capacity.

### Scalability Verification

| Workload | Status |
|---|---|
| 50 concurrent WebSocket clients | Verified in production |
| 500 consecutive expected messages | Verified in production |
| Historical replay of approximately 39,800 deliveries | Verified in production |
| 100,000 concurrent users | Proposed architecture only |

The 100,000-client architecture is documented separately in [ARCHITECTURE.md](ARCHITECTURE.md).

It has not been deployed or load-tested at that scale.

---

## Production Resource Monitoring

Initial production metrics were inspected on December 24, 2026, after approximately one hour of deployment activity.

The dashboard time range was 24 hours, but the deployment had not been active for the full period.

### Worker Metrics

| Metric | Observed Value |
|---|---|
| Invocations | 189 |
| Reported error rate | 0.0% |
| CPU time P99 | 6.6 ms |
| Request duration | 760 ms |
| Startup time | 54 ms |

### Match Durable Object Metrics

| Metric | Observed Value |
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

These are initial Day 2 observations, not current Day 3 totals.

### Error Investigation

The Durable Object dashboard reported 58 client disconnections.

| Error Category | Reported Count |
|---|---:|
| Client disconnections | 58 |
| CPU limit errors | 0 |
| Memory limit errors | 0 |
| Internal errors | 0 |

The disconnections are consistent with WebSocket load testing, replay testing and stream cancellation.

Individual disconnections were not correlated with invocation-level logs.

### Free-Tier Strategy

The backend is designed to minimize recurring infrastructure consumption through:

| Optimization | Purpose |
|---|---|
| SQLite-backed Durable Objects | Integrated durable persistence |
| Event-based simulation | Avoid continuous polling loops |
| WebSocket hibernation | Reduce idle connection overhead |
| State checkpoints | Reduce repeated full-state writes |
| Removal of unnecessary indexes | Reduce write amplification |
| Batched commentary persistence | Reduce per-delivery commentary writes |
| Bounded REST streaming | Reduce server-side memory pressure |
| Replay reservation budget | Protect historical read capacity |
| AI budget reservation | Limit inference consumption |
| AI usage reconciliation | Account for reported inference usage |
| Historical commentary recovery | Avoid expensive historical regeneration |
| WITHOUT ROWID AI tables | Reduce unnecessary index duplication |
| Cron watchdog | Recover missing background alarms |

### Estimated Daily Simulation Volume

At a nominal delivery interval of 2.8 seconds:

| Metric | Estimated Daily Volume |
|---|---:|
| Cricket deliveries | 30,857 |
| Full commentary batches | 3,857 |
| Simulation alarm executions | Approximately 30,857 |
| AI background scheduling intervals | Approximately 3,857 |

Actual volume depends on scheduling delays, lifecycle transitions, retries and platform availability.

### Day 3 Estimated Write Consumption

| Metric | Estimated Value |
|---|---:|
| Assumed daily write allowance | 100,000 |
| Revised estimated logical writes | 88,148 |
| Estimated remaining headroom | 11,852 |
| Estimated utilization | 88.15% |

```mermaid
pie showData
    title Estimated Daily Logical Write Allocation
    "Estimated logical writes" : 88148
    "Estimated headroom" : 11852
```

The revised estimate includes simulation, alarms, checkpoints, commentary, AI accounting and replay reservations.

The replay reservation minimum was increased from 200 to 1,000 estimated rows to reduce repeated reservation write overhead.

AI accounting tables use WITHOUT ROWID in their new schema.

The estimate does not fully account for:

- Secondary index amplification.
- Interactive fan traffic.
- Prediction settlement writes.
- Chat persistence.
- Partial commentary batches.
- Retries.
- Cleanup operations.
- All platform accounting behavior.

Logical application writes are not necessarily equivalent to billable SQLite row writes.

### Resource Monitoring Status

| Resource | Verification Status |
|---|---|
| Worker request consumption | Initial measurements available |
| Durable Object requests | Initial measurements available |
| SQLite reads | Initial measurements available |
| SQLite writes | Initial measurements and estimates available |
| Database storage | Initial measurements available |
| AI inference consumption | Limited local measurements available |
| Full-day production AI consumption | Pending |
| Full 24-hour production resource baseline | Pending |
| Continuous operation through January 31 | Deployment objective |

Initial production measurements are encouraging, but they do not constitute a complete 24-hour usage baseline.

Continuous free-tier operation remains an objective, not a verified uptime or cost guarantee.

---

## Security

### Implemented Security Controls

| Control | Implementation |
|---|---|
| Password hashing | Salted PBKDF2-SHA256 |
| Password salt | Cryptographically generated |
| JWT signing | HS256 |
| JWT expiration | 24 hours |
| Role-based authorization | Fan and admin roles |
| Request validation | Strict Zod schemas |
| Authentication throttling | Durable fixed-window counters |
| Chat throttling | Sliding-window rate limiting |
| Q&A throttling | Separate sliding-window namespace |
| SQL injection protection | Parameterized SQL queries |
| Sensitive response caching | Disabled |
| Administrator provisioning | Temporary setup secret |
| Administrator uniqueness | Database constraint |
| Manual simulation | Administrator-only authorization |
| Chat abuse prevention | AI moderation before persistence |
| AI response validation | Candidate membership validation |
| Replay abuse protection | Global daily reservation budget |
| AI resource protection | Durable task-level budgets |

### Secret Management

- Production secrets are managed through Cloudflare.
- Actual environment files are excluded from version control.
- Temporary administrator provisioning secrets are removed after setup.
- Temporary credential files are excluded from Git.
- Local inspection JSON files and logs are ignored.
- Production administrator credentials are not stored in repository documentation.
- AI prompts and raw sensitive user inputs are not intentionally included in structured inference logs.

### Security Trade-offs

PBKDF2 currently uses 100,000 iterations, below commonly recommended PBKDF2-SHA256 work factors.

JWT revocation and password recovery are not implemented.

Authentication uses a centralized User Durable Object.

Fixed-window authentication limits may permit bursts at window boundaries.

AI moderation can produce incorrect classifications and is not a complete substitute for human moderation.

---

## Deployment

The full-stack application is hosted on Cloudflare Workers using static frontend assets, SQLite-backed Durable Objects, Workers AI and scheduled triggers.

### Build and Deploy

~~~bash
npm run typecheck
npm test
npm run build:client
npx wrangler deploy
~~~

Windows Git Bash:

~~~bash
npx.cmd wrangler deploy
~~~

Configure the production JWT secret separately:

~~~bash
npx wrangler secret put JWT_SECRET
~~~

Optional push notification configuration requires these Worker secrets:

- VAPID_SUBJECT
- VAPID_PUBLIC_KEY
- VAPID_PRIVATE_KEY

Use the included push key generation script and Wrangler secret management. Do not publish actual secret values.

| Component | Deployment Status |
|---|---|
| React frontend and static assets | Deployed |
| Hono Worker | Deployed |
| MatchObject | Deployed |
| UserObject | Deployed |
| AIObject | Deployed |
| PushObject | Deployed |
| SQLite persistence | Deployed |
| Workers AI binding | Deployed |
| Simulation alarms | Deployed |
| Background AI processing | Deployed |
| Minute-based cron watchdog | Deployed |
| VAPID secret configuration | Configured |

Durable Object migrations were additive, preserving existing match history and persistent state.

### Deployment Verification

~~~bash
curl https://krikbuzz-live.aksh-dev.workers.dev/api/health
~~~

~~~bash
curl https://krikbuzz-live.aksh-dev.workers.dev/api/matches/demo
~~~

~~~bash
curl https://krikbuzz-live.aksh-dev.workers.dev/api/push/public-key
~~~

Production monitoring:

~~~bash
npx wrangler tail krikbuzz-live
~~~

The application is intended to remain accessible through January 31, 2027, subject to Cloudflare availability and free-tier resource limits.

---

## Test Accounts

| Role | Access |
|---|---|
| Fan | Register and sign in through the frontend |
| Administrator | Restricted provisioned account |
| Evaluator | Fan registration or separately provided administrator access |

The public application can be explored without signing in. Authentication is required for restricted fan interactions.

Production administrator credentials must be shared privately through an authorized evaluation channel if required.

### Fan Access

Evaluators can create a fan account directly through
the Sign Up interface and subsequently sign in with
the same credentials.

No administrator approval is required for normal
fan registration.

Public match information, live scores and commentary
can be viewed without authentication.

### Administrator Access

Administrator accounts are provisioned separately
and protected by server-side role enforcement.

Production administrator credentials are not published
in the repository.

Administrator evaluation access can be provided
through a private authorized channel if required

---

## Known Limitations

### Application Limitations

- One continuously cycling simulated T20 match.
- Simplified cricket rules.
- No Super Over for tied matches.
- Offline mode displays saved information rather than live updates.
- Voice recognition and speech synthesis depend on browser and operating-system support.
- Background push delivery is best-effort and permission-dependent.
- Fan Pulse measures match activity rather than audience sentiment.
- While You Were Away depends on locally retained visit information.

### AI Limitations

- Commentary uses AI selection among factually valid alternatives rather than unrestricted prose generation.
- Challenge acceptance of this interpretation of AI-generated commentary is not established.
- Grounded Q&A supports a bounded set of match-related questions.
- Grounding reduces factual errors but does not eliminate semantic selection errors.
- Last-over analysis requires sufficient delivery history.
- Commentary and summaries are asynchronous.
- Quota exhaustion may trigger deterministic fallback.
- Chat moderation fails closed when inference is unavailable.
- Automatic cross-model failover is not implemented.
- Historical innings summaries are not backfilled before activation.
- Background inference is not guaranteed to execute exactly once.

### Security Limitations

- JWT revocation and password recovery are not implemented.
- Authentication is coordinated through a centralized User Durable Object.
- Fixed-window authentication rate limits may permit boundary bursts.
- PBKDF2 uses a work factor of 100,000 iterations, which warrants further production security review.

### Infrastructure Limitations

- Replay budgets are global rather than per client.
- Large historical replay requests may exhaust their daily allocation.
- Clients using response.json() accumulate a complete streamed response in memory.
- Long-term storage growth requires monitoring.
- The delivery interval is a scheduling target, not an uptime guarantee.
- Sustained 24-hour resource consumption has not been fully verified.
- Free-tier operation throughout the evaluation period is an objective, not a guarantee.

### Testing and Scalability Limitations

- Simultaneous prediction-submission stress testing remains outstanding.
- Full automated browser and accessibility coverage remains outstanding.
- Actual production background push delivery requires further confirmation.
- Mocked AI tests do not establish real-model accuracy.
- The 100,000-client architecture is a proposed scaling strategy, not a measured deployment.
- Controlled 50-client tests do not establish sustained production capacity.
- Redis-backed multi-instance fan-out is not implemented.

---

## Documentation

| Document | Description |
|---|---|
| [README.md](README.md) | Project overview, setup, APIs and verification |
| [ARCHITECTURE.md](ARCHITECTURE.md) | System architecture, database design, scalability and trade-offs |
| [AI_USAGE.md](AI_USAGE.md) | AI-assisted development, decisions, debugging and human verification |

---

## Development Philosophy

Krikbuzz Live prioritizes:

- Correctness before presentation.
- Durable state before transient broadcasting.
- Real-time reliability before unnecessary infrastructure complexity.
- Factual AI output before unrestricted generation.
- Measured verification before performance claims.
- Transparent architectural trade-offs.
- Cost-aware deployment.
- Incremental development and genuine version history.

The backend is implemented and deployed.

Frontend integration, additional user experience features and final submission verification are the next development milestones.
## Final Contract Compatibility Verification

The public ball history endpoint was updated to return the
required object containing a balls array while preserving
incremental streaming and cancellation.

| Verification | Result |
|---|---:|
| Automated tests | 2,084/2,084 |
| Automated test files | 66/66 |
| Test duration | 15.81 seconds |
| API response wrapper tests | 8/8 |
| Local REST streaming integration | 9/9 |
| Local WebSocket catch-up integration | 7/7 |
| Production ball history response | HTTP 200 |
| Required balls array | Verified |
| Historical replay continuity | Verified |

The change affects the public REST response format only.
The cricket engine, persisted events and WebSocket message
protocol remain unchanged.