# DentalCMS — Internal Clinic Management System

A production-ready, full-stack internal management system for dental clinics. Built for staff-only use (dentists, assistants, receptionists, and admins) accessible via desktop, tablet, and mobile browsers within the clinic's local network.

---

## Tech Stack

| Layer       | Technology                                      |
|-------------|------------------------------------------------|
| Backend     | Node.js 20 LTS · Fastify · TypeScript          |
| ORM         | Prisma 5 + PostgreSQL 16                       |
| Auth        | JWT RS256 (access 15 min) + Refresh cookie 7d  |
| RBAC        | Casbin policy-based enforcement                |
| Frontend    | React 18 · Vite · Tailwind CSS v3              |
| State       | Zustand (global) + React Query (server state)  |
| PWA         | Vite PWA Plugin with service worker            |
| Infra       | Docker Compose · Nginx · Self-signed HTTPS     |

---

## Quick Start (Development)

### Prerequisites

- Node.js 20 LTS
- PostgreSQL 16 (local or Docker)

### 1. Clone and install

```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your local DATABASE_URL and COOKIE_SECRET
```

### 3. Generate JWT keypair

```bash
npm run keys:generate
```

This creates `keys/private.pem` and `keys/public.pem`.

### 4. Set up database

```bash
# Apply migrations (creates all tables)
npm run db:migrate:dev

# Seed with default accounts and sample data
npm run db:seed
```

**Default credentials** (change immediately in production!):

| Role         | Email                      | Password       |
|--------------|----------------------------|----------------|
| Admin        | admin@dental.clinic        | Admin@1234     |
| Dentist      | drdoe@dental.clinic        | Dentist@1234   |
| Receptionist | reception@dental.clinic    | Recept@1234    |
| Assistant    | assistant@dental.clinic    | Assist@1234    |

### 5. Start development servers

```bash
# Terminal 1: Backend API (port 3000)
npm run dev

# Terminal 2: Frontend (port 5173, proxies /api → :3000)
cd frontend && npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Production (Docker)

### 1. Generate SSL certificate

```bash
bash nginx/generate-ssl.sh
```

### 2. Generate JWT keys (if not already done)

```bash
npm run keys:generate
```

### 3. Set environment variables

Create a `.env` file (or export directly):

```bash
COOKIE_SECRET=<your-32-char-secret>
ALLOWED_ORIGINS=https://192.168.1.100,https://dental.local
```

### 4. Build frontend

```bash
cd frontend && npm run build && cd ..
```

### 5. Start Docker Compose

```bash
docker-compose up -d
```

Services will start at:
- **HTTPS**: `https://localhost` (or your server IP)
- **HTTP** redirects to HTTPS automatically

### 6. Initial seed (first run only)

```bash
docker-compose exec app npm run db:seed
```

---

## Environment Variable Reference

| Variable                | Default           | Description                                      |
|-------------------------|-------------------|--------------------------------------------------|
| `DATABASE_URL`          | *(required)*      | PostgreSQL connection string                      |
| `PORT`                  | `3000`            | API server port                                  |
| `HOST`                  | `0.0.0.0`         | API bind address                                 |
| `NODE_ENV`              | `development`     | `development` or `production`                    |
| `JWT_PRIVATE_KEY_PATH`  | `./keys/private.pem` | RS256 private key for signing JWTs           |
| `JWT_PUBLIC_KEY_PATH`   | `./keys/public.pem`  | RS256 public key for verifying JWTs          |
| `ACCESS_TOKEN_TTL`      | `900`             | Access token lifetime (seconds)                  |
| `REFRESH_TOKEN_TTL`     | `604800`          | Refresh token lifetime (seconds, 7 days)         |
| `COOKIE_SECRET`         | *(required)*      | Secret for signing cookies (min 32 chars)        |
| `ALLOWED_ORIGINS`       | `https://localhost` | Comma-separated allowed CORS origins           |
| `STORAGE_PROVIDER`      | `local`           | `local` or `s3`                                  |
| `LOCAL_STORAGE_PATH`    | `./uploads`       | Directory for local file storage                 |
| `S3_ENDPOINT`           |                   | S3-compatible endpoint URL                       |
| `S3_REGION`             | `ap-southeast-1`  | AWS/S3 region                                    |
| `S3_BUCKET`             |                   | S3 bucket name                                   |
| `S3_ACCESS_KEY_ID`      |                   | S3 access key                                    |
| `S3_SECRET_ACCESS_KEY`  |                   | S3 secret key                                    |
| `RATE_LIMIT_MAX`        | `10`              | Max login attempts per IP per window             |
| `RATE_LIMIT_TIME_WINDOW`| `900000`          | Rate limit window (ms, 15 minutes)               |
| `CLINIC_NAME`           | `Dental Clinic`   | Clinic display name                              |
| `CLINIC_TIMEZONE`       | `Asia/Manila`     | Clinic timezone                                  |
| `DEFAULT_SLOT_DURATION` | `30`              | Default appointment slot (minutes)               |

