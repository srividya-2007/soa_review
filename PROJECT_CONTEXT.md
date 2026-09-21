# PROJECT_CONTEXT.md
> **AI AGENT: READ THIS FILE FIRST BEFORE TOUCHING ANYTHING.**
> Last synchronized: 2026-09-21 23:28 IST
> All information below is sourced from actual file inspection — not assumptions.

---

## 1. PROJECT OVERVIEW

| Field | Value |
|-------|-------|
| **Name** | ProsumeX — Prosumer Energy Trading Platform |
| **Purpose** | P2P renewable-energy marketplace where prosumers (rooftop solar, wind) list surplus energy for sale and buy from each other. Trades are auto-matched, settled, and recorded in a tamper-evident SHA-256 hash-chain ledger. |
| **Architecture** | Spring Boot microservices + Spring Cloud Gateway + Eureka discovery |
| **Backend** | Java 21, Spring Boot 3, Spring Cloud 2023 |
| **Frontend** | React 18 + TypeScript + Vite + vanilla CSS |
| **Database** | PostgreSQL 16 (separate DB per service) |
| **Containerisation** | Docker Compose, multi-stage Maven Dockerfile builds |
| **Service Communication** | REST/HTTP via Eureka load-balanced RestTemplate |
| **Git Repository** | https://github.com/srividya-2007/soa_review.git (branch: main) |

---

## 2. COMPLETE PROJECT STRUCTURE

```
SOA_review/                         <- repo root
+-- .env                            <- Runtime secrets/ports (DO NOT COMMIT, in .gitignore)
+-- .env.example                    <- Template for .env
+-- .gitignore                      <- Ignores .env, target/, node_modules/, dist/, etc.
+-- docker-compose.yml              <- Orchestrates all 9 containers
+-- init-db.sql                     <- Creates 4 PostgreSQL databases on first run
+-- README.md
+-- PROJECT_CONTEXT.md              <- THIS FILE
|
+-- discovery-server/               <- Eureka server (port 8761)
|   +-- Dockerfile
|   +-- src/.../DiscoveryServerApplication.java
|
+-- api-gateway/                    <- Spring Cloud Gateway (port 8080)
|   +-- Dockerfile
|   +-- src/.../ApiGatewayApplication.java
|   +-- src/.../filter/JwtAuthFilter.java   <- JWT validation + header injection
|   +-- src/main/resources/application.yml
|
+-- auth-service/                   <- Registration, login, JWT (port 8081)
|   +-- Dockerfile
|   +-- src/.../AuthServiceApplication.java
|   +-- src/.../config/SecurityConfig.java
|   +-- src/.../controller/AuthController.java
|   +-- src/.../dto/ AuthResponse, LoginRequest, RegisterRequest
|   +-- src/.../entity/User.java
|   +-- src/.../exception/GlobalExceptionHandler.java
|   +-- src/.../repository/UserRepository.java
|   +-- src/.../security/JwtUtil.java
|   +-- src/.../service/AuthService.java
|   +-- src/main/resources/application.yml
|
+-- prosumer-service/               <- Profile + telemetry (ports 8082, 8092)
|   +-- Dockerfile
|   +-- src/.../ProsumerServiceApplication.java
|   +-- src/.../controller/ProsumerController.java
|   +-- src/.../dto/ ProfileRequest, TelemetryRequest, TelemetrySummaryResponse
|   +-- src/.../entity/ ProsumerProfile, TelemetryReading
|   +-- src/.../exception/GlobalExceptionHandler.java
|   +-- src/.../repository/ ProsumerProfileRepository, TelemetryReadingRepository
|   +-- src/.../service/ProsumerService.java
|   +-- src/main/resources/application.yml
|
+-- market-service/                 <- Listings, orders, matching (port 8083)
|   +-- Dockerfile
|   +-- src/.../MarketServiceApplication.java
|   +-- src/.../client/SettlementServiceClient.java  <- HTTP call to settlement
|   +-- src/.../controller/MarketController.java
|   +-- src/.../dto/ ListingRequest, OrderRequest, MatchResult
|   +-- src/.../entity/ EnergyListing (@Version), EnergyOrder, EnergyTransaction
|   +-- src/.../exception/GlobalExceptionHandler.java
|   +-- src/.../repository/ EnergyListingRepository, EnergyOrderRepository, EnergyTransactionRepository
|   +-- src/.../service/ MarketService, MatchingService
|   +-- src/main/resources/application.yml
|
+-- settlement-service/             <- Settlements + hash-chain ledger (port 8084)
|   +-- Dockerfile
|   +-- src/.../SettlementServiceApplication.java
|   +-- src/.../controller/SettlementController.java
|   +-- src/.../dto/ SettlementRequest, SettlementSummaryResponse
|   +-- src/.../entity/ Settlement, LedgerEntry
|   +-- src/.../exception/GlobalExceptionHandler.java
|   +-- src/.../repository/ SettlementRepository, LedgerEntryRepository
|   +-- src/.../service/ SettlementService, LedgerService
|   +-- src/main/resources/application.yml
|
+-- frontend/                       <- React SPA, served by Nginx (port 5173)
    +-- Dockerfile
    +-- nginx.conf
    +-- package.json
    +-- vite.config.ts
    +-- src/
        +-- main.tsx
        +-- App.tsx                 <- Route definitions
        +-- index.css               <- Global styles (~19KB)
        +-- api/
        |   +-- client.ts           <- Axios + JWT interceptors + auto-refresh
        |   +-- index.ts            <- Named API functions per service
        +-- store/
        |   +-- authStore.ts        <- Zustand store (persisted to localStorage)
        +-- components/
        |   +-- layout/Layout.tsx   <- Sidebar shell
        |   +-- common/ProtectedRoute.tsx
        +-- pages/
            LoginPage, RegisterPage, DashboardPage, ListingsPage, OrdersPage,
            SettlementsPage, LedgerPage, ProfilePage, TelemetryPage, AdminDashboardPage
```

