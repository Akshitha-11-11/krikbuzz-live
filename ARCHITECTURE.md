# Krikbuzz Live — System Architecture

**Development milestone:** Final integrated application — December 2026

## 1. Architecture Overview

Krikbuzz Live follows a modular, event-driven, serverless architecture.

The system uses Cloudflare Workers for API routing and SQLite-backed Durable Objects for authoritative state management, persistent storage, automatic cricket simulation and real-time communication.

The architecture prioritizes:

- Consistent cricket match state.
- Ordered and reliable event delivery.
- Persistent historical replay.
- Secure authentication and authorization.
- Independent server-side execution.
- Low infrastructure maintenance.
- Cost-efficient deployment.
- A clear path toward horizontal scalability.

The current deployment supports one continuously cycling demo match. The proposed large-scale architecture extends this design to multiple matches and distributed connection gateways.

## 2. Current Production Architecture

Krikbuzz Live uses a modular, event-driven architecture with a single-origin frontend and backend deployment.

~~~mermaid
flowchart TD
    Browser[Fan or Admin Browser]
    Frontend[React and Zustand]
    Local[(IndexedDB)]
    Worker[Cloudflare Worker and Static Assets]
    Auth[Authentication Middleware]
    Match[MatchObject]
    Users[UserObject]
    AI[AIObject]
    Push[PushObject]
    MDB[(Match SQLite)]
    UDB[(User SQLite)]
    ADB[(AI Budget SQLite)]
    PDB[(Push Storage)]
    Model[Workers AI]
    Cron[Scheduled Watchdog]
    Service[Browser Push Service]
    SW[Service Worker]

    Browser --> Frontend
    Frontend <--> Local
    Frontend <-->|REST and WebSocket| Worker

    Worker --> Auth
    Auth --> Users
    Worker --> Match
    Worker --> Push

    Users --> UDB
    Match --> MDB
    Match <--> AI
    AI --> ADB
    AI --> Model
    Push --> PDB

    Cron --> Match
    Cron --> AI
    Cron --> Push

    Push --> Match
    Push --> Service
    Service --> SW
    SW --> Browser

    Match -->|Live events| Frontend
~~~

### Implemented Components

| Component | Responsibility |
|---|---|
| Cloudflare Worker | HTTP routing, static frontend and API entry point |
| MatchObject | Authoritative match state, delivery history and WebSocket connections |
| UserObject | Users, credentials and authentication controls |
| AIObject | AI inference, background jobs and durable quota coordination |
| PushObject | Notification subscriptions and bounded processing |
| SQLite repositories | Persistent domain data |
| Durable Object alarms | Automatic simulation and AI scheduling |
| Cron watchdog | Alarm recovery and periodic notification processing |
| React frontend | Fan and administrator interaction |
| Zustand | Centralized client-side state |
| IndexedDB | Cached snapshots and visit information |
| Service worker | PWA functionality and push notification reception |

The simulation is independent of connected clients and does not require browser polling to advance the match.

## 3. Integrated Application Architecture

### Frontend Data Flow

~~~mermaid
flowchart LR
    REST[Initial REST Snapshot]
    WS[WebSocket Events]
    Recovery[REST Catch-up]
    Reducer[Live Match Reducer]
    Store[Zustand Store]
    Browser[React Components]
    IDB[(IndexedDB)]

    REST --> Store
    WS --> Reducer
    Recovery --> Reducer
    Reducer --> Store

    Store --> Browser
    Store --> IDB
    IDB -->|Offline recovery| Store
~~~

A bounded recent-delivery history is retained in client memory.

Delivery sequence numbers allow duplicates and gaps to be detected. Reconnection uses optimized WebSocket replay or paginated REST catch-up when necessary.

The dashboard maintains one realtime connection effect and presents different feature views without creating independent match state.

### Fan Engagement and AI Flow

~~~mermaid
flowchart TD
    Ball[Persisted Delivery]
    Score[Authoritative Score]
    Socket[Live Broadcast]
    Predict[Prediction Settlement]
    AIJobs[Background AI Jobs]
    Commentary[Validated Commentary]
    Summary[Innings Summary]
    Notify[Wicket Notification]

    Ball --> Score
    Score --> Socket
    Ball --> Predict
    Predict --> Socket

    Ball --> AIJobs
    AIJobs --> Commentary
    AIJobs --> Summary

    Commentary --> Socket
    Summary --> Socket

    Ball --> Notify
~~~

The scoring engine remains authoritative. AI does not decide match outcomes.

Commentary and innings summaries are generated asynchronously from persisted facts, with validation and deterministic fallback.

### Push Notification Architecture

Subscriptions are explicitly enabled by authenticated users.

The scheduled handler coordinates bounded processing of recent persisted wicket events. The Push Durable Object manages subscription state and delivery attempts.

VAPID credentials are held in Worker secret storage. Private keys are not exposed through the public-key endpoint.

### PWA and Browser Integration

The client supports application installation where the browser permits it, locally persisted match information and explicit offline status feedback.

Speech synthesis and voice recognition use browser capabilities. Audio does not require additional Workers AI inference.

Lite Mode reduces optional client activity. Fan Pulse and catch-up summaries use match data rather than additional model inference.

The proposed architecture for 100,000 concurrent users remains separately documented as a future scaling strategy.

## 4. Technology Decisions

| Layer | Technology | Reason | Status |
|---|---|---|---|
| Frontend | React and TypeScript | Typed component-based UI | Implemented |
| Build tooling | Vite | Lightweight development workflow | Implemented |
| Styling | Tailwind CSS | Responsive interface development | Implemented |
| Client state | Zustand | Lightweight state management | Implemented |
| Backend | Hono | Lightweight HTTP routing | Implemented |
| Runtime | Cloudflare Workers | Managed serverless execution | Implemented |
| Stateful services | Durable Objects | Coordinated persistent state | Implemented |
| Database | SQLite | Integrated durable persistence | Implemented |
| Real-time | Native WebSockets | Direct bidirectional communication | Implemented |
| Scheduling | Durable Object alarms | Automatic server-side simulation | Implemented |
| Recovery | Cron triggers | Missing-alarm recovery | Implemented |
| Validation | Zod | Runtime input validation | Implemented |
| Authentication | JWT and Web Crypto | Signed token verification | Implemented |
| AI | Workers AI | Integrated inference | Implemented |
| Automated testing | Vitest | Business logic and storage verification | Implemented |
| Integration testing | Node.js and ws | HTTP and WebSocket verification | Implemented |
| Browser testing | Playwright | End-to-end verification | Planned |
| Deployment | Wrangler | Cloudflare deployment tooling | Implemented |

### Why Durable Objects?