---

## Project Structure

```
dental/
├── prisma/
│   ├── schema.prisma       # Complete database schema (9 models)
│   └── seed.ts             # Seed script with default accounts
├── src/
│   ├── config/
│   │   ├── env.ts          # Zod-validated environment config
│   │   ├── prisma.ts       # Singleton Prisma client
│   │   ├── casbin.ts       # Casbin enforcer singleton
│   │   └── casbin/
│   │       ├── model.conf  # RBAC model definition
│   │       └── policy.csv  # Permission policy matrix
│   ├── middleware/
│   │   ├── auth.ts         # JWT Bearer auth middleware
│   │   ├── rbac.ts         # Casbin RBAC factory middleware
│   │   └── audit.ts        # Prisma audit middleware (AsyncLocalStorage)
│   ├── services/
│   │   ├── StorageService.ts   # Local + S3 storage abstraction
│   │   ├── NotificationService.ts  # Phase 5 notification stub
│   │   └── InvoiceService.ts   # Invoice business logic
│   ├── routes/
│   │   ├── auth.ts         # POST /auth/login|refresh|logout
│   │   ├── patients.ts     # Full patient CRUD + sub-resources
│   │   ├── appointments.ts # Appointment CRUD + calendar endpoint
│   │   ├── notes.ts        # Treatment note CRUD + sign-off
│   │   ├── chart.ts        # Dental chart upsert
│   │   ├── files.ts        # Multipart upload + streaming download
│   │   ├── invoices.ts     # Invoice management
│   │   ├── staff.ts        # Staff management (ADMIN)
│   │   └── audit.ts        # Audit log viewer (ADMIN)
│   └── index.ts            # Fastify entry point
├── scripts/
│   └── generate-keys.ts    # RS256 keypair generator
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── client.ts   # Typed API client with auto-refresh
│   │   ├── store/
│   │   │   ├── authStore.ts
│   │   │   ├── patientStore.ts
│   │   │   ├── appointmentStore.ts
│   │   │   └── uiStore.ts
│   │   ├── components/
│   │   │   ├── AppLayout.tsx           # Sidebar + inactivity logout
│   │   │   ├── AppointmentCalendar.tsx # Week/day calendar
│   │   │   ├── DentalChart.tsx         # SVG tooth chart
│   │   │   ├── FileUploader.tsx        # Drag-and-drop upload
│   │   │   ├── PatientAlertBanner.tsx  # Medical alert banner
│   │   │   ├── RoleBadge.tsx           # Role color badges
│   │   │   └── AuditDiffViewer.tsx     # Collapsible JSON diff
│   │   └── pages/
│   │       ├── LoginPage.tsx
│   │       ├── DashboardPage.tsx
│   │       ├── CalendarPage.tsx
│   │       ├── PatientListPage.tsx
│   │       ├── PatientProfilePage.tsx
│   │       ├── NoteEditorPage.tsx
│   │       ├── InvoiceEditorPage.tsx
│   │       ├── StaffManagementPage.tsx
│   │       ├── AuditLogPage.tsx
│   │       ├── SettingsPage.tsx
│   │       └── ChairsideDisplayPage.tsx
│   ├── tailwind.config.js
│   └── vite.config.ts
├── nginx/
│   ├── nginx.conf          # HTTPS + reverse proxy config
│   └── generate-ssl.sh     # Self-signed cert generator
├── keys/                   # JWT keys (git-ignored, generated)
├── uploads/                # Local file storage (git-ignored)
├── docker-compose.yml      # Postgres + App + Nginx
├── Dockerfile              # Multi-stage Node.js build
└── .env.example            # Environment variable template
```

