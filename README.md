# Real-Time Incident Monitoring & Alerting Platform

A backend service that receives operational events from many services, checks them against rules stored in the database, opens an incident when a threshold is reached, and sends the incident notification in the background.

Stack: Node.js, TypeScript (strict), Express, PostgreSQL with Sequelize (ORM and migrations), Redis with BullMQ, Jest, Docker Compose.

## How it works in simple words

1. A service sends an event to `POST /api/events`.
2. The event is validated and saved in PostgreSQL. If the same `eventId` was already saved, nothing new is stored.
3. The rules for that service and event type are loaded from the database. If the number of events inside the time window reaches the threshold, an incident is created and the triggering events are linked to it.
4. In the same database transaction, a `notifications` row (status `PENDING`) is written for the incident.
5. After the transaction commits, a BullMQ job is added to Redis. The API request ends here; it never waits for the notification.
6. A worker picks up the job and delivers the notification (it is written to the logs), then marks the row `SENT`.

## Run it

### With Docker (recommended)

Requirements: Docker with Compose, and `make` (optional, the commands below show the plain `docker compose` equivalent).

```bash
cp .env.example .env        # then set DB_PASSWORD
make up                     # docker compose up --build -d
make logs                   # follow the api and worker logs
```

`make up` starts these containers on the `helicore` network:

| Service | What it is |
|---|---|
| `database` | PostgreSQL 16 (data in a named volume; creates the `DB_NAME` database) |
| `redis-database` | Redis 7 with append-only persistence |
| `migrate` | one-off job that runs the Sequelize migrations, then the seeders (3 rules) |
| `api` | the HTTP API on port 3000 (`RUN_WORKER=false`) |
| `worker` | the notification worker and sweeper (a BullMQ job scheduler, no timers in the app), a separate container |

The same `.env` file works for Docker and for running locally: Compose only overrides `DB_HOST` (`database`) and `REDIS_HOST` (`redis-database`) inside the containers.

Other commands (run `make help` for the full list):

| Command | Purpose |
|---|---|
| `make down` | stop and remove the containers (data is kept) |
| `make migrate` / `make migrate-undo` | run or undo the migrations |
| `make psql` | open a psql shell in the database container |
| `make test` | run the automated tests inside Docker |
| `make wipe` | stop everything and delete the stored data and local images |

The `Dockerfile` has two stages in the same style as Rewardify: `builder` (all dependencies, compiles TypeScript, used by the `tests` service) and `production` (only production dependencies, the compiled `dist`, the migrations, the seeders and `.sequelizerc`), both started through `tini`.

### Without Docker

Requirements: Node 20+, PostgreSQL, Redis.

```bash
make local-install          # npm install
cp .env.example .env        # set DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME and the Redis values
make local-migrate          # sequelize-cli db:migrate
npm run dev                 # API plus an in-process worker (RUN_WORKER=true)
```

To run the worker as its own process, set `RUN_WORKER=false` for the API and run `npm run dev:worker`.

### Code style

Prettier formats the code (`.prettierrc.json`: 80 columns, single quotes). Run `npm run format` to format and `npm run format:check` to only check.

### Tests

```bash
npm test
```

or in Docker with `make test`.

The tests use a real PostgreSQL database and a real Redis. Before the tests start, Jest creates the database if it does not exist and runs the migrations (`tests/globalSetup.ts`). The database is `TEST_DB_NAME` when set, otherwise `DB_NAME`; any name works. Each test file uses its own BullMQ queue name. **The tests clear the tables in that database**, so set `TEST_DB_NAME` if you want to keep the data in `DB_NAME`.

## API