Cricket matches require coordinated state updates and a consistent event sequence.

A single authoritative Match Durable Object simplifies:

- Delivery ordering.
- Score consistency.
- Match lifecycle management.
- Concurrent simulation requests.
- Persistent state recovery.
- WebSocket broadcasting.

This avoids introducing a separate database server, Redis instance or message broker into the initial deployment.

The trade-off is that a single object becomes a potential throughput bottleneck. The proposed scaling architecture addresses this through distributed fan-out.

## 5. Backend Module Structure

```text
src/server/
├── index.ts
├── db/
│   ├── users.schema.ts
│   ├── rate-limit.schema.ts
│   ├── match.schema.ts
│   ├── match.repository.ts
│   ├── match.mapper.ts
│   ├── checkpoint.config.ts
│   ├── commentary.repository.ts
│   ├── commentary.mapper.ts
│   ├── commentary.config.ts
│   ├── replay-budget.repository.ts
│   └── replay-budget.schema.ts
├── middleware/
├── objects/
│   ├── UserObject.ts
│   └── MatchObject.ts
├── routes/
│   ├── auth.ts
│   ├── matches.ts
│   └── realtime.ts
├── services/
│   ├── cricket/
│   └── simulation/
├── types/
├── utils/
└── validation/

tests/
scripts/
```

The tree highlights major modules rather than listing every source file.

### Separation of Responsibilities

- Routes define public HTTP and WebSocket entry points.
- Middleware handles authentication, authorization and request throttling.
- Durable Objects coordinate stateful operations.
- Repositories encapsulate SQLite persistence.
- Mappers convert database records into typed application objects.
- Cricket services implement scoring and match rules.
- Simulation services generate probabilistic delivery outcomes.
- Validation schemas enforce runtime input constraints.
- Utility modules provide cryptographic and general-purpose functions.
- Tests verify business logic, persistence and integration behavior.
- Scripts support administration and development audits.

The cricket and simulation services are separated from the Cloudflare runtime to improve testability and maintainability.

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

Passwords are stored as salted PBKDF2-SHA256 hashes.

JWTs contain the user identifier, role, issue time and expiration time.

Token lifetime is 24 hours.

Protected routes verify the token signature, expiration and role before granting access.

Password hashes and salts are never returned in public authentication responses.

## 7. Authorization Model

| Operation | Anonymous | Fan | Admin | Status |
|---|---|---|---|---|
| Register as fan | Yes | Yes | Yes | Implemented |
| Login | Yes | Yes | Yes | Implemented |
| View match scores | Yes | Yes | Yes | Implemented |
| Retrieve historical deliveries | Yes | Yes | Yes | Implemented |
| Receive live WebSocket updates | Yes | Yes | Yes | Implemented |
| View leaderboard | Yes | Yes | Yes | Planned |
| Submit prediction | No | Yes | No | Planned |
| Send chat message | No | Yes | Yes | Planned |
| Ask cricket questions | No | Yes | Yes | Planned |
| Control simulation | No | No | Yes | Implemented |

Administrator provisioning requires a separate setup secret.

The production provisioning secret was removed after the administrator account was created.

Manual simulation authorization was verified using real production fan and administrator accounts.

## 8. User Database Model

User information and authentication rate-limit counters reside in the User Durable Object.

### Users

| Field | Type | Description |
|---|---|---|
| id | TEXT | Unique user identifier |
| name | TEXT | Display name |
| email | TEXT | Unique normalized email |
| password_hash | TEXT | Derived password hash |
| password_salt | TEXT | Random password salt |
| password_iterations | INTEGER | Hashing work factor |
| role | TEXT | fan or admin |
| created_at | INTEGER | Creation timestamp |

Constraints:

- Unique user identifier.
- Unique normalized email.
- Role restricted to fan or admin.
- Positive password iteration count.
- Partial unique index allowing only one administrator.

### Authentication Rate Limits

| Field | Type | Description |
|---|---|---|
| key | TEXT | Operation and hashed client identifier |
| window_start | INTEGER | Fixed-window start time |
| request_count | INTEGER | Accepted request count |

Expired counters are periodically cleaned during incoming traffic.

### Authentication Limits

| Operation | Limit |
|---|---|
| Login per IP | 10/minute |
| Login per account | 20/minute |
| Signup per IP | 5/minute |
| Admin provisioning per IP | 3/minute |

Rate-limit violations return HTTP 429 with retry information.

Authentication throttling is persistent across Worker invocations.

## 9. Implemented Match Database Model

The Match Durable Object maintains a separate SQLite database.

```mermaid
erDiagram
    MATCH_STATE ||--o{ BALL_EVENTS : records
    MATCH_STATE ||--o{ MATCH_CYCLES : archives
    MATCH_CYCLES ||--o{ BALL_EVENTS : groups
    COMMENTARY_BATCHES o|--|{ BALL_EVENTS : describes

    MATCH_STATE {
        TEXT id PK
        INTEGER cycle
        INTEGER sequence
        TEXT status
        TEXT state_json
        INTEGER updated_at
    }

    BALL_EVENTS {
        INTEGER seq PK
        INTEGER cycle
        INTEGER innings
        INTEGER over_number
        INTEGER ball_number
        INTEGER total_runs
        INTEGER is_legal
        INTEGER is_wicket
        TEXT event_json
        TEXT commentary
        TEXT commentary_status
        INTEGER timestamp
    }

    MATCH_CYCLES {
        INTEGER cycle PK
        INTEGER first_seq
        INTEGER last_seq
        TEXT result_json
        TEXT final_state_json
        INTEGER started_at
        INTEGER completed_at
    }

    COMMENTARY_BATCHES {
        INTEGER first_seq PK
        INTEGER last_seq
        TEXT entries_json
        INTEGER created_at
    }

    REPLAY_BUDGET {
        TEXT id PK
        INTEGER day_start
        INTEGER reserved_rows
    }
```

The diagram represents logical relationships, not a complete set of enforced SQLite foreign keys.

In particular, active-cycle deliveries exist before their completed match-cycle archive is created.

### Table Responsibilities

| Table | Responsibility |
|---|---|
| match_state | Latest persisted match checkpoint |
| ball_events | Ordered and persistent delivery history |
| match_cycles | Completed match results and final states |
| commentary_batches | Batched commentary entries |
| replay_budget | Global daily historical replay reservations |

### Match State

The `state_json` field contains the typed match state, including:

- Match configuration.
- Teams and players.
- Current innings.
- Batter and bowler statistics.
- Runs, wickets and extras.
- Legal delivery counts.
- Active batters and bowler.
- Target and free-hit state.
- Match result.
- Lifecycle timestamps.