---

## 3. ARCHITECTURE

```
Browser (http://localhost:5173)
        |
        v
  [frontend] Nginx  5173->80
        | /api/* -> http://api-gateway:8080
        v
  [api-gateway] Spring Cloud Gateway  port 8080
        |
        |-- JwtAuthFilter (order=-1):
        |    Public:    /api/auth/register, /api/auth/login, /api/auth/refresh
        |    Protected: validate JWT, strip Authorization, inject:
        |               X-User-Id, X-User-Role, X-Trace-Id
        |
        |-- /api/auth/**       -> lb://auth-service       (8081)
        |-- /api/prosumer/**   -> lb://prosumer-service   (8082 / 8092)
        |-- /api/market/**     -> lb://market-service     (8083)
        +-- /api/settlement/** -> lb://settlement-service (8084)

  [discovery-server] Netflix Eureka  port 8761
        All microservices self-register. Gateway uses lb:// URIs resolved via Eureka.

  [prosumer-postgres] PostgreSQL 16  port 5432
        auth_db       -> auth-service
        prosumer_db   -> prosumer-service-1, prosumer-service-2
        market_db     -> market-service
        settlement_db -> settlement-service

Service-to-service call (sync HTTP via Eureka):
  market-service -> settlement-service
  via SettlementServiceClient (RestTemplate + lb://settlement-service)
  endpoint: POST /api/settlement/settlements  (called on every successful match)
```

### Request/Data Flow (Happy Path)
```
1. Register   -> POST /api/auth/register -> JWT issued
2. Login      -> POST /api/auth/login    -> JWT issued
3. Seller creates listing -> POST /api/market/listings  -> EnergyListing(OPEN) saved
4. Buyer places order     -> POST /api/market/orders    -> EnergyOrder(OPEN) saved
5. Trigger match          -> POST /api/market/orders/{id}/match
                          -> MatchingService: FIFO scan of OPEN listings (createdAt ASC)
                          -> Creates EnergyTransaction
                          -> Calls SettlementServiceClient.settle()
                          -> SettlementService: creates Settlement + appends LedgerEntry
                          -> Returns MatchResult{FULLY_MATCHED, matches=[...]}
6. Verify ledger          -> GET /api/settlement/verify
                          -> LedgerService walks chain, checks previousHash linkage
                          -> Returns {status:"VALID", checkedCount:N}
```

---

## 4. ALL SERVICES

### 4.1 discovery-server
Container: eureka-server | Port: 8761
Purpose: Service registry. All services register here. Gateway resolves lb:// via Eureka.
Healthcheck: wget actuator/health, start_period: 40s
Database: None

