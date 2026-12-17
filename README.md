# Arnold Strong Gym — Membership & Payment Management System

A self-contained **Arnold Strong Gym** login-only administration web application built with **React + Vite + Tailwind CSS + Browser IndexedDB**, designed to deploy and run directly on **GitHub Pages** (`https://<username>.github.io/<repo>/`) with zero external backend servers or databases required.

### Core Features
- **Login-Only Access** (`#/login` → `#/dashboard`) with admin credential verification (`admin` / `Admin@123`) and protected routes
- **Dashboard & Member Management** (`#/dashboard`, `#/members`, `#/members/new`, `#/members/:id`) with sequential non-reusable `AG001`+ Customer IDs, ₹100-stepped monthly fee controls, joining-date billing cycles with month-end clamping (`Jan 31 → Feb 28 → Mar 31`), and automatic catch-up billing on startup
- **Payment Management & History** (`#/payments`, `#/payment-history`) with full Cash/UPI settlement, audit-safe payment reversals, and client-side Excel (`.xlsx`) & PDF (`.pdf`) exports
- **Monthly Financial Reports** (`#/reports`) with Recharts Cash vs UPI & Paid vs Unpaid charts and Excel/PDF exports

---

## 1. Architecture & Data Persistence (GitHub Pages Ready)

- **Client-Side Engine:** Business rules and persistence run inside the browser using **IndexedDB** (`arnold_strong_gym_db` across 6 stores: `admin`, `gym_settings`, `gym_members`, `membership_installments`, `payments`, `audit_logs`) via [localDb.js](frontend/src/engine/localDb.js) and [gymService.js](frontend/src/engine/gymService.js).
- **Exports:** Excel spreadsheets and PDF documents are generated directly in the browser via SheetJS (`xlsx`) and `jsPDF` (`jspdf-autotable`) in [exportService.js](frontend/src/engine/exportService.js).
- **Important Note:** Because GitHub Pages serves static client-side files with no central cloud database, data is stored locally inside each browser/device's IndexedDB storage.

---

## 2. Local Development & Verification

```powershell
cd frontend
npm install
npm test
npm run dev
```

Build production bundle:
```powershell
cd frontend
npm run build
```

---

## 3. Deploying Live on GitHub Pages

This repository includes an automated GitHub Actions Pages workflow ([.github/workflows/deploy.yml](.github/workflows/deploy.yml)) that runs tests, builds `frontend/dist`, and publishes directly to GitHub Pages on every push to `main`.

1. Open your GitHub repository: **Settings → Pages**
2. Under **Build and deployment → Source**, select **GitHub Actions**
3. Push to `main` (or trigger the **Deploy to GitHub Pages** workflow in the **Actions** tab)
4. Your live link will be available at:
   `https://nookanaveenth.github.io/A_Gym/`

---

## 4. Default Admin Login Credentials

Seeded automatically on first load when the browser database is empty:
- **Username:** `admin`
- **Password:** `Admin@123`