Innings and player statistics are currently embedded in the match-state JSON rather than stored in separate relational tables.

This reduces the number of database writes required for each delivery.

### Ball Event Storage

Every delivery receives a globally increasing sequence number.

The sequence is the primary key of the ball event table.

The match cycle identifies the individual simulated match.

Illegal deliveries may share an over and ball position with subsequent deliveries. Therefore, over and ball position are not unique event identifiers.

### Commentary Storage

Commentary entries are grouped into sequence-aligned batches of up to eight deliveries.

Each entry contains:

- Delivery sequence.
- Commentary text.
- Generation status.

Supported generation statuses are `ready` and `fallback`.

Ball events without generated commentary remain `pending`.

The repository supports partial batch extension and rejects inconsistent replacements.

Production AI generation remains pending.


### Implemented Fan Engagement Entities

| Table | Owner | Responsibility |
|---|---|---|
| predictions | MatchObject | Prediction submission and settlement |
| chat_messages | MatchObject | Accepted chat history |
| chat_rate_limits | MatchObject | Rolling-window request timestamps |
| innings_summaries | MatchObject | Durable summary jobs and results |
| commentary_recovery | MatchObject | Historical fallback and recovery cursor |
| ai_daily_usage | AIObject | Per-task daily AI usage accounting |
| ai_reservations | AIObject | Inference reservations and reconciliation |

Prediction uniqueness is enforced by the combination
of match ID, cycle, innings, over and user ID.

Summary uniqueness is enforced by match ID, cycle
and innings.

AI accounting uses integer micro-neuron units to
avoid floating-point accumulation errors.


## 10. Cricket Simulation Engine

### Match Configuration

| Setting | Value |
|---|---|
| Match ID | demo |
| Format | T20 |
| Teams | Hyderabad Hawks and Mumbai Titans |
| Players per team | 11 |
| Overs per innings | 20 |
| Legal balls per over | 6 |
| Maximum wickets | 10 |
| Target delivery interval | 2,800 ms |

The teams and players are fictional.

### Simulation Responsibilities

The simulation engine generates outcomes using weighted probabilities.

Supported outcomes include:

- Normal scoring deliveries.
- Wickets.
- Wides.
- No-balls.
- Byes.
- Leg-byes.

Probabilities vary according to the match phase, available wickets, free-hit state and chase requirements.

The engine generates an outcome, while the scoring processor determines its effect on the match.

This separation prevents random outcome generation from directly modifying persistent state.

### Scoring Responsibilities

The scoring processor handles:

- Legal delivery counting.
- Batter runs and balls faced.
- Team extras.
- Bowler runs conceded.
- Wicket attribution.
- Strike rotation.
- Batter replacement.
- Bowler rotation.
- Bowling limits.
- Free-hit progression.
- Winning-run adjustments.
- Innings completion.
- Match result calculation.

A wide or no-ball does not increment the legal delivery count.

Free-hit restrictions prevent unsupported dismissal outcomes.

The current implementation models a controlled subset of cricket rules rather than every professional cricket regulation.

### Delivery Processing Flow

```mermaid
flowchart TD
    A[Automatic alarm or authorized admin request]
    B[Load or recover match state]
    C{Previous match completed?}
    D[Initialize next match cycle]
    E[Generate delivery outcome]
    F[Validate outcome]
    G[Apply cricket scoring rules]
    H[Calculate innings and match transitions]
    I[Persist event and required checkpoint]
    J[Broadcast stored delivery]
    K[Ensure next automatic alarm]

    A --> B
    B --> C
    C -->|Yes| D
    C -->|No| E
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J --> K
```

Persistence occurs before broadcasting.

This ensures that a delivery can be recovered from storage if a client disconnects before receiving it.

### Match Lifecycle

```mermaid
stateDiagram-v2
    [*] --> FirstInnings
    FirstInnings --> SecondInnings: Overs exhausted or all out
    SecondInnings --> Completed: Target achieved or innings exhausted
    Completed --> FirstInnings: Next match cycle
```

The second innings target equals the first innings total plus one.

Completed matches produce one of the following results:

- Win by runs.
- Win by wickets.
- Tie.

Tied matches do not trigger a Super Over in the current simulation.

When a match completes, its final state and result are archived.

The next match starts with fresh scorecards and an incremented cycle number. The delivery sequence continues increasing across match cycles.

## 11. Persistent State and Recovery

### Why Checkpoints?

Persisting the entire match state after every delivery increases write consumption.

The implementation instead stores every delivery and periodically saves a complete match-state checkpoint.

Checkpoint interval: 24 deliveries.

Additional checkpoints are created at innings and match completion boundaries.

### Recovery Flow

```mermaid
flowchart TD
    A[Load persisted checkpoint]
    B[Read latest delivery sequence]
    C{Checkpoint behind event history?}
    D[Read subsequent stored deliveries]
    E[Reapply stored outcomes]
    F[Validate reconstructed events]
    G[Return current match state]

    A --> B
    B --> C
    C -->|No| G
    C -->|Yes| D
    D --> E
    E --> F
    F --> G
```

Recovery uses stored outcomes rather than generating new random outcomes.

The recovered delivery metadata and score snapshots are checked against persisted events.

Under normal checkpoint operation, no more than 23 subsequent deliveries need to be reconstructed.

### Atomic Persistence

SQLite transactions coordinate:

- Delivery insertion.
- Required checkpoint updates.
- Completed match archival.

A failed transaction must not leave a partially persisted delivery.

The transaction behavior and recovery process are covered by automated storage tests.

### Automatic Alarm Recovery

Durable Object alarms schedule the next delivery.

A minute-based Cron Trigger checks whether the demo match has an active alarm.

If an alarm is missing, the watchdog initializes or recovers the match state and schedules another alarm.

The watchdog endpoint is internal and is not exposed as a public administration route.

The recovery mechanism was tested locally by deliberately removing an alarm and observing automatic recovery.

This improves resilience but does not guarantee uninterrupted delivery during platform outages or quota exhaustion.

## 12. Real-Time Communication

### WebSocket Connection

Clients connect using:

```text
/ws?matchId=demo&since=100
```

The `since` parameter represents the last processed delivery sequence.

### Message Protocol

| Message | Purpose |
|---|---|
| connected | Connection metadata and latest sequence |
| ball | Historical or live delivery |
| replay_complete | Historical replay completion |
| pong | Response to client ping |

Every ball event includes a sequence number, match cycle, innings, delivery outcome, score snapshot and timestamp.

### Broadcast Flow