### 4.2 api-gateway
Container: api-gateway | Port: 8080
Key class: JwtAuthFilter (GlobalFilter, order=-1)
Public paths (no auth): /api/auth/register, /api/auth/login, /api/auth/refresh
Protected: validates HS384 JWT, strips Authorization, adds X-User-Id, X-User-Role, X-Trace-Id
Env vars: JWT_SECRET, EUREKA_URI | Database: None

### 4.3 auth-service
Container: auth-service | Port: 8081 (internal)
Key classes: AuthService, JwtUtil, SecurityConfig, GlobalExceptionHandler
JWT: HS384 (JJWT 0.12.x), Access TTL=900s, Refresh TTL=604800s
Password: BCryptPasswordEncoder
Env vars: JWT_SECRET, SPRING_DATASOURCE_*, EUREKA_URI
Database: auth_db -> table: users

### 4.4 prosumer-service (2 instances)
Containers: prosumer-service-1 (8082), prosumer-service-2 (8092)
Both register as "prosumer-service" in Eureka -> round-robin load balanced
Key classes: ProsumerController, ProsumerService
Entities: ProsumerProfile, TelemetryReading
Database: prosumer_db

### 4.5 market-service
Container: market-service | Port: 8083 (internal)
Key classes: MarketController, MarketService, MatchingService, SettlementServiceClient
Entities: EnergyListing (@Version optimistic lock), EnergyOrder, EnergyTransaction
Matching: Multi-listing FIFO fill, 3x retry on OptimisticLockException
Resilience4j: CircuitBreaker + Retry + TimeLimiter on settlementService calls
Database: market_db

### 4.6 settlement-service
Container: settlement-service | Port: 8084 (internal)
Key classes: SettlementController, SettlementService, LedgerService
Entities: Settlement, LedgerEntry
Ledger hash: SHA-256 of "transactionId|buyerId|sellerId|energyKwh|totalAmount|previousHash"
Genesis previousHash: "0000...0000" (64 zeros)
Database: settlement_db

### 4.7 frontend
Container: frontend | Port: 5173 (host) -> 80 (Nginx)
Framework: React 18 + TypeScript + Vite 5
State: Zustand v4 (localStorage key: prosumex-auth)
HTTP: Axios + auto-refresh on 401
Data fetching: TanStack React Query v5
Forms: react-hook-form + zod
Charts: Recharts | Icons: lucide-react

---

## 5. API DOCUMENTATION

### Auth (/api/auth/*)
| Method | Endpoint | Auth | Request Body | Response |
|--------|----------|------|--------------|----------|
| POST | /api/auth/register | None | {email, password, fullName} | {accessToken, refreshToken, expiresIn, userId, role} |
| POST | /api/auth/login | None | {email, password} | {accessToken, refreshToken, expiresIn, userId, role} |
| POST | /api/auth/refresh | None | {refreshToken} | {accessToken, refreshToken, expiresIn, userId, role} |
| GET | /api/auth/me | JWT | — | {id, email, fullName, role, createdAt} |

### Prosumer (/api/prosumer/*)
| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| POST | /api/prosumer/profile | JWT | Create profile |
| GET | /api/prosumer/profile/me | JWT | Get own profile |
| PUT | /api/prosumer/profile/me | JWT | Update profile |
| GET | /api/prosumer/profile/{id} | Internal | Get profile by ID |
| GET | /api/prosumer/profile/{id}/surplus | Internal | Available surplus kWh |
| POST | /api/prosumer/telemetry | JWT | Ingest telemetry |
| GET | /api/prosumer/telemetry | JWT | List readings (paginated) |
| GET | /api/prosumer/telemetry/latest | JWT | Latest reading |
| GET | /api/prosumer/telemetry/summary | JWT | Dashboard summary |

### Market (/api/market/*)
| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| POST | /api/market/listings | JWT | Create listing |
| GET | /api/market/listings | JWT | List OPEN listings (paginated) |
| GET | /api/market/listings/{id} | JWT | Get listing |
| DELETE | /api/market/listings/{id} | JWT | Cancel listing (seller only) |
| POST | /api/market/orders | JWT | Create buy order |
| GET | /api/market/orders | JWT | List own orders (paginated) |
| GET | /api/market/orders/{id} | JWT | Get order |
| POST | /api/market/orders/{id}/match | JWT | Trigger matching |
| DELETE | /api/market/orders/{id} | JWT | Cancel order |

