# GOHOP — Unified Mobility & Intercity Carpooling Platform

GOHOP is an all-in-one mobility platform combining **Rapido-style city on-demand rides** (Bike, Auto, Cab) with **BlaBlaCar-style interstate carpooling**, backed by an Expo mobile app and a Python FastAPI backend.

---

## Technology Stack

### Frontend (Expo — iOS, Android & Web)
- **Framework:** React Native with Expo SDK 58, TypeScript
- **Navigation:** React Navigation (Native Stack + Bottom Tabs)
- **State Management:** Zustand
- **Data Fetching:** Axios, TanStack React Query
- **i18n:** Built-in translations store

### Backend
- **API Framework:** Python 3 FastAPI
- **Database & ORM:** PostgreSQL (Neon), SQLAlchemy 2.0 (async/sync)
- **Validation:** Pydantic v2
- **Security:** JWT authentication (Access & Refresh tokens), bcrypt hashing
- **Real-Time:** WebSockets (live driver radar, ride status), Neon Realtime
- **Caching & Brokers:** Redis (planned)

---

## System Architecture

```
GOHOP Root/
├── mobile/                         # Expo app — iOS, Android & Web
│   ├── src/
│   │   ├── screens/                # Passenger, Driver, Admin, Auth, Public
│   │   ├── components/             # Shared UI primitives
│   │   ├── stores/                 # Zustand state (auth, ride, carpool)
│   │   ├── services/               # API client (axios)
│   │   ├── navigation/             # React Navigation stack
│   │   ├── types/                  # Shared TypeScript types
│   │   └── i18n/                   # Translations
│   ├── app.json
│   └── package.json
├── backend/                        # FastAPI Python Backend
│   ├── app/
│   │   ├── api/v1/endpoints/       # Modular API route controllers
│   │   ├── core/                   # Config, security, DB connections
│   │   ├── models/                 # SQLAlchemy 2.0 ORM models
│   │   ├── schemas/                # Pydantic validation schemas
│   │   ├── services/               # Fare engine, ride matching
│   │   ├── websocket/              # ConnectionManager for real-time
│   │   └── main.py
│   ├── realtime/                   # Neon Realtime Node.js server
│   ├── tests/
│   ├── requirements.txt
│   └── Dockerfile
├── docs/
│   └── INTEGRATION_PLAN.md
├── docker-compose.yml
└── README.md
```

---

## Running the Project

Copy `.env.local` from `backend/.env.example` and fill in all required values before starting.

```powershell
# 1. Backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000

# 2. Neon Realtime server (separate terminal)
npm --prefix backend\realtime install
npm --prefix backend\realtime run dev

# 3. Mobile app (separate terminal)
npm --prefix mobile install
npm --prefix mobile run start
```

- FastAPI docs on this computer: `http://127.0.0.1:8000/docs`
- Expo: scan QR with Expo Go, or press `w` for web, `a` for Android emulator, `i` for iOS simulator
- For a physical phone, keep it and the computer on the same Wi-Fi. Expo Go uses the Expo development host to reach the API; if needed, set `EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LAN_IP>:8000/api/v1` in `mobile\.env` and restart Expo. Allow Python through Windows Firewall on private networks if prompted.

---

## Phased Execution Roadmap

- [x] **Phase 1:** Frontend inspection, workflow analysis, and integration blueprint.
- [x] **Phase 2:** FastAPI backend project scaffolding and dependencies setup.
- [x] **Phase 3:** PostgreSQL & SQLAlchemy 2.0 database engine configuration.
- [x] **Phase 4:** Declarative database models and Alembic migrations.
- [x] **Phase 5:** JWT Authentication & Role-Based Access Control (Passenger, Driver, Admin).
- [x] **Phase 6:** Passenger profile, saved locations, and fare estimation APIs.
- [x] **Phase 7:** Driver onboarding, vehicle registration, and radar duty toggle APIs.
- [x] **Phase 8:** Transaction-safe urban ride booking & driver assignment matching.
- [x] **Phase 9:** Highway carpool publishing & atomic seat reservation.
- [x] **Phase 10:** Admin operations, KYC verification, and telemetry APIs.
- [x] **Phase 11:** Wallet ledger, transaction audit, and instant UPI payouts.
- [ ] **Phase 12:** WebSockets for live driver location radar; authenticated ride status, offers, and chat updates are implemented.
- [ ] **Phase 13:** Mobile frontend integration via Axios & React Query.
- [ ] **Phase 14:** End-to-end multi-role system tests.
- [ ] **Phase 15:** Docker Compose, environment setup, and deployment guides.