```mermaid
sequenceDiagram
    participant A as Alarm
    participant M as Match Object
    participant E as Cricket Engine
    participant D as SQLite
    participant C as Connected Clients

    A->>M: Trigger delivery
    M->>D: Load checkpoint and recent events
    D-->>M: Current match state
    M->>E: Generate and process delivery
    E-->>M: Event and next state
    M->>D: Persist delivery transaction
    D-->>M: Commit successful
    M-->>C: Broadcast ball event
    M->>A: Schedule next alarm
```

The Match Durable Object is the authoritative source of event ordering.

The implementation uses Cloudflare's WebSocket Hibernation API to avoid requiring a conventional continuously running WebSocket server.

### Reconnection and Replay

```mermaid
sequenceDiagram
    participant C as Client
    participant M as Match Object
    participant D as SQLite

    C->>M: Connect with since=100
    M->>D: Read latest sequence
    M-->>C: connected
    M->>D: Retrieve events after 100
    D-->>M: Ordered historical events
    M-->>C: ball 101
    M-->>C: ball 102
    M-->>C: ball 103
    M-->>C: replay_complete
    M-->>C: Subsequent live events
```

The server checks replay sequence continuity.

The planned frontend must retain the last successfully processed sequence and deduplicate events when reconnecting.

The server provides ordered replay, but network delivery is not equivalent to an exactly-once processing guarantee.

### Optimized Catch-Up

The default WebSocket mode supports full historical replay, subject to quota protection.

An optional optimized mode is available:

```text
/ws?matchId=demo&since=100&replay=optimized
```

For gaps of up to 500 deliveries, the client can catch up directly through WebSocket replay.

For larger gaps, optimized mode returns HTTP 409 and requires REST catch-up.

The frontend should retrieve the latest match state before selecting a reconnection strategy.

Browser WebSocket APIs may not expose the HTTP rejection response body, so clients should not depend on reading that body.

### REST Replay

```text
GET /api/matches/demo/balls?since=100&limit=500
```

The endpoint supports:

- Ordered replay after a sequence cursor.
- Optional pagination up to 1,000 deliveries.
- Streaming JSON object responses containing a balls array.
- Incremental response reading.
- Replay metadata headers.

Large responses are processed in bounded server-side batches.

Streaming reduces server-side buffering but does not reduce the total number of rows required for a full replay.

Clients using `response.json()` still accumulate the complete response.

### Replay Budget Protection

Historical REST and WebSocket replay share a global daily reservation budget.

| Configuration | Value |
|---|---|
| Daily estimated replay read budget | 2,000,000 rows |
| Read multiplier | 2 per delivery |
| Minimum nonempty reservation | 200 rows |
| Reset boundary | Midnight UTC |
| Maximum REST page size | 1,000 deliveries |
| Optimized WebSocket gap limit | 500 deliveries |

Reservations are persisted in SQLite.

Requests exceeding the remaining budget receive HTTP 429.

Reservations are not refunded after client cancellation.

The replay budget protects historical access independently of live simulation.

It is an estimated application-level budget rather than an exact representation of platform billing.

A limitation is that replay requests can exhaust shared capacity for other clients. Extremely large histories may exceed the entire daily replay budget.


## 13. Prediction and Fan Engagement Architecture

### Prediction Engine

Prediction submission is restricted to authenticated fans.

The authoritative MatchObject validates the requested
cycle, innings, over and prediction bucket against
persisted match state.

The first delivery locks an over, including wides
and no-balls.

Database uniqueness prevents duplicate submissions.

Prediction settlement occurs within the same storage
transaction as delivery persistence.

```mermaid
flowchart TD
    A[Delivery generated] --> B[Apply cricket rules]
    B --> C[Begin storage transaction]
    C --> D[Persist ball event]
    D --> E{Over or innings completed?}
    E -->|Yes| F[Settle predictions]
    E -->|No| G[Save checkpoint when required]
    F --> G
    G --> H[Commit transaction]
    H --> I[Broadcast ball]
    I --> J[Broadcast leaderboard update when required]
```

Settlement includes all runs and extras recorded
for the relevant over.

Future overs that are not played are marked void.

The leaderboard aggregates settled predictions across
match cycles.

### Chat Architecture

The chat pipeline performs:

1. Authentication and user profile resolution.
2. Input validation.
3. Sliding-window rate-limit enforcement.
4. AI moderation.
5. Message persistence.
6. WebSocket broadcasting.

Rejected or abusive messages are not persisted as
accepted chat messages.

Rate limiting occurs before inference to protect
the AI resource budget.

The moderation pipeline fails closed if a reliable
classification cannot be obtained.

### Grounded Match Q&A

The Q&A pipeline constructs a consistent match
snapshot containing:

- Match cycle and sequence.
- Current and historical innings scores.
- Batting and bowling statistics.
- Recent deliveries.
- Match result.

Deterministic functions calculate statistics and
construct factual answer candidates.

A relevance filter narrows the candidate set.

Workers AI selects a candidate identifier or UNKNOWN.

The server validates the identifier and returns the
canonical answer associated with that candidate.

The model cannot directly supply arbitrary statistical
prose as the API answer.

A valid candidate can still be semantically irrelevant
if the relevance filter or model selection is incorrect.

The response includes snapshot metadata so clients
can identify the state on which the answer was based.

A separate rate-limit namespace protects Q&A requests.


## 14. AI Architecture

### Provider Abstraction

The AI implementation separates task-specific services
from the underlying inference provider.

Main components:

- AIProvider interface.
- CloudflareAIProvider.
- BudgetedAIProvider.
- DurableObjectAIProvider.
- AIObject.
- CommentaryService.
- ModerationService.
- AskService.
- SummaryService.

The deployed provider uses Workers AI with Granite
4.0 H Micro.

Alternative models were evaluated during development,
but automatic cross-model failover is not implemented.

### Asynchronous Commentary

The cricket simulation does not wait for AI inference.

Ball events are persisted and broadcast independently
of commentary generation.

```mermaid
flowchart TD
    A[Match alarm] --> B[Generate delivery]
    B --> C[Persist authoritative event]
    C --> D[Broadcast ball immediately]
    C --> E[Pending commentary]
    F[AIObject alarm] --> E
    E --> G[Extract factual delivery data]
    G --> H[Construct factual alternatives]
    H --> I[Reserve AI budget]
    I --> J[Model selects alternatives]
    J --> K[Validate selections]
    K --> L[Persist commentary batch]
    L --> M[Broadcast commentary update]
```

Commentary is processed in batches of up to eight
deliveries.

The normal background scheduling interval is
22,400 milliseconds.

Partial batches can be processed when sufficiently
old or when an innings completes.

Each delivery receives a factual commentary line.

The deployed implementation uses AI selection among
server-generated alternatives. This reduces hallucination
risk and resource consumption.

