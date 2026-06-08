# Node.js Microservices — Orders & Invoices

Project originally introduced during a Rocketseat event. I extended it beyond the original scope: added full CRUD endpoints, completed the invoice lifecycle (the original subscriber was a stub that only logged messages), introduced a dead letter queue pattern for failed message handling, refactored both services to support dependency injection for testability, and wrote integration tests covering the HTTP layer.

## Architecture

Two independent Node.js services communicating asynchronously via RabbitMQ. Kong sits as an API gateway in front of both services. Distributed tracing across services via OpenTelemetry + Jaeger. Infrastructure as code with Pulumi targeting AWS ECS.

```
[Client] → [Kong API Gateway]
                ↓
         [app-orders]  ──→  RabbitMQ (orders queue)
                                      ↓
                             [app-invoices] → Postgres
                                      ↓ (on failure)
                             orders.dead-letter queue
```

### Services

| Service | Port | Responsibility |
|---|---|---|
| `app-orders` | 3333 | Creates orders, publishes `order.created` events |
| `app-invoices` | 3334 | Consumes events, persists invoices |
| Kong | 8000 | API gateway / reverse proxy |
| RabbitMQ | 5672 | Message broker |
| Jaeger | 16686 | Distributed tracing UI |

## Stack

- **Runtime** — Node.js 22 with native TypeScript (`--experimental-strip-types`)
- **HTTP** — Fastify + Zod validation
- **ORM** — Drizzle ORM + PostgreSQL
- **Messaging** — RabbitMQ via `amqplib`
- **Tracing** — OpenTelemetry SDK → Jaeger
- **API Gateway** — Kong (declarative config)
- **IaC** — Pulumi (AWS ECS + ALB)
- **Tests** — Vitest — 14 integration tests, broker mocked, real Postgres

## Running locally

**Prerequisites:** Docker, Node.js 22+

```bash
# Start RabbitMQ, Jaeger and Kong
docker compose up -d

# app-orders
cd app-orders
cp .env.example .env
docker compose up -d        # starts Postgres on :5482
npm install
npm run dev

# app-invoices (separate terminal)
cd app-invoices
cp .env.example .env
docker compose up -d        # starts Postgres on :5483
npm install
npm run dev
```

### Endpoints

```
POST   /orders              { "customerId": "<uuid>", "amount": <int> }
GET    /orders
GET    /orders/:id

GET    /invoices
GET    /invoices/:orderId
```

Via Kong API gateway (port 8000):
```
POST   http://localhost:8000/orders
GET    http://localhost:8000/orders
```

## Running tests

Tests require the Postgres containers to be running (`docker compose up -d` inside each service directory).
Broker is mocked — no RabbitMQ needed.

```bash
cd app-orders && npm test
cd app-invoices && npm test
```

## Dead Letter Queue

Failed invoice processing (parse errors, DB failures) routes messages to `orders.dead-letter` queue instead of silently dropping them. Both services declare the queue with the same arguments so RabbitMQ handles routing automatically on `nack`.

## Infrastructure

The `infra/` directory contains a Pulumi program that provisions the full stack on AWS: ECS cluster, task definitions, ALB, and service discovery. Deploy is automated via GitHub Actions on push to `main`.

```bash
cd infra
pulumi up --stack dev
```
