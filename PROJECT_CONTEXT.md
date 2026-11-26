# PROJECT_CONTEXT.md
> **AI AGENT: READ THIS FILE FIRST BEFORE TOUCHING ANYTHING.**
> Last synchronized: 2026-11-26 IST
> All information below is sourced from actual file inspection — not assumptions.

---

## 1. PROJECT OVERVIEW

| Field | Value |
|-------|-------|
| **Name** | ProsumeX — Peer Energy Trading Platform |
| **Purpose** | P2P renewable-energy marketplace where prosumers (rooftop solar, wind) list surplus energy for sale and consumers buy it. Trades are auto-matched, settled, and recorded in a tamper-evident SHA-256 hash-chain ledger. |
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
+-- .env.example                    <- Template for .env (updated 2026-11-26)
+-- .gitignore                      <- Ignores .env, target/, node_modules/, dist/, etc.
+-- docker-compose.yml              <- Orchestrates all 9 containers
+-- init-db.sql                     <- Creates 4 PostgreSQL databases on first run
+-- README.md                       <- Comprehensive project documentation (rewritten 2026-11-26)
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
|   +-- src/.../controller/AuthController.java  <- Full auth + OTP + validate + admin endpoints
|   +-- src/.../dto/
|   |   +-- AuthResponse.java
|   |   +-- LoginRequest.java
|   |   +-- OtpRequest.java             <- NEW: { email }
|   |   +-- OtpVerifyRequest.java       <- NEW: { email, otp }
|   |   +-- RegisterRequest.java        <- UPDATED: added phone, role fields
|   |   +-- TokenClaimsResponse.java    <- NEW: JWT validate response record
|   |   +-- ValidateTokenRequest.java   <- NEW: { token }
|   +-- src/.../entity/User.java        <- UPDATED: CONSUMER enum + phone field
|   +-- src/.../exception/GlobalExceptionHandler.java
|   +-- src/.../repository/UserRepository.java
|   +-- src/.../security/JwtUtil.java   <- UPDATED: added parseAndValidate()
|   +-- src/.../service/AuthService.java <- UPDATED: CONSUMER handling + ADMIN block
|   +-- src/.../service/OtpService.java  <- NEW: in-memory OTP with 5-min TTL, 5-attempt limit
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
    +-- vite.config.ts              <- UPDATED: chunkSizeWarningLimit: 1000
    +-- vercel.json                 <- SPA rewrite rules for Vercel deployment
    +-- src/
        +-- main.tsx
        +-- App.tsx                 <- UPDATED: role-based routes + /consumer + /testing
        +-- index.css               <- UPDATED: grid-4 class, --clr-text-400 var, responsive
        +-- api/
        |   +-- client.ts           <- Axios + JWT interceptors + auto-refresh
        |   +-- index.ts            <- UPDATED: validateToken, sendOtp, verifyOtp, adminGetUsers, adminGetStats
        +-- store/
        |   +-- authStore.ts        <- Zustand auth state (localStorage persisted)
        +-- components/
        |   +-- common/
        |   |   +-- ProtectedRoute.tsx  <- UPDATED: role-aware redirects (ADMIN/CONSUMER/PROSUMER)
        |   |   +-- LoadingSpinner.tsx
        |   +-- layout/
        |       +-- Sidebar.tsx     <- UPDATED: role-based nav items per user role
        |       +-- Navbar.tsx
        +-- pages/
            +-- LoginPage.tsx       <- UPDATED: role-based redirect on success
            +-- RegisterPage.tsx    <- UPDATED: role cards (PROSUMER/CONSUMER), phone field, ADMIN blocked
            +-- DashboardPage.tsx   <- UPDATED: full Prosumer dashboard + how-to guide
            +-- ConsumerDashboardPage.tsx  <- NEW: Consumer dashboard with listings, orders, guide
            +-- AdminDashboardPage.tsx     <- UPDATED: stats, user table, service health, bar chart
            +-- TestingPage.tsx     <- NEW: JWT validate UI + OTP demo + 9 automated tests
            +-- ProfilePage.tsx     <- UPDATED: shows email/phone/role, PROSUMER-only install form
            +-- MarketPage.tsx
            +-- SettlementsPage.tsx
            +-- LedgerPage.tsx
            +-- TelemetryPage.tsx