Invalid model output or unavailable inference triggers
deterministic factual fallback.

### Commentary Recovery

Existing production history is not submitted to AI
for complete historical regeneration.

A durable recovery cursor identifies older deliveries
that should use deterministic historical fallback.

Excessive backlog can be skipped through this cursor,
allowing the processor to recover toward recent events.

This prevents historical catch-up from consuming the
entire daily inference budget.

### AI Budget Management

The application maintains a daily budget of 8,000
neurons against the configured 10,000-neuron provider
allowance.

| Task | Daily application budget |
|---|---:|
| Commentary | 4,000 neurons |
| Moderation | 1,500 neurons |
| Match Q&A | 2,000 neurons |
| Innings summaries | 500 neurons |
| Total | 8,000 neurons |

The remaining 2,000 neurons are treated as a safety
reserve.

Before inference, the AIObject atomically reserves
an estimated task allowance.

After inference, the reservation is reconciled against
reported usage.

Unknown usage is conservatively charged at the
reserved amount.

Reservations and usage records are stored durably.

Daily accounting uses UTC day boundaries.

The application budget is an internal protection
mechanism, not a guarantee of provider quota availability.

### Innings Summary Pipeline

An innings-ending delivery creates a summary job
within the match persistence transaction.

The job contains a factual snapshot of the completed
innings.

The AIObject processes pending jobs independently
of live scoring.

Summary candidates are constructed from:

- Final score and run rate.
- Leading batting performances.
- Bowling performances.
- Boundaries and milestones.
- Chase target or final match result.

The model selects three candidate identifiers.

The server validates candidate membership, category
diversity and final-result requirements.

Completed summaries are persisted and broadcast
to connected clients.

Invalid output or inference failure produces three
deterministically selected factual highlights.

Summary completion is idempotent. Background inference
itself is not guaranteed to execute exactly once.

### Failure Isolation

| Failure | Application behavior |
|---|---|
| Commentary inference unavailable | Factual fallback |
| Invalid commentary selection | Factual fallback |
| Summary inference unavailable | Factual fallback |
| Invalid summary selection | Factual fallback |
| Moderation unavailable | Reject chat with HTTP 503 |
| Q&A inference unavailable | Limited fallback or unavailable response |
| AI budget exhausted | Task-specific fallback behavior |

The AI provider is not part of the critical live
delivery persistence and broadcast path.

### Model Evaluation

An eight-delivery benchmark compared unrestricted
generation against constrained alternative selection.

| Metric | Generation | Selection |
|---|---:|---:|
| Duration | 3,661 ms | 1,199 ms |
| Accepted lines | 0/8 | 8/8 |
| Neurons | 1.7144 | 0.9001 |

The unrestricted generation output failed the strict
acceptance validator. The raw output was not retained,
so the rejection cannot be attributed specifically
to hallucination.

Selection was chosen for predictable factual output
and lower observed resource consumption.

These are limited benchmark observations, not
statistically representative provider guarantees.


## 15. Scalability Strategy — 100,000 Concurrent Users

### 15.1 Current Implementation

The current system uses one authoritative Match Durable Object for simulation, persistence, replay and WebSocket broadcasting.

This provides a simple consistency model and minimizes infrastructure consumption for the challenge deployment.

The production implementation has been tested with 50 simultaneous WebSocket clients.

It has not been load-tested with 100,000 concurrent users.

### 15.2 Workload Estimation

Assume 100,000 concurrent users watching the same match and one delivery every 2.8 seconds.

| Metric | Estimated volume |
|---|---|
| Concurrent WebSocket connections | 100,000 |
| Deliveries per second | 0.357 |
| Deliveries per day | 30,857 |
| Outbound messages per delivery | 100,000 |
| Average outbound messages per second | 35,714 |
| Outbound messages per day | Approximately 3.09 billion |

Assuming an illustrative average serialized event size of 600 bytes:

| Network metric | Estimated volume |
|---|---|
| Payload per delivery broadcast | 60 MB |
| Average outbound payload throughput | 21.43 MB/s |
| Daily outbound payload | Approximately 1.85 TB |

These are decimal-unit payload estimates.

They exclude WebSocket framing, TLS overhead, chat, commentary updates, reconnect traffic and other application requests.

The assumed event size is a capacity-planning input, not a measured production average.

### 15.3 Proposed Distributed Architecture

```mermaid
flowchart TD
    Clients[100,000 Concurrent Clients]
    Edge[Cloudflare Edge API and Connection Router]
    Auth[Partitioned Authentication Service]
    Engine[Authoritative Match Durable Object]
    Store[(Authoritative Event History)]
    Relay[Ordered Distribution Layer]
    R1[Regional Relay Group A]
    R2[Regional Relay Group B]
    RN[Regional Relay Group N]
    G1[WebSocket Gateway Shards A]
    G2[WebSocket Gateway Shards B]
    GN[WebSocket Gateway Shards N]
    Cache[Shared Replay and Snapshot Cache]
    Fan[Partitioned Fan Engagement]
    AI[Shared AI Processing]

    Clients --> Edge
    Edge --> Auth
    Edge --> G1
    Edge --> G2
    Edge --> GN
    Engine --> Store
    Engine --> Relay
    Relay --> R1
    Relay --> R2
    Relay --> RN
    R1 --> G1
    R2 --> G2
    RN --> GN
    G1 --> Clients
    G2 --> Clients
    GN --> Clients
    Store --> Cache
    Cache --> G1
    Cache --> G2
    Cache --> GN
    Edge --> Fan
    Fan --> Engine
    Engine --> AI
    AI --> Relay
```

This architecture is proposed and is not implemented in the current deployment.

Regional placement is conceptual and would depend on platform placement capabilities and measured latency.

### 15.4 Separate Match Processing from Broadcasting

The authoritative Match Object remains responsible for:

- Cricket simulation.
- Score calculation.
- Event sequence assignment.
- Match lifecycle transitions.
- Durable event persistence.

It should not directly manage all 100,000 client connections.

Instead, an ordered distribution layer forwards persisted events to independent WebSocket gateway shards.

Each gateway maintains a subset of client connections.

This reduces the number of direct socket operations performed by the authoritative match processor.

### 15.5 Gateway Sharding

An illustrative starting configuration:

| Component | Proposed sizing |
|---|---|
| Authoritative match processors | 1 per match |
| Gateway shards | 100 |
| Connections per gateway | 1,000 |
| Total concurrent connections | 100,000 |
| Average messages per second per gateway | 357 |
| Peak delivery burst per gateway | 1,000 messages |

The gateway capacity of 1,000 clients is an initial design assumption.

