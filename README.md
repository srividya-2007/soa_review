# ProsumeX — Decentralized Renewable Energy P2P Trading Platform

> **ProsumeX** · Spring Boot Microservices + React 18 + PostgreSQL | KL University SOA Final Review 2026

A fully functional peer-to-peer renewable energy marketplace where **prosumers** list surplus solar/wind energy for sale, **consumers** purchase it at fair prices, and every trade is recorded in a **tamper-evident SHA-256 hash-chain ledger**.

---

## 🚀 Live Deployment (Vercel + AWS EC2)

| Service | URL |
|---|---|
| 🌐 **Frontend (Vercel — Permanent)** | https://soa-review.vercel.app |
| 🌐 **Frontend (AWS EC2)** | http://3.95.75.171:5173 |
| 🔍 **Eureka Dashboard** | http://3.95.75.171:8761 |
| 🔗 **API Gateway** | http://3.95.75.171:8080/actuator/health |
| 📋 **Auth Swagger UI** | http://3.95.75.171:8081/swagger-ui/index.html |
| 📋 **Market Swagger UI** | http://3.95.75.171:8083/swagger-ui/index.html |
| 📋 **Settlement Swagger UI** | http://3.95.75.171:8084/swagger-ui/index.html |

> **Cloud Infrastructure:** AWS EC2 `t3.large`, Ubuntu 22.04, 25 GiB — 9 Docker containers orchestrated via Docker Compose
> 
> **GitHub Repository:** https://github.com/srividya-2007/soa_review

---

## 🏆 Review Summary (KL University SOA Review 2 & Final Review)

| Metric | Implementation |
|---|---|
| Microservice Architecture | 6 services + Eureka discovery + API Gateway |
| JWT Authentication | HS384 tokens, role-based access, token validation endpoint |
| 2FA OTP Login | OTP sent via email, 5-min TTL, single-use |
| Cloud Deployment | AWS EC2 + Docker Compose (9 containers) |
| Unit Testing | JUnit 5 + Mockito + AssertJ — 5 service test suites |
| P2P Trading | Listings → Orders → Matching → Settlement → Ledger |

---

## 🏗️ Architecture

```
Browser (http://localhost:5173)
        │
        ▼
  [frontend] Nginx  5173 → 80
        │ /api/* → http://api-gateway:8080
        ▼
  [api-gateway] Spring Cloud Gateway  :8080
        │
        │── JwtAuthFilter (order=-1):
        │    Public:    /api/auth/register, /api/auth/login, /api/auth/refresh,
        │               /api/auth/validate, /api/auth/otp/send, /api/auth/otp/verify
        │    Protected: validate JWT → inject X-User-Id, X-User-Role, X-Trace-Id
        │
        │── /api/auth/**       → lb://auth-service       (8081)
        │── /api/prosumer/**   → lb://prosumer-service   (8082 / 8092)
        │── /api/market/**     → lb://market-service     (8083)
        └── /api/settlement/** → lb://settlement-service (8084)

  [discovery-server] Netflix Eureka  :8761
  [postgres] PostgreSQL 16  :5434 (host) → 5432 (container)
```

---

## 🛠️ Technologies

| Layer | Technology |
|---|---|
| Backend | Java 21, Spring Boot 3.2.5, Spring Cloud 2023.0.1 |
| API Gateway | Spring Cloud Gateway + Netflix Eureka |
| Auth | JWT HS384 (JJWT 0.12.x), BCrypt, Spring Security |
| Database | PostgreSQL 16, Spring Data JPA, Hibernate (ddl-auto: update) |
| Resilience | Resilience4j Circuit Breaker + Retry + TimeLimiter |
| Frontend | React 18, TypeScript, Vite 5, Zustand, React Query v5 |
| Forms | react-hook-form + zod |
| Charts | Recharts |
| Containerisation | Docker Compose (9 containers) |

---

## 📁 Project Structure

