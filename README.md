# GOHOP — Unified Mobility & Intercity Carpooling Platform

GOHOP is an all-in-one mobility platform combining **Rapido-style city on-demand rides** (Bike, Auto, Cab) with **BlaBlaCar-style interstate carpooling**, backed by a modern React frontend and a Python FastAPI backend.

---

## Current Status: Phase 1 Completed (Architecture & Integration Mapping)

The project frontend is fully initialized and verified, and the comprehensive frontend-to-backend integration mapping has been formulated in `docs/INTEGRATION_PLAN.md`.

---

## Technology Stack

### Frontend (Production-Ready)
- **Framework:** React 18 with TypeScript & Vite
- **Styling & UI:** Tailwind CSS, `shadcn/ui` design system, Lucide React icons
- **State Management:** Zustand
- **Routing:** React Router v6 (Public, Passenger, Driver, Admin, and Auth layouts)
- **Data Visualization & Animations:** Recharts, Framer Motion

### Backend (Under Construction — Phase 2+)
- **API Framework:** Python 3 FastAPI
- **Database & ORM:** PostgreSQL, SQLAlchemy 2.0 (async/sync), Alembic
- **Validation:** Pydantic v2
- **Security:** JWT authentication (Access & Refresh tokens), passlib/pwdlib bcrypt hashing
- **Real-Time:** WebSockets (Live driver location radar, ride status updates, in-app messaging)
- **Caching & Brokers:** Redis

---

## System Architecture

```
GOHOP Root/
├── web/                            # React, TypeScript, and Vite frontend
│   ├── src/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── ...
├── backend/                        # FastAPI Python Backend
│   ├── app/
│   │   ├── api/v1/endpoints/       # Modular API route controllers
│   │   ├── core/                   # Config, security, DB connections
│   │   ├── models/                 # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/                # Pydantic validation schemas
│   │   ├── services/               # Fare engine, seat reservation, ride matching
│   │   ├── websocket/              # ConnectionManager for real-time radar & chat
│   │   └── main.py                 # FastAPI application root
│   ├── alembic/                    # DB Migrations
│   ├── tests/                      # Pytest suite
│   ├── requirements.txt
│   └── Dockerfile
├── mobile/                         # Expo mobile application
├── docs/
│   └── INTEGRATION_PLAN.md         # Detailed endpoint, payload, & DB mapping
└── README.md
```

---

## Frontend Running & Verification

```bash
# Start the frontend dev server from the repository root
npm --prefix web run dev

# Build and preview the frontend
npm --prefix web run build
npm --prefix web run preview
```
- Dev Server: `http://localhost:3000/`
- Build Status: Zero errors (TypeScript strict check passing).

## Neon Services & Local Development

The root `neon.ts` links this project to Neon PostgreSQL, Managed Auth, and Realtime. After signing in to the Neon CLI, run `neon deploy`; the generated `.env.local` is ignored by Git and must not be committed. Vite reads only the public Auth and Realtime URLs into the browser bundle. Database credentials and `NEON_REALTIME_SECRET` remain server-side.

Install backend dependencies once, then start each service in a separate PowerShell terminal from the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
npm --prefix backend\realtime run dev
npm --prefix web run dev
```

FastAPI uses Neon’s pooled URL for application queries and the direct URL for schema creation. It creates missing tables on startup. The Realtime API verifies Neon Auth tokens and seals live carpool queries; it runs separately because Neon’s trusted Realtime SDK is JavaScript-based. To verify the Neon Realtime subscription directly, run `npm --prefix backend\realtime run test:realtime`.

---

## Phased Execution Roadmap

- [x] **Phase 1:** Frontend inspection, workflow analysis, and integration blueprint.
- [ ] **Phase 2:** FastAPI backend project scaffolding and dependencies setup.
- [ ] **Phase 3:** PostgreSQL & SQLAlchemy 2.0 database engine configuration.
- [ ] **Phase 4:** Declarative database models and Alembic migrations.
- [ ] **Phase 5:** JWT Authentication & Role-Based Access Control (Passenger, Driver, Admin).
- [ ] **Phase 6:** Passenger profile, saved locations, and fare estimation APIs.
- [ ] **Phase 7:** Driver onboarding, vehicle registration, and radar duty toggle APIs.
- [ ] **Phase 8:** Transaction-safe urban ride booking & driver assignment matching.
- [ ] **Phase 9:** Highway carpool publishing & atomic seat reservation.
- [ ] **Phase 10:** Admin operations, KYC verification, and telemetry APIs.
- [ ] **Phase 11:** Wallet ledger, transaction audit, and instant UPI payouts.
- [ ] **Phase 12:** WebSockets for live driver location radar and in-app chat.
- [ ] **Phase 13:** React frontend integration via Axios & React Query.
- [ ] **Phase 14:** End-to-end multi-role system tests.
- [ ] **Phase 15:** Docker Compose, environment setup, and deployment guides.