Actual capacity must be established through memory, CPU, network and burst-throughput testing.

Connection assignment could use consistent hashing or capacity-aware routing.

Gateway shards can be added as demand increases.

Multiple relay levels may be introduced to prevent the authoritative Match Object from synchronously contacting every gateway.

### 15.6 Ordering and Consistency

Every event retains its authoritative match identifier, cycle and sequence.

Only the authoritative match processor assigns delivery sequence numbers.

Gateway shards track the latest successfully processed sequence.

When a gateway receives an event:

1. Check the event sequence.
2. Ignore an already processed event.
3. Detect missing sequence numbers.
4. Recover missing events from durable history.
5. Broadcast events in ascending order.

The distribution layer should support retryable, at-least-once delivery.

Duplicate events must be handled idempotently.

This provides a path toward reliable ordered client processing without assuming exactly-once network delivery.

### 15.7 Durable Event Distribution

A production-scale design should introduce a durable outbox or equivalent event publication mechanism.

The authoritative processor would persist the delivery and its publication record atomically.

A separate distribution process would publish pending events and retry failed deliveries.

This prevents a process failure between database commit and publication from permanently losing a broadcast event.

The current implementation persists before broadcasting but does not implement a separate durable distribution outbox.

### 15.8 Reconnection Storm Protection

A regional outage or gateway restart could cause thousands of clients to reconnect simultaneously.

If every reconnecting client reads complete history directly from the authoritative Match Object, the replay workload can overwhelm normal simulation.

Proposed protections:

- Exponential reconnect backoff.
- Randomized retry jitter.
- Per-client and per-gateway rate limits.
- Cached match snapshots.
- Shared recent-event buffers.
- Paginated historical replay.
- Request coalescing for identical history requests.
- Admission control during traffic spikes.

Clients should recover only the missing event range.

Immutable historical event segments can be cached or archived separately from the active match database.

### 15.9 Backpressure Management

The system must account for clients with slow or unreliable network connections.

Proposed gateway policies:

- Bound pending outbound work per connection.
- Monitor slow-consumer indicators supported by the runtime.
- Avoid unlimited in-memory message queues.
- Disconnect clients that cannot keep up with the configured delivery policy.
- Allow disconnected clients to recover through replay.
- Isolate slow gateways from the authoritative simulation.

Cricket events should not be silently dropped for a connected client without a recovery mechanism.

The delivery engine must not wait indefinitely for slow clients.

### 15.10 Database Scaling

The initial Match Object stores delivery history and current state in one SQLite database.

A larger deployment should separate:

- Active match state.
- Recent delivery history.
- Archived match cycles.
- Long-term immutable event segments.
- Fan engagement data.

Older events can be transferred to an appropriate archival storage layer.

Replay requests can be served from shared caches and historical storage rather than repeatedly querying the active Match Object.

The current free-tier deployment retains delivery history locally and does not yet implement archival partitioning.

### 15.11 Authentication Scaling

The centralized User Durable Object simplifies unique email enforcement and account rate limiting.

At larger scale, it becomes a potential authentication bottleneck.

A proposed design partitions users using a deterministic hash of normalized email addresses.

Each email must consistently route to the same authoritative partition to preserve uniqueness.

JWT verification remains stateless at the Worker layer.

Additional distributed throttling and abuse protection would be needed for large login bursts.

### 15.12 Prediction and Leaderboard Scaling

Prediction acceptance requires a consistent over-lock decision.

A large-scale design can partition prediction storage by match, cycle, over and user shard.

The authoritative match processor publishes over-start and over-completion events.

Prediction partitions consume these events to enforce locking and perform idempotent settlement.

A settlement identifier prevents duplicate point awards.

Leaderboard aggregation can be asynchronous, with cached top-ranked results.

The architecture must explicitly address delayed over-lock events and race conditions between prediction submission and the authoritative over start.

### 15.13 Chat Scaling

Chat traffic may exceed cricket event traffic during popular matches.

Proposed design:

- Partition chat processing independently from cricket simulation.
- Apply per-user and global admission limits.
- Moderate messages before publication.
- Distribute accepted messages through separate chat channels.
- Bound moderation queues.
- Apply retention limits to chat history.
- Prevent chat overload from affecting score updates.

The cricket event channel should retain priority over optional fan engagement traffic.

### 15.14 AI Scaling

Ball commentary should be generated once per delivery or delivery batch, not separately for every viewer.

The generated commentary can then be distributed to all gateways.

Innings summaries can also be generated once and cached.

Question answering is user-specific and requires additional controls:

- Request rate limits.
- Input length limits.
- Bounded inference concurrency.
- Cached answers for equivalent grounded questions.
- Per-user and global inference budgets.

AI service failures should degrade optional AI features without interrupting live scores.

### 15.15 Fault Tolerance

| Failure | Proposed recovery |
|---|---|
| Match processor restart | Restore checkpoint and replay persisted outcomes |
| Gateway failure | Reassign connections and recover missed events |
| Distribution failure | Retry publication from durable outbox |
| Duplicate publication | Deduplicate by event sequence |
| Missing event | Retrieve missing range before continuing |
| Regional disruption | Reconnect through available gateways |
| AI inference failure | Factual fallback or temporarily unavailable AI feature |
| Replay overload | Rate limits, cached snapshots and paginated catch-up |
| Storage pressure | Archive completed match history |

Checkpoint recovery and replay are implemented in the current backend.

Distributed gateway recovery and durable outbox publication remain proposed extensions.

### 15.16 Observability and Scaling Validation

The large-scale deployment should monitor:

- Active connections per gateway.
- Event publication lag.
- End-to-end delivery latency.
- P50, P95 and P99 latency.
- Missing and duplicate event rates.
- Reconnection rates.
- Gateway CPU and memory consumption.
- Outbound network throughput.
- Pending distribution work.
- SQLite operation counts.
- AI inference latency and consumption.

A proposed staged load-testing plan:

| Stage | Concurrent clients |
|---|---|
| Baseline | 50 |
| Initial gateway test | 1,000 |
| Multi-gateway test | 10,000 |
| Regional distribution test | 50,000 |
| Full target workload | 100,000 |

Each stage should verify ordered delivery, latency, resource consumption and recovery under failure.

Additional tests should include sustained load, synchronized delivery bursts, slow clients and mass reconnection.

Only the 50-client baseline has been completed.

### 15.17 Cost Implications

The 100,000-user architecture is not expected to operate within the same free-tier budget as the challenge deployment.

For example, forwarding every delivery to 100 gateway shards would produce approximately 3.09 million gateway event invocations per day if each delivery requires one invocation per gateway.

This excludes client connections, authentication, replay, relay processing and fan engagement.