```
SOA_review/
├── .env                        ← Runtime secrets (never commit)
├── .env.example                ← Template for .env
├── docker-compose.yml          ← Orchestrates all 9 containers
├── init-db.sql                 ← Creates 4 PostgreSQL databases
├── README.md
├── PROJECT_CONTEXT.md
│
├── discovery-server/           ← Eureka server (port 8761)
├── api-gateway/                ← Spring Cloud Gateway (port 8080)
│   └── JwtAuthFilter.java      ← JWT validation + header injection
│
├── auth-service/               ← Registration, login, OTP, JWT (port 8081)
│   ├── AuthController.java     ← /register, /login, /refresh, /me, /validate, /otp/*
│   ├── AuthService.java        ← Business logic, role assignment
│   ├── JwtUtil.java            ← Token generation and validation
│   ├── OtpService.java         ← In-memory OTP with TTL (dev mode)
│   └── User.java               ← Entity: id, email, passwordHash, fullName, phone, role
│
├── prosumer-service/           ← Profile + telemetry (ports 8082, 8092)
├── market-service/             ← Listings, orders, matching (port 8083)
├── settlement-service/         ← Settlements + hash-chain ledger (port 8084)
│
└── frontend/                   ← React SPA, served by Nginx (port 5173)
    └── src/
        ├── pages/
        │   ├── LoginPage.tsx           ← Role-based redirect after login
        │   ├── RegisterPage.tsx        ← Role selection (PROSUMER/CONSUMER)
        │   ├── DashboardPage.tsx       ← Prosumer dashboard
        │   ├── ConsumerDashboardPage.tsx ← Consumer dashboard
        │   ├── AdminDashboardPage.tsx  ← Admin dashboard + user management
        │   ├── TestingPage.tsx         ← JWT validator + OTP demo + health checks
        │   ├── ListingsPage.tsx        ← Energy listings management
        │   ├── OrdersPage.tsx          ← Buy orders management
        │   ├── SettlementsPage.tsx     ← Settlement history
        │   ├── LedgerPage.tsx          ← Hash-chain ledger viewer
        │   ├── ProfilePage.tsx         ← Account + installation profile
        │   └── TelemetryPage.tsx       ← Energy readings + chart
        ├── store/authStore.ts          ← Zustand auth state (localStorage)
        └── api/
            ├── client.ts               ← Axios + auto-refresh on 401
            └── index.ts                ← Named API functions
```

---

## 🗄️ Database Configuration

Four separate PostgreSQL databases (one per service):

| Database | Service | Tables |
|---|---|---|
| `auth_db` | auth-service | `users` |
| `prosumer_db` | prosumer-service | `prosumer_profiles`, `telemetry_readings` |
| `market_db` | market-service | `energy_listings`, `energy_orders`, `energy_transactions` |
| `settlement_db` | settlement-service | `settlements`, `ledger_entries` |

Schema is managed by Hibernate `ddl-auto: update` — no manual migrations needed.

---

## ⚙️ Environment Variables

Create `.env` at the repo root (copy from `.env.example`):

```env
# Database
POSTGRES_USER=root
POSTGRES_PASSWORD=123456
POSTGRES_PORT=5434

# JWT — CHANGE THIS before production (min 32 bytes, random)
JWT_SECRET=change-me-to-a-256-bit-random-secret-string-before-production

# Service Ports
EUREKA_PORT=8761
GATEWAY_PORT=8080
AUTH_PORT=8081
PROSUMER_PORT=8082
MARKET_PORT=8083
SETTLEMENT_PORT=8084

# Eureka
EUREKA_URI=http://eureka:8761/eureka

# Email OTP (optional — leave commented for dev mode)
# MAIL_HOST=smtp.gmail.com
# MAIL_PORT=587
# MAIL_USERNAME=your-email@gmail.com
# MAIL_PASSWORD=your-app-password
```

> **Dev Mode OTP**: When email is not configured, the OTP is printed in the auth-service logs and also returned in the `/api/auth/otp/send` response as `devOtp`. **Remove this before production.**

---

## 🚀 Starting the Application

### Prerequisites
- Docker Desktop + WSL2 (Ubuntu) installed
- Run ALL docker commands from **WSL2 Ubuntu terminal** (PowerShell mangles JSON)

### Start all services

```bash
# In WSL2 Ubuntu:
cd '/mnt/c/Users/lanka_lc39l1s/OneDrive - K L University/Documents/SOA_review'

# First time (builds all images):
docker compose up --build

# Subsequent runs (uses cache):
docker compose up

# Reset all data (fresh start):
docker compose down -v && docker compose up --build
```

**First run takes ~5-10 minutes** (Maven downloads dependencies). Subsequent runs: ~2-3 min.