Match response example:
  {"orderId":"uuid","matchingStatus":"FULLY_MATCHED","matches":[{"transactionId":"uuid","buyer":"uuid","seller":"uuid","energyKwh":10.0,"pricePerKwh":5.5,"totalAmount":55.0}]}

### Settlement (/api/settlement/*)
| Method | Endpoint | Auth | Purpose |
|--------|----------|------|---------|
| POST | /api/settlement/settlements | Internal | Create settlement (market calls this) |
| GET | /api/settlement/settlements | JWT | List settlements for current user |
| GET | /api/settlement/settlements/{id} | JWT | Get settlement |
| GET | /api/settlement/settlements/summary | JWT | Dashboard summary |
| GET | /api/settlement/ledger | JWT | Paginated ledger (newest first) |
| GET | /api/settlement/verify | JWT | Verify hash-chain integrity |

Verify response: {"status":"VALID","checkedCount":1,"firstInvalidSettlementId":null}

---

## 6. DATABASE

PostgreSQL 16 Alpine. One cluster, 4 databases created by init-db.sql on first run.

### auth_db
Table: users
  id UUID PK, email VARCHAR UNIQUE, password_hash VARCHAR, full_name VARCHAR,
  role ENUM(PROSUMER, ADMIN), created_at TIMESTAMP

### prosumer_db
Table: prosumer_profiles
  id UUID PK, user_id UUID UNIQUE, full_name, address, installation_type,
  installed_capacity_kw NUMERIC, available_surplus_kwh NUMERIC, created_at, updated_at

Table: telemetry_readings
  id UUID PK, profile_id UUID FK, generated_kwh, consumed_kwh, exported_kwh,
  battery_level_pct, recorded_at TIMESTAMP

### market_db
Table: energy_listings
  id UUID PK, seller_id UUID, energy_amount_kwh, available_amount_kwh, price_per_kwh,
  status ENUM(OPEN,PARTIALLY_FILLED,FILLED,CANCELLED), version INT (optimistic lock),
  created_at, updated_at

Table: energy_orders
  id UUID PK, buyer_id UUID, requested_energy_kwh, remaining_energy_kwh,
  maximum_price_per_kwh, status ENUM(OPEN,PARTIALLY_MATCHED,MATCHED,CANCELLED),
  created_at, updated_at

Table: energy_transactions
  id UUID PK, order_id UUID FK, listing_id UUID FK, buyer_id UUID, seller_id UUID,
  energy_kwh, price_per_kwh, total_amount,
  settlement_status ENUM(PENDING,COMPLETED,FAILED), created_at

### settlement_db
Table: settlements
  id UUID PK, transaction_id UUID UNIQUE, buyer_id UUID, seller_id UUID,
  energy_kwh, price_per_kwh, total_amount, status ENUM(INITIATED,COMPLETED,FAILED), created_at

Table: ledger_entries
  id UUID PK, settlement_id UUID FK, sequence_number BIGINT UNIQUE,
  transaction_hash VARCHAR(64), previous_hash VARCHAR(64), created_at

ORM: Spring Data JPA, ddl-auto: update (Hibernate manages schema).

---

## 7. AUTHENTICATION & SECURITY

### Registration
1. POST /api/auth/register -> AuthController.register()
2. AuthService: check duplicate email (existsByEmail)
3. BCrypt-hash password, save user
4. Issue accessToken (HS384, 15 min) + refreshToken (HS384, 7 days)
5. Return AuthResponse

### Login
1. POST /api/auth/login -> AuthService.login()
2. Fetch user by email, BCrypt match
3. Issue new tokens, return

### JWT
Algorithm: HS384 (JJWT 0.12.x)
Secret: JWT_SECRET env var (must be >= 32 bytes)
Access token claims: sub=userId, email, role
Refresh token claims: sub=userId, type="refresh"

### Gateway Filter (JwtAuthFilter)
- Order: -1 (first filter to run)
- Public: /api/auth/register, /api/auth/login, /api/auth/refresh
- Protected: validate JWT, strip Authorization, inject X-User-Id, X-User-Role, X-Trace-Id
- CRITICAL: Downstream services trust X-User-Id header — they do NOT validate JWTs