A production-scale cost model must account for:

- Worker and Durable Object requests.
- Billable execution duration.
- Database operations.
- Persistent and archival storage.
- Distribution infrastructure.
- AI inference.
- Monitoring and operational requirements.

The exact monetary cost depends on measured workload characteristics and applicable platform pricing.

The challenge deployment prioritizes a small, functional free-tier demonstration. The proposed scaling architecture prioritizes horizontal capacity and operational resilience.

## 16. Performance and Feasibility Testing

### Day 0 Feasibility Prototype

A separate prototype evaluated Cloudflare Durable Objects before development of the main application.

| Metric | Observed result |
|---|---|
| Average delivery interval | Approximately 2.8 seconds |
| Concurrent clients | 50 |
| Expected messages | 500 |
| Received messages | 500 |
| Maximum estimated latency | 567 ms |
| Missing or out-of-order events | 0 |
| Reconnection and replay | Passed |

These results apply to the feasibility prototype.

### Day 2 Production Application

Independent testing was performed against the deployed Krikbuzz Live backend.

| Metric | Observed result |
|---|---|
| Concurrent WebSocket clients | 50 |
| Consecutive live deliveries | 10 |
| Expected messages | 500 |
| Received messages | 500 |
| Maximum measured latency | 372 ms |
| Missing messages | 0 |
| Duplicate messages | 0 |
| Sequence errors | 0 |
| Within one second | Yes |

The observed production benchmark satisfies the tested 50-client delivery scenario.

Latency measurements are approximate because they use server event timestamps and the client machine's clock.

The test does not establish performance under geographically distributed or 100,000-user workloads.

### Production Replay Verification

| Test | Result |
|---|---|
| WebSocket catch-up | 7/7 passed |
| REST streaming | 9/9 passed |
| Complete historical replay | 1,123 deliveries |
| Incremental REST decoding | 1,124 deliveries |
| Stream cancellation | Passed |
| Real administrator authorization | 6/6 passed |

## 17. Security Architecture

### Implemented Controls

- Salted PBKDF2-SHA256 password hashing.
- Random password salts.
- Signed JWTs with expiration.
- Role-based authorization.
- Strict runtime input validation.
- Parameterized SQL statements.
- Authentication request body limits.
- Persistent IP and account rate limiting.
- No-store authentication responses.
- Single-administrator provisioning.
- Administrator-only manual simulation.
- Replay quota protection.
- Temporary provisioning secret removal.
- Production secrets managed outside source control.

### Secret Management

Production JWT secrets are stored through Cloudflare secret management.

Local environment files are excluded from version control.

Administrator credentials are not included in repository documentation or source code.

Production authorization tests authenticate through the login API instead of accessing the production signing secret.

Temporary administrator test credential files are removed after testing.

### Known Security Trade-offs

PBKDF2 uses 100,000 iterations, below commonly recommended PBKDF2-SHA256 work factors.

The current implementation does not provide immediate JWT revocation or password recovery.

Account-level rate limiting may permit targeted temporary lockouts.

Fixed-window counters permit bursts near window boundaries.

Hashed IP identifiers should not be treated as anonymous data.

The replay budget is global and does not provide complete per-client abuse isolation.

## 18. Resource and Cost Strategy

### Deployment Objective

The project targets continuous free-tier operation through January 31, 2027.

This is an operational objective rather than a verified uptime guarantee.

### Estimated Simulation Volume

At a 2.8-second delivery interval:

| Period | Estimated deliveries |
|---|---|
| Minute | 21 |
| Hour | 1,286 |
| Day | 30,857 |
| 38 days | Approximately 1.17 million |

Actual delivery counts depend on scheduling delays, platform availability and administrator-triggered deliveries.

### Implemented Optimizations

| Optimization | Purpose |
|---|---|
| Periodic state checkpoints | Reduce full-state writes |
| Event sequence primary key | Efficient ordered replay |
| Removal of unnecessary secondary indexes | Reduce write amplification |
| Commentary batch storage | Reduce future commentary writes |
| WebSocket Hibernation API | Reduce connection-related execution overhead |
| Streaming REST responses | Bound server-side response buffering |
| Optional pagination | Reduce unnecessary historical retrieval |
| Replay reservation budget | Protect historical read capacity |
| Cron watchdog | Recover missing alarms |

### Conservative Daily Write Estimate

| Operation | Estimated daily writes |
|---|---|
| Ball event insertion | 30,857 |
| Alarm scheduling allowance | 30,857 |
| Regular state checkpoints | 1,286 |
| Future commentary batch writes | 3,858 |
| Maximum nonempty replay reservations | 10,000 |
| Estimated subtotal | 76,858 |

This is an engineering estimate, not measured billing consumption.

Additional lifecycle checkpoints, match archives, authentication operations and future fan engagement features require further allowance.

Actual alarm and storage accounting must be checked against current platform documentation and dashboard usage.

### Initial Production Worker Metrics

Observed on December 24, 2026:

| Metric | Observed value |
|---|---|
| Invocations | 189 |
| Reported error rate | 0.0% |
| CPU time P99 | 6.6 ms |
| Request duration | 760 ms |
| Startup time | 54 ms |

### Initial Match Durable Object Metrics

| Metric | Observed value |
|---|---|
| Requests | Approximately 2,000 |
| SQLite rows read | Approximately 47,000 |
| SQLite rows written | Approximately 2,000 |
| Billable duration | 0.99 GB-seconds |
| Database storage | 581.63 kB |
| Median CPU time | 2.24 ms |
| CPU time P99 | 7.66 ms |
| Median wall time | 4.89 ms |
| Median memory usage | 5.4 MB |

The dashboard time range was 24 hours, but the deployment had been active for approximately one hour.

These measurements include production integration tests and historical replay traffic.

They should not be interpreted as complete daily consumption.

### Error Investigation

The Match Durable Object dashboard reported 58 client disconnections.

The displayed error breakdown showed no CPU limit, memory limit or internal errors.

The disconnections are consistent with connection testing and stream cancellation.

Individual events were not correlated with invocation-level logs.

### Storage Projection

A local storage audit observed:

| Metric | Value |
|---|---|
| Stored deliveries | 1,574 |
| SQLite database size | 843,776 bytes |
| Approximate database bytes per delivery | 536 |
| Projected daily growth | 16.54 MB |
| Projected growth over 38 days | 628.58 MB |

This projection excludes future commentary, predictions, chat and leaderboard data.

SQLite storage growth is not necessarily linear, and database page allocation may change the observed bytes-per-delivery ratio.

### Platform Limits

Current platform allowances must be checked before deployment and monitored throughout the evaluation period.