```

---

## 3. DOCKER COMPOSE SERVICES (9 containers)

| Container | Image | Port | Description |
|-----------|-------|------|-------------|
| eureka | discovery-server | 8761 | Eureka service registry |
| gateway | api-gateway | 8080 | Spring Cloud Gateway (JWT auth) |
| auth | auth-service | 8081 | Registration, login, OTP, JWT |
| prosumer | prosumer-service | 8082 | Profile + telemetry (instance 1) |
| prosumer2 | prosumer-service | 8092 | Profile + telemetry (instance 2, load balanced) |
| market | market-service | 8083 | Listings, orders, matching engine |
| settlement | settlement-service | 8084 | Settlements + ledger |
| postgres | postgres:16 | 5434 | Single PostgreSQL instance (4 databases) |
| frontend | frontend | 5173 | Nginx serving React SPA |

---

## 4. DATABASE SCHEMA (Hibernate-managed, ddl-auto: update)

### auth_db (auth-service)
```
users:
  id           UUID PK
  email        VARCHAR UNIQUE NOT NULL
  password_hash VARCHAR NOT NULL
  full_name    VARCHAR NOT NULL
  role         VARCHAR (PROSUMER | CONSUMER | ADMIN) NOT NULL
  phone        VARCHAR (nullable)        -- added 2026-11-26
  created_at   TIMESTAMP NOT NULL
```

### prosumer_db (prosumer-service)
```
prosumer_profiles: id, user_id, location, capacity_kw, panel_type, install_date, created_at
telemetry_readings: id, user_id, kwh_generated, kwh_consumed, net_kwh, timestamp
```

### market_db (market-service)
```
energy_listings: id, prosumer_id, kwh_available, price_per_kwh, status, version, created_at
energy_orders:   id, consumer_id, kwh_requested, max_price_per_kwh, status, created_at
energy_transactions: id, listing_id, order_id, prosumer_id, consumer_id, kwh_matched, price_per_kwh, total_amount, tx_hash, created_at
```

### settlement_db (settlement-service)
```
settlements:  id, transaction_id, prosumer_id, consumer_id, amount, status, created_at
ledger_entries: id, settlement_id, previous_hash, entry_hash, entry_data, created_at
```

---

## 5. API REFERENCE

All requests go through the API Gateway on port **8080**.
Secured endpoints require `Authorization: Bearer <access_token>`.
The gateway injects `X-User-Id` and `X-User-Role` headers for downstream services.

### Auth Service (`/api/auth`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/auth/register` | Public | Register PROSUMER or CONSUMER; ADMIN blocked |
| POST | `/api/auth/login` | Public | **Step 1**: Validates credentials → sends OTP via Gmail → returns `{status:"OTP_REQUIRED"}` |
| POST | `/api/auth/verify-otp` | Public | **Step 2**: Verifies OTP → returns JWT (accessToken, refreshToken, role) |
| POST | `/api/auth/resend-otp` | Public | Resend OTP (60s cooldown enforced) |
| POST | `/api/auth/logout` | Public | Logout (client clears token) |
| POST | `/api/auth/refresh` | Public | Exchange refresh token for new access token |
| GET | `/api/auth/me` | Bearer | Get current user info |
| POST | `/api/auth/validate` | Public | Validate JWT, return extracted claims (used in Admin Dashboard) |
| POST | `/api/auth/otp/send` | Public | Legacy OTP endpoint (preserved, not used in login flow) |
| POST | `/api/auth/otp/verify` | Public | Legacy OTP verify (preserved, not used in login flow) |
| GET | `/api/auth/admin/users` | Bearer (ADMIN) | List all users |
| GET | `/api/auth/admin/stats` | Bearer (ADMIN) | User statistics by role |

### Prosumer Service (`/api/prosumer`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/prosumer/profile` | Bearer | Create/update profile |
| GET | `/api/prosumer/profile` | Bearer | Get own profile |
| POST | `/api/prosumer/telemetry` | Bearer | Submit telemetry reading |
| GET | `/api/prosumer/telemetry` | Bearer | Get telemetry history |
| GET | `/api/prosumer/telemetry/summary` | Bearer | Get aggregated telemetry |

