
# Krikbuzz Live — System Architecture

## 1. Architecture Overview

Krikbuzz Live follows a modular, event-driven,
serverless architecture.

The system uses Cloudflare Workers for API routing
and Durable Objects for stateful operations.

The architecture is designed to support real-time
cricket updates, persistent match state, fan engagement
and AI-powered features without maintaining a
traditional application server.

## 2. Current Architecture — Day 1

```mermaid
flowchart TD
    Client[Client / API Consumer]
    Worker[Cloudflare Worker - Hono]
    Validation[Zod Validation]
    Auth[Authentication Middleware]
    RateLimit[Rate Limiting Middleware]
    Users[User Durable Object]
    DB[(SQLite)]
    JWT[JWT Generation and Verification]
    Match[Match Durable Object - Placeholder]

    Client -->|HTTPS| Worker
    Worker --> Validation
    Worker --> Auth
    Worker --> RateLimit
    RateLimit --> Users
    Worker --> Users
    Users --> DB
    Worker --> JWT
    Worker -.-> Match
```

Implemented components:

- HTTP API routing
- User registration and login
- Password hashing and verification
- JWT generation and verification
- Role-based authorization middleware
- Persistent authentication rate limiting
- SQLite user storage
- Secure administrator provisioning

The Match Durable Object currently exists as a
placeholder for subsequent implementation.

## 3. Target Architecture

The following diagram represents the planned final
architecture, not the current implementation.

```mermaid
flowchart TD
    Fan[Fan Browser]
    Admin[Admin Browser]
    UI[React Frontend]
    API[Cloudflare Worker - Hono]
    Users[User Durable Object]
    Match[Match Durable Object]
    UserDB[(User SQLite)]
    MatchDB[(Match SQLite)]
    Engine[Cricket Simulation Engine]
    Alarm[Durable Object Alarm]
    WS[WebSocket Connections]
    AI[Workers AI]
    Cache[IndexedDB and Service Worker]

    Fan --> UI
    Admin --> UI
    UI -->|HTTPS REST| API
    UI <-->|WebSocket| WS
    UI <--> Cache
    API --> Users
    API --> Match
    Users --> UserDB
    Match --> MatchDB
    Alarm --> Engine
    Engine --> Match
    Match --> WS
    Match --> AI
    API --> AI
```

## 4. Technology Decisions

| Layer | Technology | Reason |
| --- | --- | --- |
| Frontend | React and TypeScript | Component-based typed UI |
| Styling | Tailwind CSS | Responsive development |
| State | Zustand | Lightweight client state |
| Backend | Hono | Lightweight HTTP routing |
| Runtime | Cloudflare Workers | Serverless edge execution |
| Stateful services | Durable Objects | Coordinated persistent state |
| Database | SQLite | Integrated persistent storage |
| Real-time | Native WebSockets | Bidirectional communication |
| Scheduling | Durable Object alarms | Server-side simulation |
| Validation | Zod | Runtime input validation |
| Authentication | JWT and Web Crypto | Stateless token verification |
| AI | Workers AI | Integrated inference |
| Testing | Vitest and Playwright | Unit and browser testing |
| Deployment | Wrangler | Cloudflare deployment tooling |

Frontend, match simulation, WebSocket and production
AI components are planned as of Day 1.

## 5. Backend Module Structure

```text
src/server/
├── index.ts
├── db/
├── middleware/
├── objects/
├── routes/
├── services/
├── types/
├── utils/
└── validation/

tests/
scripts/
```

### Responsibilities

- routes: HTTP endpoint definitions.
- middleware: Authentication, authorization and rate limits.
- objects: Stateful Durable Object services.
- db: Database schemas and persistence logic.
- services: Reusable business logic.
- validation: Runtime input schemas.
- utils: Cryptographic and utility functions.
- types: Shared TypeScript contracts.
- tests: Automated and integration verification.
- scripts: Administrative development utilities.

## 6. Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant W as Worker
    participant U as User Durable Object
    participant D as SQLite

    C->>W: POST /api/auth/login
    W->>U: Check IP rate limit
    U->>D: Read and update counter
    U-->>W: Rate limit result
    W->>W: Validate request
    W->>U: Authenticate user
    U->>D: Check account limit and retrieve user
    U->>U: Verify password
    U-->>W: Public user information
    W->>W: Sign JWT
    W-->>C: Token and user
