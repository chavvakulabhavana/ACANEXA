<<<<<<< HEAD
# AcaNexa – Intelligent Academic and Institutional Management System

> **One Platform. Every Possibility.**

**AcaNexa** is a full-stack, PostgreSQL-backed academic and institutional management platform uniting **Administration**, **Faculty**, and **Student Self-Service** workflows in a single responsive web application with polished dark and light themes.

---

## Project Overview

AcaNexa replaces fragmented spreadsheets and disconnected tools with one secure PostgreSQL source of truth. It supports dynamic spreadsheet ingestion from arbitrary academic formats, scalable student account provisioning, verified faculty & student certificate/achievement portfolios, audited academic records, and session-aware institutional analytics.

---

## Key Features

- **Multi-Portal RBAC Architecture**: Strictly separated Admin, Faculty, and Student portals with JWT authentication, bcrypt password hashing, mandatory first-login password change, rate-limited login protection, and backend role enforcement.
- **Universal Dynamic Excel Import Center**: Upload `.xlsx`, `.xls`, or `.csv` files (up to 25 MB) with automatic sheet/header inspection, interactive column mapping, header-alias matching, validation preview, non-destructive merge/backfill, duplicate detection, import audit history, and downloadable CSV error reports.
- **Scalable Student Account Provisioning**: Bulk-provision linked student accounts in configurable batches with cryptographically secure temporary passwords, mandatory password rotation on first login, retry-safe concurrency, and one-time credential CSV export.
- **Student Self-Service & Approval Workflow**: Students update personal contact details directly and submit correction requests for official academic fields; admins review, approve, or reject with complete before/after audit history.
- **Faculty Self-Service Portfolio**: Faculty upload and manage their own certificates (FDP, workshops, technical/professional certifications, etc.) and achievements (publications, patents, conferences, awards, etc.) with Admin/HOD approval, review remarks, notifications, in-app PDF/image preview, and secure download.
- **Subject & Curriculum Management**: Full PostgreSQL-backed CRUD with search, dynamic semester & academic-year filters, column sorting, duplicate protection, and normalized Excel import.
- **Dynamic Session-Aware Institutional Analytics**: Automatically classifies students into academic years (`I`–`IV Year`, `Graduated`, `Unclassified`) using the active academic session, admission batch, program duration, and Hall Ticket prefix. Includes backlog/grade drill-downs with Student Email & Phone Number, copy-to-clipboard, pagination, and full-match CSV export.
- **Enterprise Brand Identity & UI/UX**: Custom AcaNexa graduation-cap & connected-nodes emblem, dynamic browser tab titles, branded loading/404/error screens, print/PDF-ready student profiles with an official AcaNexa letterhead, and full light/dark mode support.

---

## Technology Stack

| Layer | Stack |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack React Query, Zustand, React Router, React Hook Form, Zod, Recharts, Lucide React, React Hot Toast |
| **Backend** | Node.js, Express 4, TypeScript, Zod, bcryptjs, JWT (`jsonwebtoken`), Multer, SheetJS (`xlsx`), jsPDF / jsPDF-AutoTable |
| **Database** | PostgreSQL 14+ (tested on PostgreSQL 19, `pg` pool, 28 tables, 46 foreign keys, additive migrations `001`–`007`) |
| **File Storage** | Cloudinary (optional) or private local disk storage streamed through RBAC-protected API endpoints |

---

## Architecture Overview

```text
Campus360_ERP/
├── package.json                       # Root workspace scripts (dev, build, db:init, db:migrate, db:seed, test:db)
├── frontend/                          # React + Vite + TypeScript web application
│   ├── public/favicon.svg             # AcaNexa emblem favicon
│   ├── .env.example                   # Frontend environment template
│   └── src/
│       ├── api/                       # Axios API clients
│       ├── components/                # Reusable UI, layout shell, AcaNexaLogo, previews, modals
│       ├── config/brand.ts            # Centralized AcaNexa brand constants
│       ├── pages/
│       │   ├── admin/                 # Admin portal (Dashboard, Imports, Subjects, Faculty, Analytics, Reviews, Accounts)
│       │   ├── faculty/               # Faculty portal (Dashboard, Attendance, Reviews, My Certificates/Achievements)
│       │   ├── student/               # Student portal (Dashboard, Profile, Marks, Attendance, Requests, Uploads)
│       │   └── auth/                  # Sign-in page
│       ├── services/                  # Typed service modules
│       └── store/                     # Zustand auth & theme stores
└── backend/                           # Express + TypeScript REST API
    ├── .env.example                   # Backend environment template (placeholders only)
    └── src/
        ├── config/                    # Environment validation, PostgreSQL pool, Cloudinary
        ├── controllers/               # Route controllers
        ├── database/
        │   ├── campus360_clean_schema.sql   # Pure schema-only PostgreSQL dump (zero PII, zero hashes)
        │   └── migrations/                  # Additive idempotent SQL migrations (001–007)
        ├── middleware/                # Auth, RBAC guard, security headers, rate limiter, upload validation
        ├── repositories/              # Parameterized PostgreSQL repositories
        ├── routes/                    # Express API routes
        ├── scripts/                   # db:init, db:migrate, db:seed, test:db
        └── services/                  # Business logic, Universal Excel Import, provisioning, portfolios
```

---

## Prerequisites

