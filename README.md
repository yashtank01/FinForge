# FinForge — AI-Powered Personal Finance & Habit Platform

FinForge is a full-stack MERN personal finance application built with JWT authentication, MongoDB aggregation-powered budgeting, a 0–100 Financial Health Score engine, and an integrated **AI Financial Copilot** (supporting Google Gemini / OpenAI LLMs with a deterministic data-backed engine fallback).

---

## Key Features

- **AI Financial Copilot (`/ai-coach`, `/budgets`)**
  - **Guided AI Financial Coach**: Click-to-ask financial insights grounded in live MongoDB balances, top spending categories, active budgets, goals, and Health Score.
  - **AI Budget Suggestion**: Analyze historical spending and income to recommend an overall monthly spending cap.
- **Monthly Budget & Overspend Alerts (`/budgets`)**
  - Overall monthly spending limits (`YYYY-MM`) computed against live expense totals using UTC-normalized MongoDB `$match` and `$group` aggregation pipelines, with a Top Expenses breakdown by transaction title.
  - Real-time utilization bars (`On Track`, `Near Limit >= 80%`, `Over Budget >= 100%`) and Dashboard alert banners.
- **5-Pillar Financial Health Score & Net Worth Accounting (`/dashboard`)**
  - Server-side scoring engine (`0–100`) across Savings Rate (`30`), Investment Ratio (`20`), Budget Discipline (`20`), Goal Progress (`15`), and Habit Consistency (`15`), with a solvency guard capping negative cash-flow accounts at `Needs Attention`.
  - Accounting identity: `Liquid Cash = Income - Expenses - Investments` and `Net Worth = Liquid Cash + Invested Assets`.
- **Streamlined Transaction Ledger (`/transactions`)**
  - Create, edit, and delete income, expense, and investment records with automatic category inference from title/type, custom dates, filtering, filtered net cash flow, and **CSV export**.
- **Wealth Analytics, Goals & Habits (`/analytics`, `/goals`, `/habits`)**
  - Interactive `Recharts` visualizations (Net Worth Trajectory, Expense Breakdown by Category, Monthly Cash Flow).
  - Savings goals with deadlines, editing, and quick-deposit presets; daily/weekly/monthly habits with missed-day validation and `bestStreak` tracking.
- **Industry-Grade Security & Hardening**
  - JWT Bearer auth with strict per-user resource ownership checks, HTTP security headers, IP sliding-window rate limiting on `/api/auth` and `/api/ai`, and centralized error handling.

---

## Tech Stack

- **Frontend**: React 19, Vite 8, React Router v7 (lazy-loaded code-split routes), Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Node.js, Express 5, Mongoose 9 (MongoDB), `jsonwebtoken`, `bcryptjs`
- **AI Integration**: Google Gemini API (`GEMINI_API_KEY`) / OpenAI API (`OPENAI_API_KEY`) + deterministic FinForge financial engine fallback
- **Testing & Quality**: Node built-in test runner (`node --test`), ESLint 10

---

## Local Setup

1. **Install dependencies**:
   ```bash
   npm run install:all
   ```
2. **Configure environment variables**:
   - Copy `backend/.env.example` to `backend/.env` and set `MONGO_URI` and `JWT_SECRET` (plus optional `GEMINI_API_KEY` or `OPENAI_API_KEY`).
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
