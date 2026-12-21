# FinForge — Personal Finance, Budgeting & Habit Tracking Platform

FinForge is a full-stack MERN financial management application built to help users track cash flow, enforce monthly category budgets, build daily financial habits, monitor savings goals, and measure an overall **Financial Health Score (0–100)**.

---

## Key Features

- **JWT Authentication & Role-Based Access Control (RBAC)**
  - Secure registration & login with `bcryptjs` password hashing and signed JWTs (`Authorization: Bearer <token>`).
  - Strict ownership enforcement on all user resources (`transactions`, `habits`, `goals`, `budgets`, `analytics`) and dedicated admin authorization for platform analytics & moderation.
- **Financial Health Score & Smart Insights (`/dashboard`)**
  - Server-side scoring engine (`0–100`) evaluating Savings Rate (`35`), Habit Consistency (`25`), Goal Progress (`20`), and Budget Adherence (`20`).
  - Real-time budget overspend alerts, pending daily habit reminders, and personalized recommendations.
- **Monthly Budgets with MongoDB Aggregation (`/budgets`)**
  - Per-category monthly spending caps (`YYYY-MM`) computed against live expense totals using MongoDB `$match` and `$group` aggregation pipelines.
  - Visual progress indicators (`On Track`, `Near Limit >= 80%`, `Over Budget >= 100%`).
- **Full-Featured Transaction Ledger (`/transactions`)**
  - Create, edit, and delete income, expense, and investment records with custom dates.
  - Instant search, type/category/month filtering, filtered net cash flow calculation, and **CSV export**.
- **Habit Streak Tracker & Savings Goals (`/habits`, `/goals`)**
  - Daily/Weekly/Monthly financial habits with missed-day streak validation, `bestStreak` tracking, and inline editing.
  - Savings goals with deadlines, quick deposit presets (`+₹500`, `+₹1,000`, `+₹5,000`), deposits/withdrawals, and target editing.
- **Wealth Analytics & Admin Portal (`/analytics`, `/admin`)**
  - Interactive `Recharts` visualizations: Net Worth Trajectory, Expense Breakdown by Category, and Monthly Cash Flow.
  - Admin dashboard with user management, cascade deletion, and user feedback moderation.

---

## Tech Stack

- **Frontend**: React 19, Vite 8, React Router v7 (lazy-loaded code-split routes), Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Node.js, Express 5, Mongoose 9 (MongoDB), JSON Web Tokens (`jsonwebtoken`), `bcryptjs`
- **Testing & Quality**: Node built-in test runner (`node --test`), ESLint 10

---

## Local Setup

1. **Install dependencies** (root, backend, and frontend):
   ```bash
   npm run install:all
   ```
2. **Configure environment variables**:
   - Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI`, `JWT_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`.
   - Copy `frontend/.env.example` to `frontend/.env` (`VITE_API_URL=http://localhost:5000`).
3. **Run development servers** (backend on `:5000`, frontend on `:5173`):
   ```bash
   npm run dev
   ```

---

## Verification Commands

- **Backend unit tests**:
  ```bash
  npm --prefix backend test
  ```
- **Frontend lint & production build**:
  ```bash
  npm --prefix frontend run lint
  npm --prefix frontend run build
  ```

---

## Core API Endpoints

| Area | Endpoints | Auth |
| --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login` | Public |
| Transactions | `GET/POST /api/transactions`, `PUT/DELETE /api/transactions/:id` | User JWT |
| Budgets | `GET/POST /api/budgets`, `DELETE /api/budgets/:id` | User JWT |
| Analytics | `GET /api/analytics/summary` | User JWT |
| Habits | `GET/POST /api/habits`, `PUT /api/habits/:id`, `PUT /api/habits/:id/complete`, `DELETE /api/habits/:id` | User JWT |
| Goals | `GET/POST /api/goals`, `PUT /api/goals/:id`, `PUT /api/goals/:id/add`, `DELETE /api/goals/:id` | User JWT |
| Feedback | `POST /api/feedback`, `DELETE /api/feedback/:id` | User JWT / Admin |
| Admin | `POST /api/admin/login`, `GET /api/admin/stats`, `DELETE /api/admin/users/:id` | Admin JWT |
