# Arnold Strong Gym — Membership & Payment Management System

A full-stack **Arnold Strong Gym** login-only administration platform built in a clean Grey & Gold (`#F3F4F6` / `#D4AF37`) luxury aesthetic, featuring:
- **Login-Only Access** (`/login` -> `/dashboard`) with stateless JWT authentication and protected internal routes/APIs
- **Dashboard & Member Management** (`/dashboard`, `/members`, `/members/new`, `/members/:id`) with sequential `AG001`+ Customer IDs, ₹100-stepped monthly fee controls, joining-date billing cycles, and automated catch-up scheduler
- **Payment Management & History** (`/payments`, `/payment-history`) with full Cash/UPI settlement, audit-safe reversals, and Excel/PDF exports
- **Monthly Financial Reports** (`/reports`) with Recharts Cash vs UPI visualizations and Excel/PDF exports

---

## 1. MySQL 8+ Database Setup

Create the database in MySQL 8+:

```sql
CREATE DATABASE IF NOT EXISTS arnold_gym_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Spring Boot JPA (`spring.jpa.hibernate.ddl-auto=update`) automatically creates and maintains the 6 required tables on first startup:
- `admin`
- `gym_settings`
- `gym_members`
- `membership_installments` (`UNIQUE (member_id, period_start)`)
- `payments`
- `audit_logs`

---

## 2. Environment Variables

### Backend (`backend/`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `SERVER_PORT` | `8080` | Spring Boot HTTP port |
| `DB_HOST` | `localhost` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_NAME` | `arnold_gym_db` | MySQL database name |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | `root` | MySQL password |
| `JWT_SECRET` | `ArnoldGymLuxuryFitnessSecretKeyForJwtSigning2026!@#` | HS256 JWT signing secret (min 32 chars in production) |
| `JWT_EXPIRATION_MS` | `86400000` | JWT lifetime in milliseconds (24h) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174` | Allowed frontend origins |

### Frontend (`frontend/`)
| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api` (proxied to `http://localhost:8080` in Vite dev) | Backend API base URL |

---

## 3. Startup & Verification Commands

### Backend (`backend/`)
Run automated JUnit 5 tests (uses H2 in MySQL compatibility mode):
```powershell
cd backend
.\mvnw.cmd clean test
```

Start the Spring Boot API against **MySQL 8+** (ensure MySQL is running on `localhost:3306`, or start Docker Desktop and run `docker compose up -d` from the project root):
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

If you do not have MySQL installed or running locally, you can start the backend using the file-persisted `local` profile (H2 in MySQL compatibility mode):
```powershell
cd backend
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

### Frontend (`frontend/`)
Install dependencies and start Vite dev server:
```powershell
cd frontend
npm install
npm run dev
```

Build production bundle:
```powershell
cd frontend
npm run build
```

---

## 4. Default Admin Login Credentials

Seeded automatically on first startup (`DataInitializer`) when the `admin` table is empty:
- **Login URL:** `http://localhost:5173/login`
- **Username:** `admin`
- **Password:** `Admin@123`

---

## 5. GitHub + Docker VPS Deployment

This repository is pre-configured for all-in-one Docker deployment (`mysql` + `backend` + `frontend` Nginx proxy) with GitHub Actions CI/CD ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)).

### Step 1: Push to GitHub
```powershell
git remote add origin https://github.com/NookaNaveenth/A_Gym.git
git push -u origin main
```

### Step 2: Deploy on Your Cloud VPS (Ubuntu / Debian with Docker & Docker Compose)
```bash
git clone https://github.com/NookaNaveenth/A_Gym.git arnold-strong-gym
cd arnold-strong-gym
cp .env.example .env
# Edit .env and set strong DB_PASSWORD, JWT_SECRET, and CORS_ALLOWED_ORIGINS
docker compose up -d --build
```
The app will be available on `http://<YOUR_VPS_IP>` (port `80` by default, configurable via `APP_PORT` in `.env`).

### Step 3: Optional Automated GitHub Actions Deploys
In GitHub **Settings → Secrets and variables → Actions**, add:
- `VPS_HOST`: VPS IP or domain
- `VPS_USER`: SSH username
- `VPS_APP_DIR`: Path to the cloned repo on the VPS (e.g. `/opt/arnold-strong-gym`)
- `VPS_SSH_KEY`: Private SSH key for the VPS user
