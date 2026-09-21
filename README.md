# ProsumeX — Peer Energy Trading Platform

A microservices-based platform where prosumers trade surplus renewable energy peer-to-peer with tamper-evident hash-chained settlement records.

## Architecture

```
┌─────────────────────────────────┐
│       React Frontend :5173      │
└────────────────┬────────────────┘
                 │
┌────────────────▼────────────────┐
│    API Gateway :8080             │  JWT auth, routing, X-Trace-Id
└──┬──────────┬────────┬──────────┘
   │          │        │         │
:8081      :8082    :8083     :8084
Auth      Prosumer  Market  Settlement
Service   Service   Service  Service
           :8092
          (LB replica)
                 │
         Eureka Discovery :8761
```

## Services

| Service | Port | Responsibility |
|---------|------|---------------|
| Eureka | 8761 | Service registry |
| API Gateway | 8080 | JWT validation, routing |
| Auth Service | 8081 | Register, login, JWT issuance |
| Prosumer Service | 8082/8092 | Profiles, telemetry |
| Market Service | 8083 | Listings, orders, matching |
| Settlement Service | 8084 | Settlement + hash ledger |
| Frontend | 5173 | React UI |

## Quick Start

### Prerequisites
- Docker + Docker Compose
- Java 21 (for local dev)
- Node 20 (for local frontend dev)

### 1. Configure environment

```bash
cp .env.example .env
# Edit .env — set JWT_SECRET to a secure 32+ char random string
```

### 2. Run everything with Docker Compose

```bash
docker-compose up --build
```

Open [http://localhost:5173](http://localhost:5173)

### 3. Local development (without Docker)

**Start PostgreSQL** (or use Docker just for postgres):
```bash
docker-compose up -d postgres
```

**Start Eureka:**
```bash
cd discovery-server && mvn spring-boot:run
```

**Start each service (separate terminals):**
```bash
cd auth-service       && mvn spring-boot:run
cd prosumer-service   && mvn spring-boot:run
cd market-service     && mvn spring-boot:run
cd settlement-service && mvn spring-boot:run
cd api-gateway        && mvn spring-boot:run
```

**Start frontend:**
```bash
cd frontend && npm install && npm run dev
```

**Load balancing demo (second prosumer instance):**
```bash
cd prosumer-service && mvn spring-boot:run --server.port=8092
```

## API Documentation

Swagger UI available at each service:
- Auth: `http://localhost:8081/swagger-ui.html`
- Prosumer: `http://localhost:8082/swagger-ui.html`
- Market: `http://localhost:8083/swagger-ui.html`
- Settlement: `http://localhost:8084/swagger-ui.html`

All endpoints are also accessible via the gateway at `http://localhost:8080/api/...`

## Key Flows

### Create and Match a Trade

```bash
# 1. Register a seller
curl -X POST http://localhost:8080/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"seller@x.com","password":"pass123","fullName":"Seller"}'

# 2. Ingest telemetry (establish surplus)
curl -X POST http://localhost:8080/api/prosumer/telemetry \
  -H 'Authorization: Bearer <token>' \
  -H 'Content-Type: application/json' \
  -d '{"generatedKwh":20,"consumedKwh":5,"source":"SIMULATED"}'

# 3. Create a listing
curl -X POST http://localhost:8080/api/market/listings \
  -H 'Authorization: Bearer <seller-token>' \
  -H 'Content-Type: application/json' \
  -d '{"energyAmountKwh":10,"pricePerKwh":5.50}'

# 4. Register a buyer and place an order
curl -X POST http://localhost:8080/api/market/orders \
  -H 'Authorization: Bearer <buyer-token>' \
  -H 'Content-Type: application/json' \
  -d '{"requestedEnergyKwh":10,"maximumPricePerKwh":6.00}'

# 5. Trigger matching
curl -X POST http://localhost:8080/api/market/orders/<orderId>/match \
  -H 'Authorization: Bearer <buyer-token>'

# 6. Verify ledger
curl http://localhost:8080/api/settlement/verify \
  -H 'Authorization: Bearer <token>'
```

## Running Tests

```bash
# Market Service — Matching algorithm tests
mvn test -pl market-service

# Settlement Service — Hash chain tests
mvn test -pl settlement-service
```

## Design Decisions

| Decision | Choice | Reason |
|----------|--------|--------|
| Matching scope | Multi-listing FIFO | Orders filled across N listings until complete |
| Concurrency | Optimistic locking (`@Version`) | Prototype-appropriate; retry on conflict |
| Settlement | Synchronous REST | Prototype scope; upgrade to Kafka for production |
| Ledger chain | Global | Single ordered sequence |
| Dashboard | Per-prosumer | Scoped to logged-in user |
| Real-time | 15s polling | Simpler than WebSocket for prototype |

## Hash Chain Format

```
SHA-256(transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash)
```

- All `BigDecimal` values serialized via `.toPlainString()`
- Genesis `previousHash` = `"0".repeat(64)`
- Fields pipe-delimited (`|`) for unambiguous concatenation

## Project Structure

```
SOA_review/
├── discovery-server/       # Eureka
├── api-gateway/            # Spring Cloud Gateway + JWT filter
├── auth-service/           # Register/Login/JWT
├── prosumer-service/       # Profile + Telemetry
├── market-service/         # Listings, Orders, Matching
├── settlement-service/     # Settlement + Ledger
├── frontend/               # React 18 + Vite
├── docker-compose.yml
├── init-db.sql
└── .env.example
```