- **Node.js** v18+ (recommended v20+)
- **PostgreSQL** v14+ (tested on PostgreSQL 19) with `pgAdmin 4` or `psql`
- **Git**

---

## Fresh Installation Guide

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Rocky-1729/Campus360_ERP.git
cd Campus360_ERP
npm run install-all
```
> **Windows PowerShell tip:** If script execution prevents `npm`, use `npm.cmd` (e.g., `npm.cmd run dev`, `npm.cmd run db:init`).

### 2. Create the PostgreSQL Database
Create an empty database named `campus360` using pgAdmin or `psql`:
```sql
CREATE DATABASE campus360;
```

### 3. Configure Environment Variables

**Backend** (`backend/.env` copied from `backend/.env.example`):
```powershell
copy backend\.env.example backend\.env
```
| Variable | Required | Description |
|---|---|---|
| `PORT` | Yes | Backend API port (default `5000`) |
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `FRONTEND_URL` | Yes | Allowed CORS origin (default `http://localhost:5173`) |
| `PGHOST` | Yes | PostgreSQL host (e.g. `localhost`) |
| `PGPORT` | Yes | PostgreSQL port (default `5432`) |
| `PGUSER` | Yes | PostgreSQL username (e.g. `postgres`) |
| `PGPASSWORD` | Yes | Your local PostgreSQL password (never commit!) |
| `PGDATABASE` | Yes | Database name (`campus360`) |
| `PG_MAX_POOL` | No | Max connection pool size (default `20`) |
| `PG_IDLE_TIMEOUT_MS` | No | Pool idle timeout in ms (default `30000`) |
| `JWT_SECRET` | Yes | Random secret (32+ chars required in production) |
| `JWT_EXPIRES_IN` | No | JWT expiry duration (default `7d`) |
| `DEFAULT_ADMIN_EMAIL` | Yes | Initial admin login email created by `db:seed` |
| `DEFAULT_ADMIN_PASSWORD` | Yes | Initial admin password created by `db:seed` (rotate after first login!) |
| `CLOUDINARY_CLOUD_NAME` | No | Optional cloud storage cloud name |
| `CLOUDINARY_API_KEY` | No | Optional cloud storage API key |
| `CLOUDINARY_API_SECRET` | No | Optional cloud storage API secret |

Generate a strong JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Frontend** (`frontend/.env` copied from `frontend/.env.example`):
```powershell
copy frontend\.env.example frontend\.env
```
```env
VITE_API_URL=http://localhost:5000/api
```

### 4. Initialize Schema, Migrations & Master Data
```bash
# Full clean setup: applies schema (if DB empty), runs migrations 001–007, seeds master data + admin
npm run db:init

# Or run steps individually (both are idempotent and safe to re-run):
npm run db:migrate
npm run db:seed

# Verify connectivity and schema:
npm run test:db
```

---

## Starting the Application

### Development
```bash
# Run backend (port 5000) and frontend (port 5173) together
npm run dev

# Or separately:
npm run dev:backend
npm run dev:frontend
```

- **Web App**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000](http://localhost:5000)
- **Health Checks**: `GET /health` and `GET /health/ready`

### Production Build & Start
```bash
npm run build
cd backend && npm start
```

### Initial Admin Login
Sign in using the `DEFAULT_ADMIN_EMAIL` and `DEFAULT_ADMIN_PASSWORD` values configured in your local `backend/.env`.  
The seeded admin account is flagged with `must_change_password = true`, so you will be prompted to set a new personal password on your first login.

---

## Portal Overview

- **Admin Portal**: Institutional dashboard, faculty management, universal Excel import center, subject & assignment management, student profile lookup & academic editor, bulk student account provisioning, student correction approvals, faculty submission reviews, dynamic year-wise analytics, circulars, and audit logs.
- **Faculty Portal**: Dashboard with backlog & portfolio summaries, student roster lookup, daily attendance marking, student certificate/achievement verification, personal **My Certificates** & **My Achievements** upload/management, class analytics, and announcements.
- **Student Portal**: Self-service dashboard with live attendance %, CGPA, SGPA, credits & backlogs, profile completion meter, editable personal info, official data correction requests, academic records, attendance view, certificates/achievements upload, and notifications.

---

## Troubleshooting

| Issue | Likely Cause | Fix |
|---|---|---|
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL service is stopped | Start the `postgresql-x64-XX` service via Windows Services (`services.msc`). |
| `password authentication failed` | Wrong `PGPASSWORD` | Update `PGPASSWORD` in `backend/.env` to match your PostgreSQL password. |
| `database "campus360" does not exist` | Empty Postgres server | Run `CREATE DATABASE campus360;`, then `npm run db:init`. |
| `npm.ps1 cannot be loaded` | PowerShell execution policy | Run `npm.cmd` instead of `npm`. |
| Uploads disabled on student module | Cloudinary not configured | Leave blank for local faculty uploads (private disk), or configure real Cloudinary credentials in `backend/.env`. |
| Port `5000` or `5173` already in use | Existing Node process running | Stop the running process and re-run `npm run dev`. |

---

<p align="center">
  <strong>AcaNexa</strong> — <em>Intelligent Academic and Institutional Management System</em><br/>
  <em>One Platform. Every Possibility.</em>
</p>
=======
# ACANEXA
>>>>>>> 5cd0b0307bb8fa886690800cd199db742b1860a2