### Roles
PROSUMER: all standard features (default on register)
ADMIN: admin dashboard at /admin

### SecurityConfig (auth-service only)
CSRF disabled, SessionCreationPolicy.STATELESS, BCryptPasswordEncoder bean

---

## 8. FRONTEND

### Routes
/login         -> LoginPage        (public)
/register      -> RegisterPage     (public)
/dashboard     -> DashboardPage    (JWT)
/listings      -> ListingsPage     (JWT)
/orders        -> OrdersPage       (JWT)
/settlements   -> SettlementsPage  (JWT)
/ledger        -> LedgerPage       (JWT)
/profile       -> ProfilePage      (JWT)
/telemetry     -> TelemetryPage    (JWT)
/admin         -> AdminDashboardPage (JWT + role=ADMIN)
/              -> redirect to /dashboard

### API calls
Base URL: /api (Nginx proxies to api-gateway:8080)
client.ts: Axios instance
  - Request interceptor: adds Authorization: Bearer {token}
  - Response interceptor: on 401, refresh via POST /api/auth/refresh, retry; on fail, logout()

### State
authStore.ts (Zustand + persist -> localStorage key: prosumex-auth)
Fields: accessToken, refreshToken, userId, role, fullName, isAuthenticated
Methods: setAuth(), logout()

---

## 9. HOW TO RUN

### Prerequisites
Docker Desktop + WSL2 (Ubuntu). Run ALL docker commands from WSL2 Ubuntu terminal.
Do NOT use PowerShell for docker compose (shell quoting breaks JSON).

### .env (current values at repo root)
POSTGRES_USER=prosumer
POSTGRES_PASSWORD=123456
JWT_SECRET=change-me-to-a-256-bit-random-secret-string-before-production
EUREKA_PORT=8761
GATEWAY_PORT=8080
EUREKA_URI=http://eureka:8761/eureka

### Start
Inside WSL2 Ubuntu:
  cd '/mnt/c/Users/lanka_lc39l1s/OneDrive - K L University/Documents/SOA_review'
  docker compose up --build
  (First run: ~5-10 min. Subsequent: ~2-3 min with cache)

### Startup order (depends_on enforced)
1. prosumer-postgres  (healthcheck: pg_isready)
2. eureka-server      (healthcheck: wget actuator/health, start_period: 40s)
3-7. auth, prosumer-1, prosumer-2, market, settlement  (wait: postgres+eureka healthy)
8. api-gateway   (wait: eureka healthy)
9. frontend      (wait: api-gateway)

### Stop
docker compose down       <- keep data
docker compose down -v    <- delete all data (fresh start)

---

## 10. HOW TO VERIFY

### Health URLs
http://localhost:8761/actuator/health -> {"status":"UP"}
http://localhost:8080/actuator/health -> {"status":"UP"}
http://localhost:5173                 -> React frontend

### Container check (in WSL2)
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
(9 containers Up; eureka-server + prosumer-postgres show "(healthy)")

### Verified test users in DB
alice@prosumex.com / pass123456  (PROSUMER)
bob@prosumex.com   / pass123456  (PROSUMER)

### Verified E2E result (2026-09-21)
- Register Alice -> 409 Conflict (already exists, correct)
- Login Alice -> JWT tokens issued
- Alice creates listing: 10 kWh @ Rs 5.50 -> OPEN
- Bob creates order: 10 kWh @ max Rs 6.00 -> OPEN
- Match order -> FULLY_MATCHED, 10 kWh @ Rs 5.50, total Rs 55.00
- Ledger verify -> {status:"VALID", checkedCount:1}

---

## 11. CURRENT IMPLEMENTATION STATUS

Fully implemented and verified:
- Service discovery (Eureka) UP and healthy
- API Gateway with JWT auth filter
- User registration + login (JWT HS384, BCrypt)
- Token refresh
- Energy listings: create, list, cancel
- Buy orders: create, list, cancel
- Multi-listing FIFO matching engine (optimistic locking, 3x retry)
- Settlement auto-created on match
- SHA-256 hash-chain ledger + integrity verification
- Prosumer profile CRUD
- Telemetry ingestion + aggregation
- 2x prosumer-service instances (Eureka load balanced)
- Resilience4j circuit breaker on market->settlement
- React frontend: all 10 pages
- Zustand auth state (localStorage persisted)
- Axios auto-refresh on 401
- Docker Compose: 9 containers
- PostgreSQL per-service isolation
- GlobalExceptionHandler with logging in all services