### Startup order (enforced by depends_on)
1. `prosumer-postgres` — healthcheck: pg_isready
2. `eureka-server` — healthcheck: wget actuator/health (start_period: 40s)
3-7. `auth-service`, `prosumer-service-1`, `prosumer-service-2`, `market-service`, `settlement-service`
8. `api-gateway`
9. `frontend`

### Stop
```bash
docker compose down          # Keep data
docker compose down -v       # Delete all data
```

---

## 🌐 Service URLs

| Service | URL |
|---|---|
| **Frontend** | http://localhost:5173 |
| **API Gateway** | http://localhost:8080 |
| **Eureka Dashboard** | http://localhost:8761 |
| **Auth Service** | http://localhost:8081 (internal) |
| **Prosumer Service** | http://localhost:8082 (internal) |
| **Market Service** | http://localhost:8083 (internal) |
| **Settlement Service** | http://localhost:8084 (internal) |

---

## 📡 API Endpoints

### Auth — Base: `POST/GET http://localhost:8080/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/register` | None | Register PROSUMER or CONSUMER |
| POST | `/login` | None | Login → JWT tokens |
| POST | `/refresh` | None | Refresh access token |
| GET | `/me` | JWT | Get current user |
| POST | `/validate` | None | Validate JWT + extract claims |
| POST | `/otp/send` | None | Generate OTP for email |
| POST | `/otp/verify` | None | Verify OTP code |
| GET | `/admin/users` | JWT (ADMIN) | List all users |
| GET | `/admin/stats` | JWT (ADMIN) | User count statistics |

### Prosumer — Base: `http://localhost:8080/api/prosumer`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/profile` | Create prosumer profile |
| GET | `/profile/me` | Get own profile |
| PUT | `/profile/me` | Update profile |
| POST | `/telemetry` | Ingest energy reading |
| GET | `/telemetry` | List readings (paginated) |
| GET | `/telemetry/summary` | Dashboard summary |

### Market — Base: `http://localhost:8080/api/market`

| Method | Endpoint | Description |
|---|---|---|
| POST | `/listings` | Create energy listing |
| GET | `/listings` | List OPEN listings |
| DELETE | `/listings/{id}` | Cancel listing |
| POST | `/orders` | Create buy order |
| GET | `/orders` | List own orders |
| POST | `/orders/{id}/match` | Trigger FIFO matching |
| DELETE | `/orders/{id}` | Cancel order |

### Settlement — Base: `http://localhost:8080/api/settlement`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/settlements` | List settlements |
| GET | `/settlements/summary` | Settlement totals |
| GET | `/ledger` | Paginated ledger entries |
| GET | `/verify` | Verify hash-chain integrity |

---

## 🔐 Authentication & Security

### Registration
1. POST `/api/auth/register` with `{ email, password, fullName, phone, role }`
2. Role must be `PROSUMER` or `CONSUMER` — `ADMIN` is blocked via public signup
3. Returns `{ accessToken, refreshToken, expiresIn, userId, role }`

### Login
1. POST `/api/auth/login` with `{ email, password }`
2. Returns same `AuthResponse` as registration
3. Frontend auto-redirects by role: PROSUMER → `/dashboard`, CONSUMER → `/consumer`, ADMIN → `/admin`

### JWT Details
- Algorithm: **HS384** (JJWT 0.12.x)
- Access token TTL: **15 minutes**
- Refresh token TTL: **7 days**
- Claims: `sub` (userId), `email`, `role`
- Gateway strips `Authorization` header; injects `X-User-Id`, `X-User-Role` for downstream services

### Creating an Admin User
Admins cannot self-register. After running `docker compose up`:
```bash
# In WSL2 — connect to the database and promote a user:
docker exec -it prosumer-postgres psql -U root -d auth_db
UPDATE users SET role = 'ADMIN' WHERE email = 'your-email@example.com';
\q
```

---

## 🔢 OTP Verification

### Dev Mode (no email server needed)
1. POST `/api/auth/otp/send` → `{ "email": "test@example.com" }`
2. Response includes `devOtp` field with the 6-digit code (also in service logs)
3. POST `/api/auth/otp/verify` → `{ "email": "test@example.com", "otp": "123456" }`

### OTP Rules
- Expires after **5 minutes**
- Max **5 incorrect attempts** before invalidation
- Cannot be reused after successful verification