```

Passwords are never returned in API responses.

Protected routes verify the JWT signature, expiration
and role before allowing access.

## 7. Authorization Model

| Operation | Fan | Admin | Status |
| --- | --- | --- | --- |
| Login | Yes | Yes | Implemented |
| View matches | Yes | Yes | Planned |
| View leaderboard | Yes | Yes | Planned |
| Submit prediction | Yes | No | Planned |
| Send chat message | Yes | Yes | Planned |
| Ask cricket questions | Yes | Yes | Planned |
| Control simulation | No | Yes | Planned |

Public access to match scores and leaderboards is
planned without requiring authentication.

Role enforcement middleware is implemented and tested.
Match-specific authorization remains to be integrated.

## 8. Current Database Model

### Users

| Field | Type | Description |
| --- | --- | --- |
| id | TEXT | Unique user identifier |
| name | TEXT | Display name |
| email | TEXT | Unique normalized email |
| password_hash | TEXT | Derived password hash |
| password_salt | TEXT | Random password salt |
| password_iterations | INTEGER | Hashing work factor |
| role | TEXT | fan or admin |
| created_at | INTEGER | Creation timestamp |

Constraints:

- Unique user ID.
- Unique normalized email.
- Role restricted to fan or admin.
- Positive password iteration count.
- Partial unique index allowing only one administrator.

### Authentication Rate Limits

| Field | Type | Description |
| --- | --- | --- |
| key | TEXT | Operation and hashed client identifier |
| window_start | INTEGER | Fixed-window start time |
| request_count | INTEGER | Number of accepted attempts |

Expired rate-limit records are periodically cleaned
during incoming traffic.

## 9. Planned Match Data Model

The following entities are proposed and may change
during implementation.

```mermaid
erDiagram
    MATCHES ||--o{ INNINGS : contains
    INNINGS ||--o{ BALL_EVENTS : records
    MATCHES ||--o{ PREDICTIONS : receives
    USERS ||--o{ PREDICTIONS : submits
    MATCHES ||--o{ CHAT_MESSAGES : contains
    USERS ||--o{ CHAT_MESSAGES : sends
    MATCHES ||--o{ LEADERBOARD : maintains
    USERS ||--o{ LEADERBOARD : earns
```

### Proposed entities

| Entity | Purpose |
| --- | --- |
| Matches | Match metadata and current state |
| Innings | Batting and bowling state |
| Ball events | Ordered delivery history |
| Predictions | Fan over predictions |
| Leaderboard | Accumulated prediction points |
| Chat messages | Moderated conversation |
| AI commentary | Generated delivery commentary |

The diagram describes logical relationships.

User and match records reside in separate Durable
Objects, so cross-object relationships are enforced
by application logic rather than SQLite foreign keys.

## 10. Planned Cricket Simulation

The demo match will use a server-side simulation engine
scheduled through Durable Object alarms.

Target delivery interval: approximately 2.8 seconds.

The simulation will maintain:

- Current innings.
- Batting and bowling teams.
- Legal delivery count.
- Runs and extras.
- Wickets.
- Over progression.
- Match result.
- Monotonically increasing event sequence.

Match state and delivery events will be persisted
before broadcasting updates.

The demo is intended to restart automatically after
completion while preserving ordered event identifiers.

Continuous operation and recovery behavior require
production verification.

## 11. Planned Real-Time Communication

Each match will have an authoritative Durable Object.

Clients connect using:

    /ws?matchId=<id>&since=<seq>

Each delivery event includes a sequence number.

The client stores the latest processed sequence and
uses it during reconnection.

Missed events can also be retrieved through:

    GET /api/matches/:id/balls?since=<seq>

The implementation will prevent duplicate rendering
and preserve event order during replay.

WebSocket hibernation will be evaluated to reduce
idle execution costs.

## 12. Planned Prediction Engine

Fans predict the total runs scored in an upcoming over.

Prediction buckets:

- 0-5 runs
- 6-10 runs
- 11+ runs

Rules:

- One prediction per fan per innings and over.
- Predictions lock when the over begins.
- Correct prediction earns 10 points.
- Adjacent bucket earns 3 points.
- Other predictions earn 0 points.

Prediction settlement must be idempotent to prevent
duplicate point awards.

The leaderboard will reflect settled prediction scores.

## 13. Planned AI Architecture

Workers AI is the intended primary inference service.

AI responsibilities:

- Generate factual ball commentary.
- Detect abusive chat messages.
- Answer questions grounded in stored match data.
- Generate innings summaries and highlights.

AI processing must not block the delivery simulation.

Commentary generation may use asynchronous batching
to reduce inference overhead and quota consumption.

Generated content will be validated against match facts.

The question assistant must refuse unsupported claims
rather than invent match information.

A factual non-AI fallback may be used during inference
failure and will be distinguished from AI commentary.

The final model selection and batching strategy remain
subject to accuracy, latency and quota testing.

## 14. Scalability Strategy

### Initial implementation

One authoritative Match Durable Object per match
maintains consistent state and ordered events.

This simplifies synchronization and avoids conflicting
updates from multiple application instances.

### Proposed scaling to 100,000 concurrent users

```mermaid
flowchart TD
    Engine[Authoritative Match Object]
    Relay[Ordered Event Distribution Layer]
    S1[WebSocket Shard 1]
    S2[WebSocket Shard 2]
    S3[WebSocket Shard N]
    C1[Client Group 1]
    C2[Client Group 2]
    C3[Client Group N]

    Engine --> Relay
    Relay --> S1
    Relay --> S2
    Relay --> S3
    S1 --> C1
    S2 --> C2
    S3 --> C3
```

A larger deployment would separate authoritative
match processing from WebSocket fan-out.

Proposed improvements:

- Partition WebSocket connections across relay objects.
- Maintain one authoritative sequence per match.
- Distribute ordered events to connection shards.
- Recover missing events from persistent storage.
- Partition user authentication storage.
- Partition chat processing and moderation.
- Aggregate prediction scores asynchronously.
- Cache frequently requested public match information.
- Monitor latency, throughput and backpressure.

The distribution layer is conceptual and is not
implemented as of Day 1.

100,000 concurrent users is a design target,
not a measured or guaranteed capacity.

## 15. Feasibility Testing

A separate prototype was developed before the main
application to evaluate Cloudflare Durable Objects.

Observed prototype results:

- Approximately 2.8-second delivery intervals.
- 50 simultaneous WebSocket clients.
- 500 expected delivery receptions observed.
- No missing or out-of-order events in that test.
- Maximum estimated delivery latency of 567 ms.
- Successful reconnection and missed-event replay.

Latency measurements used client-side timing and
are approximate.

These results apply to the feasibility prototype,
not the final Krikbuzz Live implementation.

The final application requires independent load
and reconnection testing.

## 16. Security Architecture

Implemented security controls:

- Salted PBKDF2-SHA256 password hashing.
- Random password salts.
- Signed JWTs with expiration.
- Role-based authorization middleware.
- Strict request validation.
- Parameterized SQL statements.
- Authentication request body limits.
- Persistent IP and account rate limiting.
- No-store authentication responses.
- Single-administrator provisioning.
- Temporary provisioning secret removal.
- Production secrets managed outside source control.

Production administrator provisioning is currently
disabled after successful account creation.

## 17. Resource and Cost Strategy

The project targets Cloudflare's free tier.

At a 2.8-second delivery interval:

- Approximately 21 deliveries per minute.
- Approximately 1,286 deliveries per hour.
- Approximately 30,857 deliveries per day.

A delivery may require multiple database operations,
alarm operations and WebSocket transmissions.

Resource consumption must therefore be measured
rather than inferred from delivery counts alone.

Monitoring priorities:

- Worker request usage.
- Durable Object request usage.
- Durable Object execution duration.
- SQLite rows read and written.
- Database storage growth.
- WebSocket delivery latency.
- AI inference consumption.
- Runtime errors and alarm recovery.

Continuous operation through the evaluation period
is a project goal, not yet a verified guarantee.

## 18. Architectural Trade-offs

| Decision | Benefit | Limitation |
| --- | --- | --- |
| Cloudflare Workers | Low infrastructure maintenance | Runtime and platform limits |
| Durable Objects | Consistent state coordination | Per-object bottlenecks |
| SQLite | Integrated persistence | Storage partitioning required at scale |
| Native WebSockets | Direct real-time updates | Connection management complexity |
| Fixed-window rate limits | Simple persistent counters | Boundary bursts |
| Centralized User Object | Simple uniqueness enforcement | Authentication bottleneck |
| JWT authentication | Stateless verification | No immediate token revocation |
| Single administrator | Reduced provisioning complexity | Limited recovery and administration |
| Batched AI commentary | Lower inference overhead | Potential commentary delay |

## 19. Current Limitations

- PBKDF2 uses 100,000 iterations, below commonly
  recommended PBKDF2-SHA256 work factors.
- Password recovery is not implemented.
- JWT revocation is not implemented.
- Account-level throttling may allow targeted lockouts.
- Hashed IP identifiers are not anonymous data.
- Distributed account-based throttling has not been
  independently verified through production HTTP tests.
- Detailed production CPU measurements remain pending.
- Continuous free-tier operation remains unverified.
- Match simulation and frontend implementation are pending.

## 20. Day 1 Verification Status

Completed:

- Backend deployment.
- Production fan registration and login.
- Production administrator creation and login.
- Production JWT configuration.
- Production authentication rate limiting.
- Administrator provisioning disabled after setup.
- 67 automated unit and storage tests.
- 11 local authentication integration checks.
- 12 local HTTP rate limiting checks.
- 6 production authentication smoke checks.

Pending:

- Cricket simulation correctness.
- Final application WebSocket load testing.
- Prediction settlement testing.
- AI factual accuracy and moderation testing.
- Browser and accessibility testing.
- Long-duration resource consumption testing.
- Final deployment and evaluator access.