### Market Service (`/api/market`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/market/listings` | Bearer | Create energy listing |
| GET | `/api/market/listings` | Bearer | List active energy listings |
| DELETE | `/api/market/listings/{id}` | Bearer | Cancel listing |
| POST | `/api/market/orders` | Bearer | Place buy order |
| GET | `/api/market/orders` | Bearer | List own buy orders |
| DELETE | `/api/market/orders/{id}` | Bearer | Cancel order |
| POST | `/api/market/match` | Bearer | Trigger matching engine |
| GET | `/api/market/transactions` | Bearer | List transactions |

### Settlement Service (`/api/settlement`)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/api/settlement` | Bearer | Record settlement |
| GET | `/api/settlement` | Bearer | List settlements |
| GET | `/api/settlement/ledger` | Bearer | Get ledger entries |
| GET | `/api/settlement/ledger/verify` | Bearer | Verify ledger integrity |

---

## 6. AUTHENTICATION FLOW

### Step 1 — Credentials Validation
```
Frontend → POST /api/auth/login (email, password)
                └─ AuthService: validates credentials with BCrypt
                └─ Generates 6-digit OTP, stores in OtpService (5-min TTL)
                └─ Sends OTP to user's registered email via Gmail SMTP
                └─ Returns: { status: "OTP_REQUIRED", maskedEmail: "l***8@gmail.com",
                              message: "A 6-digit OTP has been sent to..." }
                └─ NO JWT returned at this step — NO OTP in response
```

### Step 2 — OTP Verification → JWT Issued
```
Frontend → POST /api/auth/verify-otp (email, otp)
                └─ OtpService: verifies OTP + expiry + max attempts
                └─ AuthService: loginAfterOtp() generates JWT
                └─ Returns: { accessToken, refreshToken, expiresIn, userId, email, role }

Frontend → role-based redirect:
  ADMIN    → /admin
  PROSUMER → /dashboard
  CONSUMER → /consumer
```

### OTP Resend
```
Frontend → POST /api/auth/resend-otp (email)
                └─ 60-second cooldown enforced (429 Too Many Requests if too early)
                └─ Sends fresh OTP email, resets timer
```

### Secured Requests
```
Frontend → Secured Request with Bearer token
  → API Gateway JwtAuthFilter: validates signature + expiry → injects X-User-Id, X-User-Role
  → Downstream service uses X-User-Id/X-User-Role headers (no JWT re-validation)
```

### Token Refresh
```
Frontend → POST /api/auth/refresh { refreshToken }
                └─ Returns new accessToken + refreshToken pair

Axios interceptor in client.ts: on 401 → auto-calls refresh → retries original request
```

---

## 7. USER ROLES

| Role | Description | Can Register Via | Dashboard Route |
|------|-------------|-----------------|-----------------|
| **PROSUMER** | Generates & sells renewable energy | Public signup | `/dashboard` |
| **CONSUMER** | Purchases renewable energy | Public signup | `/consumer` |
| **ADMIN** | System administrator | Blocked from public signup; promote via SQL | `/admin` |

**To promote a user to ADMIN** (after they register as PROSUMER):
```bash
# WSL2 Ubuntu:
docker exec -it prosumer-postgres psql -U root -d auth_db \
  -c "UPDATE users SET role = 'ADMIN' WHERE email = 'admin@example.com';"
```

---

## 8. FRONTEND ROUTES

| Route | Component | Protection | Allowed Roles |
|-------|-----------|------------|---------------|
| `/` | Redirect | Public | → role-based dashboard |
| `/login` | LoginPage | Public | — |
| `/register` | RegisterPage | Public | — |
| `/dashboard` | DashboardPage | Protected | PROSUMER |
| `/consumer` | ConsumerDashboardPage | Protected | CONSUMER |
| `/admin` | AdminDashboardPage | Protected | ADMIN |
| `/market` | MarketPage | Protected | PROSUMER, CONSUMER |
| `/settlements` | SettlementsPage | Protected | All |
| `/ledger` | LedgerPage | Protected | All |
| `/telemetry` | TelemetryPage | Protected | PROSUMER |
| `/profile` | ProfilePage | Protected | All |
| `/testing` | TestingPage | Protected | All |

**Route protection**: `ProtectedRoute` checks Zustand `authStore.user`. Unauthorized users are redirected to login. Wrong-role users are redirected to their own dashboard.

---

## 9. OTP VERIFICATION — Gmail SMTP (Production Mode)