All responses have the shape `{ "success": true, "message": "...", "data": ... }` or `{ "success": false, "error": { "code", "message", "details" } }`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/events` | ingest an event (201 new, 409 duplicate `EVENT_ALREADY_EXISTS`, 400 invalid) |
| POST | `/api/rules` | create a rule |
| GET | `/api/rules` | list rules |
| PATCH | `/api/rules/:id` | change a rule (any field) |
| GET | `/api/incidents` | list incidents, filters `status`, `service`, `limit`, `page` |
| GET | `/api/incidents/:id` | incident with its rule and events |
| PATCH | `/api/incidents/:id/acknowledge` | OPEN to ACKNOWLEDGED |
| PATCH | `/api/incidents/:id/resolve` | OPEN or ACKNOWLEDGED to RESOLVED |
| GET | `/api/dashboard/stats` | totals, events by severity, active/resolved incidents, most failing service, recent incidents |
| GET | `/api/health` | database check |

Ids (`:id` in the paths above) are positive whole numbers. They are `BIGINT` in PostgreSQL and are returned as strings in JSON, for example `"id": "12"`. An id that is not a number gets a 400, and an unknown id gets a 404.

A Postman collection is in [docs/postman_collection.json](docs/postman_collection.json). Fill the `ruleId` and `incidentId` collection variables with ids from `GET /api/rules` and `GET /api/incidents` before running the requests that use them.

Example event:

```json
{
  "eventId": "evt-10001",
  "service": "payment-service",
  "eventType": "PAYMENT_FAILURE",
  "severity": "CRITICAL",
  "message": "Payment gateway request failed",
  "metadata": { "gateway": "example-gateway" },
  "occurredAt": "2026-12-01T10:15:00.000Z"
}
```

`eventId` is required: the sender chooses it, and sending the same one again is how duplicates are recognised. A request without it gets a 400. `occurredAt` defaults to the current time.

Initial rules (seeded by `seeders/20261201000001-seed-rules.js`):

| Service | Event type | Condition | Incident severity |
|---|---|---|---|
| payment-service | PAYMENT_FAILURE | 5 events in 60 s | CRITICAL |
| authentication-service | LOGIN_FAILURE | 10 events in 60 s | HIGH |
| api-service | HIGH_LATENCY | 5 events in 60 s | WARNING |

## Database schema

```mermaid
erDiagram
    rules ||--o{ incidents : triggers
    incidents ||--o{ incident_events : has
    events ||--o{ incident_events : "is part of"
    incidents ||--|| notifications : has

    rules {
        bigint id PK
        text service
        text event_type
        int threshold_count
        int window_seconds
        severity severity
        bool enabled
    }
    events {
        bigint id PK
        text event_id UK
        text service
        text event_type
        severity severity
        text message
        jsonb metadata
        timestamptz occurred_at
        timestamptz received_at
    }
    incidents {
        bigint id PK
        bigint rule_id FK
        text service
        severity severity
        incident_status status
        timestamptz created_at
        timestamptz acknowledged_at
        timestamptz resolved_at
    }
    incident_events {
        bigint incident_id PK
        bigint event_id PK
    }
    notifications {
        bigint id PK
        bigint incident_id UK
        notification_status status
        int attempts
        text last_error
        timestamptz delivered_at
    }
```

Important constraints and indexes (see the files in `migrations/`):

- `events.event_id` is UNIQUE: this is what makes ingestion idempotent.
- `uniq_active_incident` is a partial UNIQUE index on `incidents (rule_id, service) WHERE status <> 'RESOLVED'`: the database itself refuses a second active incident for the same rule and service, while a resolved incident does not block a new one.
- `idx_events_window (service, event_type, occurred_at)` serves the window count.
- `notifications.incident_id` is UNIQUE: one notification per incident.
- `idx_notifications_pending` is a partial index used by the sweeper.

## Architecture and key decisions

```
client -> POST /api/events -> [transaction: insert event, lock rule, count window, create incident + notification row]
                                   | commit
                                   v
                          BullMQ job (Redis)  <---- sweeper re-queues PENDING rows
                                   |
                                   v
                              worker: lock notification row, deliver, mark SENT
```

Layers: routes, controllers (thin), services (business logic and SQL), middleware (centralised errors), queue and worker. Controllers receive their dependencies (`pool`, `publisher`) through `createApp`, which also makes the app easy to test.

**Idempotent ingestion.** `EventModel.bulkCreate([...], { ignoreDuplicates: true })`, which runs `INSERT ... ON CONFLICT DO NOTHING` against the unique `event_id`. Only when a row was really inserted are the rules evaluated, so duplicates can never inflate a count. A duplicate is rejected with `409 EVENT_ALREADY_EXISTS`, and nothing else is created. The unique index also protects against the same event arriving concurrently.

**No duplicate active incidents under concurrency.** Evaluation runs in the ingestion transaction. The matching rule rows are selected `FOR UPDATE`, so requests for the same rule are processed one after another. Each request then checks for an active incident, counts events in the window (it sees everything committed by the requests that went before it) and creates the incident only if the threshold is reached. If an incident was already created, the check finds it and does nothing. The partial unique index is the final safety net and the insert uses `ON CONFLICT DO NOTHING` on it.

**The window.** The window ends at the newest `occurred_at` stored for that service and event type and reaches `windowSeconds` back. Using the event times (instead of the server clock) gives the same result for replayed or slightly delayed events, and it does not matter in which order concurrent requests are processed. Events that already belong to an earlier incident of the same rule are not counted again, so a resolved incident cannot immediately re-trigger from its own old events; a new incident needs a fresh set of qualifying events. Counting is done in PostgreSQL, so it does not depend on Redis.

**Notifications (outbox style).** The `notifications` row is written in the same transaction as the incident, so an incident can never exist without its pending notification. The BullMQ job is added after the commit with `jobId = incident-<incidentId>` (BullMQ does not accept plain integer job ids), so adding it twice never creates two jobs.

**Retries and no duplicate side effects.** The worker runs with 5 attempts and exponential backoff (configurable). Delivery happens inside a transaction that holds a row lock on the notification; the row is marked `SENT` in the same transaction. A retry or a second worker finds `SENT` and does nothing. If delivery throws, the transaction rolls back, the error is stored in `last_error`, and BullMQ retries.

**Worker restart and Redis outages.** Jobs live in Redis and are recovered by BullMQ after a restart. If Redis is down when an incident is created, the incident and its `PENDING` notification are already saved, and the request still succeeds (the queue's offline queue is disabled, so publishing fails instead of waiting for Redis). A sweeper in the worker (at start-up and every `SWEEP_INTERVAL_MS`) re-publishes every `PENDING` notification and retries jobs that exhausted their attempts, so nothing stays lost.

**Ids.** Every table uses an auto-increment `BIGINT` primary key. It is 8 bytes, keeps inserts append-only (no random index page splits like random UUIDs) and is easy to read in logs. The trade-off is that ids are guessable and reveal how many rows exist, which is acceptable here because the API has no authentication. BullMQ does not accept plain integer job ids, so the notification job id is `incident-<incidentId>`.

**Rules are data.** Rules live in PostgreSQL and are changed with the API. A rule is unique per service and event type.

**Sequelize.** Models live in `src/db/models` (one file per model; the row shapes are plain interfaces in `src/interfaces/model.interface.ts`), schema changes are `sequelize-cli` migrations in `migrations/`. The concurrency-sensitive parts use Sequelize features directly: `bulkCreate({ ignoreDuplicates: true })` (which becomes `ON CONFLICT DO NOTHING`), `lock: transaction.LOCK.UPDATE` (`SELECT ... FOR UPDATE`) and explicit `transaction.commit()` / `transaction.rollback()`. The partial unique index is created in the migration because Sequelize models cannot describe it.

## Known limitations

- **Test run status.** The Jest suite (about 50 cases in `tests/`) is written to cover every area in the assessment: ingestion and validation, idempotency, threshold evaluation, concurrent processing, acknowledge and resolve, and notification retry, worker restart and Redis outage. It needs a real PostgreSQL and a real Redis, and these could not be started in the environment where the last changes were made. The project type-checks (`tsc --noEmit` passes for `src` and `tests`), but the suite itself has not been re-run after the latest refactoring (models split per file, constants and interfaces folders, explicit transactions). Run `make test` before relying on it. Intended next step: run the suite in CI with PostgreSQL and Redis as service containers, so every change is verified automatically.
- **Timing-based tests.** The retry, worker restart and Redis outage tests wait for real BullMQ backoff and sweeper timers. They poll for the expected state with a bounded wait (`waitFor`, 10 seconds) and use short backoff intervals, but they can still be slow or flaky on a heavily loaded machine. Intended improvement: inject a clock into the sweeper and the queue settings so these tests do not depend on real time.
- **Publishing while Redis is unreachable.** The queue publish has no timeout, so if Redis is down, an ingest request waits for it and can stall until Redis returns (checked by pointing the publisher at a closed port: it never returned). The event, the incident and its `PENDING` notification are already committed before the publish, so nothing is lost, and the sweeper delivers the notification once Redis is back. The Redis outage tests use a fake publisher that throws, so they do not cover this stall. Intended improvement: a short publish timeout, or leave publishing to the sweeper only.
- **No load or soak test.** Concurrency is proven with 10 to 12 parallel requests, not with sustained load. Intended improvement: a k6 or autocannon script that sends thousands of events across services and checks that incident counts stay correct.
- Delivery is "at least once" for the external call and "exactly once" for the stored result. A crash after the notification was logged but before the transaction commits would log it again on retry. A real provider call should receive the incident id as an idempotency key.
- Because the window ends at the newest event, an event with a timestamp far in the future (a wrong clock on the sender) moves the window and can hide older events.
- No authentication on the API, because it was not part of the task.
- Migrations are written in JavaScript because `sequelize-cli` runs plain JS files.

## Project structure

```
migrations/      sequelize-cli migrations (one file per table)
seeders/         sequelize-cli seeders (initial rules)
src/
  app.ts, server.ts, worker.ts
  config/        environment settings
  constants/     HTTP codes, statuses, queue and validation limits, error
                 catalogues (error.constants = common, incident.errors and
                 rule.errors = per service)
  interfaces/    shared types and interfaces (one file per area)
  db/            Sequelize instance; db/models has one file per model, each with its own associations
  controllers/   thin HTTP handlers
  services/      events, rules, incidents, notifications, dashboard
  queues/        BullMQ publisher
  workers/       notification worker and sweeper
  middleware/    centralised error handling
  validators/    Joi schemas (one file per area)
  utils/         errors, response helper, logger
tests/           Jest tests (real PostgreSQL and Redis)
docs/            Postman collection
```