---

## 12. KNOWN ISSUES & LIMITATIONS

| Issue | Severity | Notes |
|-------|----------|-------|
| UserDetailsServiceAutoConfiguration warning on auth-service startup | Low | Harmless, no impact |
| "constraint uk_... does not exist, skipping" on auth-service startup | Low | Hibernate artefact, no impact |
| PowerShell mangles JSON in docker run curl commands | Low | Use WSL2 Ubuntu for testing |
| SettlementController always returns 201 even on duplicate transactionId | Low | Minor HTTP semantics bug |
| LedgerService.verifyChain() only checks previousHash linkage, not full SHA-256 recompute | Medium | Full recomputation not yet implemented |
| No ADMIN user seeded | Low | Manually UPDATE users SET role='ADMIN' WHERE email='...' in auth_db |
| JWT_SECRET is a placeholder in .env | High | Replace with cryptographically random 256-bit key for production |
| POSTGRES_PASSWORD changed to 123456 | Info | Run docker compose down -v before next up |

---

## 13. IMPORTANT DEVELOPMENT RULES

1. Read PROJECT_CONTEXT.md first. Do NOT re-scan the repository if info is here.
2. Do NOT rewrite working code. Only change what is explicitly requested.
3. Preserve all existing APIs unless the user explicitly asks to change them.
4. New services follow: Spring Boot 3 + JPA + Eureka + GlobalExceptionHandler pattern.
5. Before editing a file, read only that file and its direct dependencies.
6. Schema managed by ddl-auto: update. Do NOT create manual SQL migrations unless switching ORM.
7. Inter-service calls use lb://service-name via RestTemplate (Eureka). Never hardcode ports.
8. Authentication is GATEWAY ONLY. Downstream services trust X-User-Id header. Do NOT add JWT to them.
9. Run docker commands from WSL2 Ubuntu, not PowerShell.
10. After any architectural change, update PROJECT_CONTEXT.md and RECENT CHANGES LOG immediately.

---

## 14. RECENT CHANGES LOG

| Date (IST) | Action | Result |
|------------|--------|--------|
| 2026-09-21 | Full implementation: 6 microservices + frontend | Complete |
| 2026-09-21 | Fixed Eureka healthcheck: curl->wget, added start_period: 40s | Fixed unhealthy loop |
| 2026-09-21 | POSTGRES_PASSWORD in .env changed to 123456 | Takes effect after down -v + up |
| 2026-09-21 | Fixed GlobalExceptionHandler in auth-service: added Logger + log.error() | 500 errors now debuggable |
| 2026-09-21 | Full E2E smoke test: register, login, listing, order, match, ledger verify | ALL PASSED |
| 2026-09-21 | Created PROJECT_CONTEXT.md at repo root | This file, synchronized with actual state |
| 2026-09-21 | Changed frontend theme from dark glassmorphism to white-and-blue light theme | Only frontend/src/index.css modified. CSS variables, gradients, surfaces, sidebar, badges all updated. Frontend Docker image rebuilt and restarted. Verified build: 2448 modules, 7.37s. |
| 2026-09-21 | Initialized Git repository, added .gitignore protecting secrets (.env) | Git repo initialized with default branch main, .gitignore created. |
| 2026-09-21 | Added remote origin and pushed to GitHub | git remote add origin https://github.com/srividya-2007/soa_review.git, initial commit created and pushed to branch main. |
| 2026-09-21 | Configured frontend for Vercel deployment | Added frontend/vercel.json (SPA rewrite rules), frontend/src/vite-env.d.ts, updated client.ts for VITE_API_BASE_URL support, validated production build (7.19s). |

---

## AI AGENT INSTRUCTION

Read PROJECT_CONTEXT.md FIRST at the beginning of every task.
Use it as the primary source of project context.
Do NOT read the entire repository again unless the required information is missing, outdated, or contradictory.
Only inspect files relevant to the current task.
After making significant architectural changes, update PROJECT_CONTEXT.md immediately.
Update the RECENT CHANGES LOG table after every meaningful action.
Never mark a step as done unless it has been actually performed and verified.
If PROJECT_CONTEXT.md already has the information you need — use it directly.
