# 🌐 DevCompass: Global Tech Relocation & Purchasing Power Intelligence

> A full-stack SaaS platform designed to help software developers and computer science students make data-driven relocation and career decisions by analyzing global salaries, cost of living, tuition costs, and normalized purchasing power.

---

## 🚀 Project Overview
DevCompass aggregates and cross-references thousands of global records (including Stack Overflow Developer survey data, cost of living indices, and international education metrics) to calculate a normalized **0–100 Purchasing Power Score**.

Whether you are a senior engineer looking to optimize your net savings abroad or a student planning your higher education and career trajectory, DevCompass provides granular financial insights tailored to your persona.

---

## 🛠️ Tech Stack & Architecture

### **1. Data Pipeline & EDA (Sprint 1)**
* **Language & Libraries:** Python, Pandas, NumPy, Seaborn, Matplotlib.
* **Functionality:** Cleaned 47,505 records, merged Stack Overflow salary data with Numbeo Cost of Living and education datasets, and ran exploratory data analysis to generate purchasing power metrics.

### **2. Backend & REST API (Sprint 2)**
* **Framework:** Laravel 13 (PHP 8.3+).
* **Database:** MySQL 8 in production; the test suite runs on SQLite in-memory (`php artisan test`).
* **Auth:** Laravel Sanctum bearer tokens (7-day expiry by default, `SANCTUM_TOKEN_EXPIRATION`; expired tokens pruned daily via `sanctum:prune-expired`).
* **AI:** Google Gemini proxy endpoints (`/api/ai/analyze`, `/api/ai/recommend`) with per-IP/user rate limits and server-side validation of model output.
* **API Endpoints:** High-performance JSON endpoints calculating real-time aggregated metrics and normalization scores (`/api/rankings` is cached for 10 minutes).

### **3. Frontend Dashboard (Sprint 3)**
* **Framework:** React 19 + Vite.
* **Styling & UI:** Custom CSS design tokens (`--dc-*`), light/dark themes and palette variants, Lucide icons, React Three Fiber globe (`three` + `react-globe.gl`).
* **Functionality:** Responsive dashboard displaying global developer rankings, median salaries, cost-of-living breakdowns, AI match recommendations, and saved targets.

---

## 📂 Project Structure

```text
DEVCAMPUS/
├── backend/            # Laravel 13 REST API & Eloquent Models
├── frontend/           # React + Vite SPA
├── data_pipeline/      # Python Pandas scripts & Jupyter Notebooks
└── README.md           # Project Documentation
```

## ⚙️ Local Setup

```bash
# Backend (requires PHP 8.3+ and Composer; MySQL 8 recommended — sqlite also works)
cd backend
composer install
cp .env.example .env && php artisan key:generate
php artisan migrate --seed   # seeds 24 universities AND imports the 44,647-row
                             # master survey CSV (data_pipeline/data/processed/)
php artisan serve            # http://127.0.0.1:8000

# Frontend (requires Node.js)
cd frontend
npm install
npm run dev                  # http://localhost:5173 (proxies /api → :8000)
```

Optional env flags: `TRUSTED_PROXIES` (backend, comma-separated proxy IPs for correct client-IP rate limiting) and `VITE_ALLOWED_HOSTS` (frontend, comma-separated dev-server hostnames for tunnels). Set `GEMINI_API_KEY` in `backend/.env` to enable live AI analysis — without it the endpoints gracefully fall back to the data engine.

## ✅ Verification

```bash
# Backend tests (SQLite in-memory — no MySQL needed)
cd backend
php artisan test            # feature + unit suite incl. SecurityTest
composer audit              # dependency vulnerability check

# Frontend checks
cd frontend
npm run lint                # oxlint
npm run build               # production bundle → dist/
npm audit                   # dependency vulnerability check
```

Protected API routes require a Sanctum bearer token (`/api/auth/login` → token in `Authorization: Bearer …`); `/api/admin/*` additionally requires the `is_admin` flag. Auth, register, and AI endpoints are rate-limited (see `AppServiceProvider`).