- **Login Flow**: 2-step: `POST /login` → OTP email sent → `POST /verify-otp` → JWT returned
- **OTP Sender**: `lankasrividya07@gmail.com` (Gmail SMTP with App Password)
- **Email Subject**: `Prosumex – Login Verification OTP`
- **Email Body**: `Hello User, Your Prosumex login verification OTP is: XXXXXX. This OTP expires in 5 minutes. Thank you, Prosumex Team`
- **Store**: `ConcurrentHashMap<email, OtpEntry>` in `OtpService.java`
- **TTL**: 5 minutes
- **Max attempts**: 5 incorrect → entry removed (brute-force protection)
- **Resend cooldown**: 60 seconds
- **Dev mode**: `MAIL_DEV_MODE=false` — OTP is NEVER returned in API response
- **SMTP Config** (in `.env`, injected via docker-compose):
  ```
  MAIL_HOST=smtp.gmail.com
  MAIL_PORT=587
  MAIL_USERNAME=lankasrividya07@gmail.com
  MAIL_PASSWORD=<gmail_app_password>   # 16-char app password, NOT Gmail login password
  MAIL_DEV_MODE=false
  ```
- **Production note**: Replace in-memory store with Redis for multi-instance deployment

```json
// POST /api/auth/login  { "email": "user@example.com", "password": "..." }
// Response (Step 1 — OTP sent via email):
{ "status": "OTP_REQUIRED", "maskedEmail": "u***r@example.com",
  "message": "A 6-digit OTP has been sent to u***r@example.com." }

// POST /api/auth/verify-otp  { "email": "user@example.com", "otp": "123456" }
// Response (Step 2 — JWT issued):
{ "accessToken": "...", "refreshToken": "...", "expiresIn": 900,
  "userId": "...", "email": "...", "role": "ADMIN" }

// POST /api/auth/resend-otp  { "email": "user@example.com" }
// Response (success): { "message": "New OTP sent successfully." }
// Response (too soon): 429 { "error": "Please wait 60 seconds before requesting a new OTP." }
```

---

## 10. JWT TOKEN STRUCTURE

```
Header: { alg: HS384, typ: JWT }
Payload (access token):
  sub    : UUID (userId)
  email  : string
  role   : PROSUMER | CONSUMER | ADMIN
  iat    : issued at (epoch seconds)
  exp    : expiry (iat + 15 minutes)

Payload (refresh token):
  sub    : UUID (userId)
  exp    : iat + 7 days
```

**Validate endpoint**: `POST /api/auth/validate { "token": "..." }`
```json
// Valid token response:
{ "valid": true, "userId": "...", "email": "...", "role": "PROSUMER",
  "issuedAt": "...", "expiresAt": "...", "error": null }
// Expired token (claims still returned):
{ "valid": false, "userId": "...", "email": "...", "role": "...",
  "issuedAt": "...", "expiresAt": "...", "error": "Token has expired" }
// Malformed:
{ "valid": false, "userId": null, ..., "error": "Invalid token: ..." }
```

---

## 11. GATEWAY JWT FILTER — PUBLIC PATHS

The following paths are whitelisted in both `JwtAuthFilter.java` (gateway) and `SecurityConfig.java` (auth-service):

```java
// api-gateway JwtAuthFilter.java
private static final List<String> PUBLIC_PATHS = List.of(
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/verify-otp",    // NEW: OTP verification step
    "/api/auth/resend-otp",    // NEW: OTP resend with 60s cooldown
    "/api/auth/logout",        // NEW: Logout
    "/api/auth/refresh",
    "/api/auth/validate",
    "/api/auth/otp/send",
    "/api/auth/otp/verify",
    "/actuator/health",
    "/eureka"
);
```

---

## 12. E2E SMOKE TEST SEQUENCE

```bash
# 1. Register prosumer
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"prosumer@test.com","password":"pass123","fullName":"Test Prosumer","role":"PROSUMER"}'

# 2. Register consumer
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"consumer@test.com","password":"pass123","fullName":"Test Consumer","role":"CONSUMER"}'

# 3. Login as prosumer → get TOKEN
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"prosumer@test.com","password":"pass123"}'

# 4. Create listing (use TOKEN from step 3)
curl -X POST http://localhost:8080/api/market/listings \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"kwhAvailable":10,"pricePerKwh":5.50}'

# 5. Login as consumer → get CTOKEN
# 6. Place order (use CTOKEN)
curl -X POST http://localhost:8080/api/market/orders \
  -H "Authorization: Bearer CTOKEN" \
  -H "Content-Type: application/json" \
  -d '{"kwhRequested":10,"maxPricePerKwh":6.00}'

# 7. Trigger matching (use TOKEN)
curl -X POST http://localhost:8080/api/market/match \
  -H "Authorization: Bearer TOKEN"

# 8. Verify ledger
curl -H "Authorization: Bearer TOKEN" http://localhost:8080/api/settlement/ledger/verify
# Expected: { "status": "VALID", "checkedCount": 1 }
```