Official reference:

https://developers.cloudflare.com/durable-objects/platform/pricing/

Storage limits reference:

https://developers.cloudflare.com/durable-objects/platform/limits/

The current implementation does not automatically increase paid capacity when quotas are exhausted.

A longer production observation period and additional AI quota testing remain necessary.


### Day 3 Resource Estimate

At a nominal 2.8-second delivery interval:

- Approximately 30,857 deliveries per day.
- Approximately 3,857 full commentary batches per day.

The revised conservative logical-write estimate is
approximately 88,148 writes per day, including simulation,
alarms, checkpoints, commentary, AI accounting and
replay reservations.

Against the assumed 100,000 daily write allowance,
the estimated headroom is approximately 11,852 writes.

This estimate does not fully account for secondary
index amplification, interactive traffic, retries,
partial batches or all platform accounting behavior.

The replay reservation minimum was increased to
1,000 estimated rows to reduce repeated reservation
write overhead.

AI accounting tables use WITHOUT ROWID in their
new schema to reduce unnecessary index duplication.

Full-day production monitoring is required to validate
these assumptions.

No guarantee of uninterrupted free-tier operation
is made.

## 19. Architectural Trade-offs

| Decision | Benefit | Limitation |
|---|---|---|
| Cloudflare Workers | Low infrastructure maintenance | Runtime and platform limits |
| Durable Objects | Coordinated authoritative state | Per-object throughput bottleneck |
| SQLite | Integrated durable persistence | Storage partitioning required at scale |
| JSON match state | Fewer relational writes | Less flexible analytical querying |
| Periodic checkpoints | Reduced write consumption | State reconstruction overhead |
| Persistent event history | Reliable replay and recovery | Continuous storage growth |
| Removed secondary indexes | Reduced write amplification | Some historical queries require bounded scans |
| Native WebSockets | Direct real-time updates | Connection management complexity |
| Streaming replay | Reduced server-side buffering | Total replay reads remain proportional to history |
| Global replay budget | Protects shared read capacity | One client may consume shared capacity |
| Fixed-window rate limits | Simple persistent counters | Boundary bursts |
| Centralized User Object | Simple uniqueness enforcement | Authentication bottleneck |
| JWT authentication | Stateless token verification | No immediate revocation |
| Single administrator | Reduced provisioning complexity | Limited recovery and administration |
| Batched commentary storage | Reduced write overhead | Potential commentary delay |
| Proposed distributed fan-out | Horizontal connection scalability | Additional coordination and cost |

## 20. Current Limitations

- One continuously cycling simulated match.
- Simplified professional cricket rules.
- No Super Over.
- Single authoritative Match Durable Object for the demo.
- Direct WebSocket broadcasting rather than distributed gateway fan-out.
- Distributed durable outbox publication remains proposed.
- Long-term archival storage is not implemented.
- Global replay-budget limitations remain.
- Long-duration resource consumption is not fully verified.
- Continuous free-tier operation cannot be guaranteed.
- Password recovery and JWT revocation are not implemented.
- PBKDF2 work factor warrants further production security review.
- AI candidate selection may introduce semantic errors.
- AI commentary is asynchronous and quota-dependent.
- Browser speech and push features depend on platform permissions.
- Complete automated browser and accessibility testing remains outstanding.
- The 100,000-client distributed architecture has not been deployed or tested.

## 21. Development Verification

### Day 1 — December 23, 2026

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

### Day 2 — December 24, 2026

Completed:

- Cricket simulation and scoring implementation.
- Match lifecycle and automatic restart.
- SQLite delivery persistence.
- Checkpoint-based state recovery.
- Durable Object alarm scheduling.
- Cron-based alarm recovery.
- Match REST APIs.
- Native WebSocket broadcasting.
- Ordered replay and reconnection.
- Streaming historical replay.
- Replay budget protection.
- Commentary batch storage infrastructure.
- Administrator-only manual simulation.
- Production deployment.
- 1,382 automated tests across 47 files.
- 50-client production WebSocket benchmark.
- 500/500 live messages received.
- Maximum measured production delivery latency of 372 ms.
- Production WebSocket catch-up checks: 7/7.
- Production REST streaming checks: 9/9.
- Production administrator authorization checks: 6/6.
- Initial production resource monitoring.
- Durable Object error classification.

### Day 3 — AI and Fan Engagement

Completed:

- Fact-grounded commentary selection.
- Deterministic fallback commentary.
- Historical commentary recovery strategy.
- Centralized AI budget reservation and reconciliation.
- Prediction scoring and settlement.
- Persistent leaderboards.
- Moderated real-time chat.
- Grounded match Q&A.
- Innings highlights and summaries.
- 2,056 automated tests across 64 files.
- Production replay and WebSocket verification.

### Days 4 and 5 — Integrated Application

Completed:

- React frontend and responsive layouts.
- Authenticated fan interactions.
- Live client-side match state and replay recovery.
- Personal prediction history.
- Offline snapshot persistence and PWA support.
- Fan Pulse and catch-up summary.
- Lite Mode and optional audio commentary.
- Voice question interface.
- Push notification architecture and local delivery verification.
- Production frontend deployment.
- Production VAPID public-key verification.
- Dashboard duplication and navigation corrections.

### Final Verification Evidence

| Verification | Result |
|---|---:|
| Automated tests | 2,076 passed |
| Test files | 65 |
| Regression failures | 0 |
| Test duration | 10.46 seconds |
| Concurrent production WebSocket clients | 50 |
| Live messages | 500/500 |
| Maximum observed latency | 838 ms |
| Sequence errors | 0 |
| Duplicate messages | 0 |
| Personal prediction history integration | 8/8 |

The production load result is a controlled benchmark, not a sustained capacity guarantee.

### Remaining Verification

- Long-duration resource monitoring.
- Dedicated simultaneous prediction-submission stress testing.
- Comprehensive cross-browser and accessibility testing.
- Automated browser regression coverage.
- Production background push delivery confirmation.
- Larger distributed load testing.

## 22. Architectural Conclusion

The final integrated Krikbuzz Live application establishes a working full-stack, event-driven cricket experience with authoritative persistent state, automatic match progression, ordered WebSocket delivery, secure fan interactions and bounded AI processing.

The architecture has demonstrated successful delivery to 50 concurrent production WebSocket clients during controlled benchmarks.

The proposed 100,000-user architecture extends the authoritative event model through distributed gateways, hierarchical fan-out, durable publication and partitioned services.

The current implementation deliberately prioritizes correctness, resource efficiency and manageable operational complexity over premature infrastructure expansion.

Future capacity and cost claims must be supported by staged load testing and measured resource consumption.