---

## 🧪 JWT Token Validation Demo

POST `/api/auth/validate` — no authentication required:
```json
{ "token": "eyJhbGciOiJIUzM4NC..." }
```

Response:
```json
{
  "valid": true,
  "userId": "uuid",
  "email": "alice@prosumex.com",
  "role": "PROSUMER",
  "issuedAt": "2026-11-26T04:00:00Z",
  "expiresAt": "2026-11-26T04:15:00Z",
  "error": null
}
```

For expired tokens, `valid` is `false` and the claims are still returned for inspection.

---

## 🎯 Role-Based Dashboards

### Prosumer (`/dashboard`)
- Energy generation telemetry (kWh generated, consumed, surplus)
- Active listings and open buy orders
- Settlement history and total earnings
- How-to guide panel (collapsible)
- Quick actions: Create listing, Add telemetry reading

### Consumer (`/consumer`)
- Browse all OPEN energy listings with prices
- Place purchase orders and trigger matching
- Track order status and transaction history
- Settlement details and payment summary

### Admin (`/admin`)
- Platform user statistics (total, prosumers, consumers, admins)
- Market overview and listing status charts
- User management table with roles
- Microservice health endpoint links
- Ledger integrity status

---

## 🧪 Testing & Validation Page (`/testing`)

Accessible to all authenticated users. Tests include:

| Test | Expected Result |
|---|---|
| Login Authentication | PASS — JWT tokens issued |
| Duplicate Email | PASS — 409 Conflict |
| Valid JWT | PASS — Claims extracted |
| Invalid JWT | PASS — Rejected |
| Expired JWT | PASS — Error returned |
| Prosumer Endpoint | PASS — Data retrieved |
| Admin Endpoint (non-admin) | PASS — 403 Forbidden |
| Market Service Health | PASS / WARN |
| Settlement Service Health | PASS / WARN |
| OTP Send + Verify | PASS |

---

## 🐳 Docker Compose

9 containers total:
- `prosumer-postgres` — PostgreSQL 16
- `eureka-server` — Netflix Eureka
- `api-gateway` — Spring Cloud Gateway
- `auth-service` — Authentication
- `prosumer-service-1` — Load-balanced instance 1
- `prosumer-service-2` — Load-balanced instance 2
- `market-service` — Market engine
- `settlement-service` — Settlement + ledger
- `frontend` — React Nginx

---

## 📮 Postman

Import `ProsumeX.postman_collection.json` and `ProsumeX.postman_environment.json`.

New endpoints added to the collection:
- `POST {{base_url}}/api/auth/validate` — JWT validator
- `POST {{base_url}}/api/auth/otp/send` — Generate OTP
- `POST {{base_url}}/api/auth/otp/verify` — Verify OTP
- `GET {{base_url}}/api/auth/admin/users` — Admin users list
- `GET {{base_url}}/api/auth/admin/stats` — Admin stats

---

## ✅ Known Working E2E Flow

```
1. Register (PROSUMER) → JWT issued
2. Register (CONSUMER) → JWT issued
3. Prosumer creates listing: 10 kWh @ ₹5.50 → OPEN
4. Consumer places order: 10 kWh @ max ₹6.00 → OPEN
5. Consumer triggers match → FULLY_MATCHED, 10 kWh @ ₹5.50, total ₹55.00
6. Settlement created → LedgerEntry with SHA-256 hash
7. GET /api/settlement/verify → { status: "VALID", checkedCount: 1 }
```

---

## ⚠️ Known Issues

| Issue | Severity | Notes |
|---|---|---|
| OTP is in-memory only | Medium | Restart clears all OTPs; use Redis in production |
| JWT_SECRET is placeholder | High | Change to cryptographically random 256-bit key |
| Admin user must be manually promoted | Low | No admin self-registration by design |
| Chunk size warning in build | Info | Bundle is 833KB; acceptable for university demo |

---

## 👥 Roles Summary

| Role | Registration | Dashboard | Features |
|---|---|---|---|
| **PROSUMER** | Public signup (select role) | `/dashboard` | Create listings, view telemetry, track settlements |
| **CONSUMER** | Public signup (select role) | `/consumer` | Browse listings, place orders, view transactions |
| **ADMIN** | Manual DB promotion only | `/admin` | User management, platform monitoring, service health |