---

## 13. CURRENT IMPLEMENTATION STATUS

Fully implemented and verified:
- Gmail SMTP OTP delivery working (MAIL_DEV_MODE=false, App Password configured)
- 2-step login: credentials → Gmail OTP email → JWT (OTP never in API response)
- LoginPage: single card transitions from login form to 6 OTP input boxes (no tabs)
- OTP resend with 60s cooldown; max 5 attempts; 5-min expiry
- JWT validation tool moved to Admin Dashboard → Security & Testing section
- All EcoGrid branding replaced with ProsumeX
- White-and-blue theme (#1976D2 primary, #E3F2FD light) throughout all pages
- Testing nav item removed from sidebar (JWT Validator is now in Admin Dashboard)
- AdminDashboardPage: Security & Testing panel with JwtValidator component
- docker-compose.yml: MAIL_* env vars injected to auth-service container
- .env: MAIL_DEV_MODE=false (confirmed working, email sent to lankasrividya08@gmail.com)
- API Gateway with JWT auth filter + public path whitelist
- User registration + login (JWT HS384, BCrypt) — 3 roles: PROSUMER, CONSUMER, ADMIN
- CONSUMER role added to User entity; phone field added
- Token refresh
- OTP: generate, verify, expiry, attempt limiting (in-memory dev mode)
- JWT validate endpoint: returns claims including for expired tokens
- Admin endpoints: list users, user stats (role-guarded)
- Energy listings: create, list, cancel
- Buy orders: create, list, cancel
- Multi-listing FIFO matching engine (optimistic locking, 3x retry)
- Settlement auto-created on match
- SHA-256 hash-chain ledger + integrity verification
- Prosumer profile CRUD
- Telemetry ingestion + aggregation
- 2x prosumer-service instances (Eureka load balanced)
- Resilience4j circuit breaker on market→settlement
- React frontend: 11 pages (DashboardPage, ConsumerDashboardPage, AdminDashboardPage, TestingPage, + 7 existing)
- Role-based routing: PROSUMER→/dashboard, CONSUMER→/consumer, ADMIN→/admin
- Zustand auth state (localStorage persisted)
- Axios auto-refresh on 401
- Docker Compose: 9 containers
- PostgreSQL per-service isolation
- GlobalExceptionHandler with logging in all services
- White-and-blue theme throughout
- How-to guides in all 3 role dashboards
- Testing & Validation page with JWT validator + OTP demo + 9 automated tests

---

## 14. KNOWN ISSUES & LIMITATIONS

| Issue | Severity | Notes |
|-------|----------|-------|
| UserDetailsServiceAutoConfiguration warning on auth-service startup | Low | Harmless, no impact |
| "constraint uk_... does not exist, skipping" on auth-service startup | Low | Hibernate artefact, no impact |
| PowerShell mangles JSON in docker run curl commands | Low | Use WSL2 Ubuntu for testing |
| SettlementController always returns 201 even on duplicate transactionId | Low | Minor HTTP semantics bug |
| LedgerService.verifyChain() only checks previousHash linkage, not full SHA-256 recompute | Medium | Full recomputation not yet implemented |
| No ADMIN user seeded | Low | Register as PROSUMER then promote via SQL UPDATE (see section 7) |
| JWT_SECRET is a placeholder in .env | High | Replace with cryptographically random 256-bit key for production |
| POSTGRES_PASSWORD changed to 123456, POSTGRES_USER changed to root | Info | Run docker compose down -v before next up |
| OTP store is in-memory | Medium | Not suitable for multi-instance; use Redis in production |
| Frontend bundle ~833KB | Low | chunkSizeWarningLimit set to 1000 in vite.config.ts; acceptable for demo |

---

## 15. IMPORTANT DEVELOPMENT RULES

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
11. ADMIN registration must remain blocked from public signup endpoint (enforced in AuthService).
12. Never expose devOtp or JWT_SECRET in frontend code or logs.
13. `UserResponse` is an inner record of `AuthController` — no separate DTO file needed.

---

## 16. RECENT CHANGES LOG

| Date (IST) | Action | Result |
|------------|--------|--------|
| 2026-09-21 | Full implementation: 6 microservices + frontend | Complete |
| 2026-09-21 | Fixed Eureka healthcheck: curl→wget, added start_period: 40s | Fixed unhealthy loop |
| 2026-09-21 | POSTGRES_PASSWORD in .env changed to 123456 | Takes effect after down -v + up |
| 2026-09-21 | Fixed GlobalExceptionHandler in auth-service: added Logger + log.error() | 500 errors now debuggable |
| 2026-09-21 | Full E2E smoke test: register, login, listing, order, match, ledger verify | ALL PASSED |
| 2026-09-21 | Created PROJECT_CONTEXT.md at repo root | This file, synchronized with actual state |
| 2026-09-21 | Changed frontend theme from dark glassmorphism to white-and-blue light theme | Only frontend/src/index.css modified. CSS variables, gradients, surfaces, sidebar, badges all updated. Frontend Docker image rebuilt and restarted. Verified build: 2448 modules, 7.37s. |
| 2026-09-21 | Initialized Git repository, added .gitignore protecting secrets (.env) | Git repo initialized with default branch main, .gitignore created. |
| 2026-09-21 | Added remote origin and pushed to GitHub | git remote add origin https://github.com/srividya-2007/soa_review.git, initial commit created and pushed to branch main. |
| 2026-09-21 | Configured frontend for Vercel deployment | Added frontend/vercel.json (SPA rewrite rules), frontend/src/vite-env.d.ts, updated client.ts for VITE_API_BASE_URL support, validated production build (7.19s). |
| 2026-11-26 | Added CONSUMER role to User.Role enum; added phone field to User entity | Hibernate ddl-auto:update will add phone column and CONSUMER enum value on next service start |
| 2026-11-26 | Updated RegisterRequest DTO: added phone, role fields | Existing validation annotations preserved |
| 2026-11-26 | Updated AuthService.register(): assigns CONSUMER role if requested; blocks ADMIN | Public signup allows only PROSUMER and CONSUMER |
| 2026-11-26 | Rewrote AuthController: added /me, /validate, /otp/send, /otp/verify, /admin/users, /admin/stats endpoints | UserResponse inner record defined in AuthController |
| 2026-11-26 | Created OtpService: in-memory, 5-min TTL, 5-attempt limit, dev-mode OTP in response | Not production-ready; replace with Redis for multi-instance deployment |
| 2026-11-26 | Added parseAndValidate() to JwtUtil: handles both valid and ExpiredJwtException (returns claims on expiry) | Needed for /api/auth/validate endpoint |
| 2026-11-26 | Created DTOs: OtpRequest, OtpVerifyRequest, ValidateTokenRequest, TokenClaimsResponse | Records (Java 16+) |
| 2026-11-26 | Updated SecurityConfig: added /api/auth/validate, /api/auth/otp/** to permitAll | Required so auth-service local security doesn't block these before gateway |
| 2026-11-26 | Updated api-gateway JwtAuthFilter PUBLIC_PATHS: added /api/auth/validate, /api/auth/otp/send, /api/auth/otp/verify | Gateway no longer requires token for these paths |
| 2026-11-26 | Updated frontend api/index.ts: added validateToken, sendOtp, verifyOtp, adminGetUsers, adminGetStats; register takes phone+role | No API calls removed |
| 2026-11-26 | Rewrote App.tsx: added /consumer, /testing routes; RoleBasedRedirect component; role-based ProtectedRoute | 11 pages total |
| 2026-11-26 | Updated ProtectedRoute: role-aware redirects (ADMIN→/admin, CONSUMER→/consumer, PROSUMER→/dashboard) | Prevents infinite redirect loops |
| 2026-11-26 | Updated Sidebar: role-based nav items; Testing nav item; EcoGrid branding | Each role sees only their relevant items |
| 2026-11-26 | Updated LoginPage: role-based redirect on success; demo credentials shown | ADMIN→/admin, CONSUMER→/consumer, PROSUMER→/dashboard |
| 2026-11-26 | Rewrote RegisterPage: role selection cards (PROSUMER/CONSUMER only), phone field, ADMIN blocked notice | Validates all fields; no ADMIN card shown |
| 2026-11-26 | Rewrote DashboardPage: full Prosumer dashboard with how-to guide panel | Real API data: listings, telemetry, settlements |
| 2026-11-26 | Created ConsumerDashboardPage: browse listings, place orders, track settlements, how-to guide | Connects to /api/market/listings, /api/market/orders, /api/settlement |
| 2026-11-26 | Updated AdminDashboardPage: user stats (from /api/auth/admin/stats), user table (from /api/auth/admin/users), service health links, bar chart | ADMIN-only access enforced at API and UI level |
| 2026-11-26 | Created TestingPage: JWT validator UI, OTP send/verify demo, 9 automated tests (auth, role, health checks) | Shows PASS/FAIL/UNAUTHORIZED/SERVICE_UNAVAILABLE per test |
| 2026-11-26 | Updated ProfilePage: shows email/phone/role/createdAt; installation form for PROSUMER only; secure card for CONSUMER | Fetches from /api/auth/me |
| 2026-11-26 | Updated index.css: added grid-4, --clr-text-400, responsive breakpoints | No existing styles removed |
| 2026-11-26 | Rewritten README.md: comprehensive architecture, all APIs, roles, OTP, JWT demo, docker instructions | Fully reflects current state |
| 2026-11-26 | Updated .env.example: synced with actual .env (root user, 123456 pw, email config section) | Reflects actual runtime configuration |
| 2026-11-26 | Updated vite.config.ts: added chunkSizeWarningLimit: 1000 | Suppresses 833KB bundle size warning in build output |
| 2026-11-26 | Frontend build verified: npm run build → 0 errors, 2450 modules | TypeScript check: npx tsc --noEmit → exit code 0 |
| 2026-11-26 | Updated ProsumeX.postman_collection.json: added validate, otp/send, otp/verify, admin/users, admin/stats, register CONSUMER | Collection covers all new endpoints |
| 2026-11-26 | Rewrote AuthController: added /login (2-step, OTP flow), /verify-otp, /resend-otp, /logout endpoints | Old /login now returns OTP_REQUIRED; JWT only issued after OTP verification |
| 2026-11-26 | Updated OtpService: MAIL_DEV_MODE=false — OTP never in API response; Gmail SMTP; 60s resend cooldown | Emails sent from lankasrividya07@gmail.com |
| 2026-11-26 | Updated docker-compose.yml: MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_DEV_MODE added to auth-service environment block | Required for Gmail SMTP to work in container |
| 2026-11-26 | Fixed .env: MAIL_DEV_MODE changed from true to false | Emails now actually sent via Gmail, not logged |
| 2026-11-26 | Updated api-gateway JwtAuthFilter PUBLIC_PATHS: added /verify-otp, /resend-otp, /logout | Gateway allows these without Bearer token |
| 2026-11-26 | Rewrote LoginPage.tsx: single card, no tabs, inline OTP transition, 6 animated digit boxes, 60s resend countdown | Prosumex branding, #1976D2 theme |
| 2026-11-26 | Updated AdminDashboardPage.tsx: added Security & Testing panel with JwtValidator component | JWT validation moved from /testing to /admin |
| 2026-11-26 | Updated Sidebar.tsx: ProsumeX branding, removed Testing nav from all roles | Zap icon, white/blue theme |
| 2026-11-26 | Updated api/index.ts: added verifyLoginOtp, resendOtp, logout; kept validateToken for admin | 2-step OTP login flow wired |
| 2026-11-26 | Verified Gmail OTP delivery: logs show [OTP] Login OTP email sent to lankasrividya08@gmail.com | Email confirmed working in production mode |
| 2026-11-26 | Upgraded DashboardPage, ConsumerDashboardPage, AdminDashboardPage with real-time Recharts analytics | Fixed TelemetryReading (recordedAt/generatedKwh/consumedKwh), EnergyListing status (PARTIALLY_MATCHED), Admin ledger columns (LedgerEntry schema), and routed Admin service health probes through API Gateway |
| 2026-11-26 | Fixed ProsumerService missing-profile telemetry error & UI modal clipping/name display | Auto-provisions default ProsumerProfile on telemetry ingest; returns empty page/zero summary if no profile yet; fixed .fade-in CSS transform breaking position:fixed modals; Sidebar fetches fullName via /api/auth/me |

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