---

## Security Architecture

| Feature                  | Implementation                                                  |
|--------------------------|------------------------------------------------------------------|
| Password hashing         | bcrypt, cost factor 12                                           |
| JWT signing              | RS256 (asymmetric), private key never leaves the server          |
| Access tokens            | 15-minute expiry, stored only in memory                          |
| Refresh tokens           | 7-day expiry, httpOnly + Secure + SameSite=Strict cookie         |
| RBAC                     | Casbin enforced at API route level (not just UI)                 |
| Rate limiting            | 10 login attempts per IP per 15 minutes                          |
| Inactivity logout        | 5-minute frontend timer, calls /auth/logout                      |
| Input sanitization       | sanitize-html strips all HTML from text fields                   |
| HTTPS                    | Enforced at Nginx (HTTP 301 → HTTPS)                             |
| CORS                     | Locked to configurable `ALLOWED_ORIGINS`                         |
| Security headers         | HSTS, X-Frame-Options, X-Content-Type-Options, CSP via Nginx     |
| Audit trail              | Every mutation logged to `audit_log` with before/after JSON diff  |

---

## RBAC Matrix

| Resource              | RECEPTIONIST | ASSISTANT    | DENTIST      | ADMIN        |
|-----------------------|-------------|--------------|-------------|--------------|
| Patient contacts      | Read, Write | Read         | Read, Write | Read, Write  |
| Medical history       | Read only   | Read, Write  | Read, Write | Read         |
| Appointments          | Full CRUD   | Read, Write  | Read, Write | Full CRUD    |
| Treatment notes       | None        | Read, Create | Full CRUD   | None         |
| Dental chart          | None        | Read, Create | Full CRUD   | None         |
| Files                 | Read        | Read, Upload | Full CRUD   | Read         |
| Invoices              | Read, Create| None         | Read        | Full CRUD    |
| Staff management      | None        | None         | None        | Full CRUD    |
| Audit log             | None        | None         | None        | Read         |

---

## Chairside Display Mode

Navigate to `/chairside?appointmentId=<ID>` on any screen in the treatment room. The display shows:
- Patient name (large format)
- Medical alerts (prominent red banner)
- Procedure type and dentist
- Active treatment note

---

## Phase 5: Patient Portal Readiness

The following hooks are already in place:
1. **`patients.patient_visible`** and **`patients.external_auth_user_id`** fields exist in the DB
2. **`/api/v1/patient/`** router stub is mounted and documented
3. **`NotificationService`** interface is injectable — swap `ConsoleNotificationService` for real SMS/email
4. **`StorageService`** is abstracted — set `STORAGE_PROVIDER=s3` and add S3 credentials to switch

---

## Development Scripts

```bash
# Backend
npm run dev          # Start backend in watch mode
npm run build        # Compile TypeScript to dist/
npm run db:migrate:dev  # Create and apply a new migration
npm run db:seed      # Seed default accounts
npm run db:studio    # Open Prisma Studio (DB GUI)
npm run keys:generate  # Generate RS256 JWT keypair

# Frontend
cd frontend
npm run dev          # Start Vite dev server
npm run build        # Build production bundle to dist/
```
