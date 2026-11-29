# GOHOP Platform — Frontend-to-Backend Integration Architecture & API Mapping

## 1. Executive Overview & System Architecture

GOHOP is a unified multi-modal mobility platform combining:
1. **Urban On-Demand Mobility** (Rapido style: Bike Taxi, Auto Rickshaw, Mini Cab, Prime Sedan).
2. **Interstate Long-Distance Carpooling** (BlaBlaCar style: Peer-to-peer ride sharing, seat reservation, fuel cost splitting).
3. **Driver Partner Cockpit** (Real-time dispatch radar, duty toggle, route publisher, earnings & UPI payouts).
4. **Operations & Admin Telemetry** (Fleet monitoring, dispatch logs, KYC document verification, platform GMV).
5. **Wallet, Real-time WebSockets & Safety SOS**.

### Clean Project Directory Structure

```
GOHOP Root/
├── backend/                        # Complete Python FastAPI backend
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   │       ├── endpoints/
│   │   │       │   ├── auth.py
│   │   │       │   ├── users.py
│   │   │       │   ├── drivers.py
│   │   │       │   ├── vehicles.py
│   │   │       │   ├── rides.py
│   │   │       │   ├── carpools.py
│   │   │       │   ├── bookings.py
│   │   │       │   ├── wallet.py
│   │   │       │   ├── payments.py
│   │   │       │   ├── notifications.py
│   │   │       │   ├── reviews.py
│   │   │       │   └── admin.py
│   │   │       └── router.py
│   │   ├── core/
│   │   │   ├── config.py           # Pydantic BaseSettings, JWT, DB URLs
│   │   │   ├── security.py         # Passlib/pwdlib bcrypt, JWT encode/decode
│   │   │   └── database.py         # SQLAlchemy 2.0 Async/Sync engine & SessionLocal
│   │   ├── models/                 # SQLAlchemy 2.0 declarative models
│   │   │   ├── base.py
│   │   │   ├── user.py
│   │   │   ├── driver.py
│   │   │   ├── vehicle.py
│   │   │   ├── ride.py
│   │   │   ├── carpool.py
│   │   │   ├── payment.py
│   │   │   ├── review.py
│   │   │   └── notification.py
│   │   ├── schemas/                # Pydantic v2 validation models
│   │   │   ├── user.py
│   │   │   ├── driver.py
│   │   │   ├── ride.py
│   │   │   ├── carpool.py
│   │   │   ├── payment.py
│   │   │   └── admin.py
│   │   ├── services/               # Business logic, fare engine, seat locking
│   │   │   ├── auth_service.py
│   │   │   ├── fare_calculator.py
│   │   │   ├── ride_matcher.py
│   │   │   ├── carpool_service.py
│   │   │   └── payment_service.py
│   │   ├── websocket/              # ConnectionManager for live rides, radar, chat
│   │   │   ├── connection_manager.py
│   │   │   └── socket_handlers.py
│   │   └── main.py                 # FastAPI application factory & CORS
│   ├── alembic/                    # DB Migrations
│   ├── tests/                      # Pytest suite
│   ├── requirements.txt
│   ├── .env.example
│   └── Dockerfile
├── web/                            # React, TypeScript, and Vite frontend
│   ├── src/
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
├── mobile/                         # Expo mobile application
├── docker-compose.yml
└── README.md
```

---

## 2. Relational Database Design (PostgreSQL & SQLAlchemy 2.0)

### 2.1 User Management
- **`users`**: `id` (UUID, PK), `phone` (VARCHAR, UNIQUE, Indexed), `email` (VARCHAR, UNIQUE, Indexed), `hashed_password` (VARCHAR), `role` (ENUM: 'passenger', 'driver', 'admin'), `is_active` (BOOL), `is_verified` (BOOL), `created_at`, `updated_at`.
- **`user_profiles`**: `id` (UUID, PK), `user_id` (FK -> users.id, UNIQUE), `full_name` (VARCHAR), `avatar_url` (VARCHAR), `gender` (VARCHAR), `rating` (NUMERIC(3,2), default 5.0), `total_rides` (INT, default 0), `emergency_contact_name`, `emergency_contact_phone`.
- **`addresses`**: `id` (UUID, PK), `user_id` (FK -> users.id), `label` ('home', 'work', 'other'), `address_text` (TEXT), `city` (VARCHAR), `latitude` (NUMERIC(10,7)), `longitude` (NUMERIC(10,7)).

### 2.2 Driver & Vehicle Fleet
- **`drivers`**: `id` (UUID, PK), `user_id` (FK -> users.id, UNIQUE), `license_number` (VARCHAR, UNIQUE), `aadhaar_number` (VARCHAR, UNIQUE), `verification_status` (ENUM: 'pending', 'approved', 'rejected'), `is_online` (BOOL, default false), `current_lat` (NUMERIC(10,7)), `current_lng` (NUMERIC(10,7)), `rating` (NUMERIC(3,2), default 5.0), `total_trips` (INT), `active_vehicle_id` (UUID, FK -> vehicles.id, nullable).
- **`vehicles`**: `id` (UUID, PK), `driver_id` (FK -> drivers.id), `category` (ENUM: 'bike', 'auto', 'cab_economy', 'cab_premium'), `make_model` (VARCHAR), `plate_number` (VARCHAR, UNIQUE), `color` (VARCHAR), `capacity` (INT), `is_verified` (BOOL).
- **`driver_documents`**: `id` (UUID, PK), `driver_id` (FK), `doc_type` ('license', 'aadhaar', 'vehicle_rc', 'insurance'), `doc_url` (VARCHAR), `status` (ENUM: 'pending', 'verified', 'rejected'), `verified_at`.

### 2.3 On-Demand Urban Rides
- **`rides`**: `id` (UUID, PK), `ride_code` (VARCHAR, UNIQUE, indexed e.g. `GH-84920`), `passenger_id` (FK -> users.id), `driver_id` (FK -> drivers.id, nullable), `vehicle_type` (ENUM: 'bike', 'auto', 'cab_economy', 'cab_premium'), `status` (ENUM: 'requested', 'searching', 'accepted', 'driver_arriving', 'driver_arrived', 'in_progress', 'completed', 'cancelled'), `pickup_address` (TEXT), `pickup_lat` (NUMERIC), `pickup_lng` (NUMERIC), `dropoff_address` (TEXT), `dropoff_lat` (NUMERIC), `dropoff_lng` (NUMERIC), `distance_km` (NUMERIC(6,2)), `duration_mins` (INT), `estimated_fare` (NUMERIC(8,2)), `final_fare` (NUMERIC(8,2)), `otp_code` (VARCHAR(4)), `payment_status` (ENUM: 'pending', 'paid', 'refunded'), `cancelled_reason` (TEXT, nullable), `created_at`, `started_at`, `completed_at`.
- **`ride_status_history`**: `id` (UUID, PK), `ride_id` (FK), `status` (VARCHAR), `notes` (TEXT), `timestamp`.

### 2.4 Interstate Carpooling
- **`carpool_rides`**: `id` (UUID, PK), `driver_id` (FK -> drivers.id), `vehicle_id` (FK -> vehicles.id), `origin_city` (VARCHAR, indexed), `origin_address` (TEXT), `origin_lat`, `origin_lng`, `destination_city` (VARCHAR, indexed), `destination_address` (TEXT), `destination_lat`, `destination_lng`, `departure_time` (TIMESTAMPTZ, indexed), `estimated_arrival` (TIMESTAMPTZ), `total_seats` (INT), `available_seats` (INT, CHECK (available_seats >= 0)), `price_per_seat` (NUMERIC(8,2)), `instant_booking` (BOOL, default true), `amenities` (JSONB / ARRAY: ['ac', 'music', 'luggage', 'no_smoking', 'ladies_only']), `status` (ENUM: 'published', 'in_transit', 'completed', 'cancelled'), `created_at`.
- **`carpool_bookings`**: `id` (UUID, PK), `carpool_ride_id` (FK -> carpool_rides.id), `passenger_id` (FK -> users.id), `seats_booked` (INT), `total_price` (NUMERIC(8,2)), `booking_status` (ENUM: 'confirmed', 'cancelled', 'completed'), `created_at`.

### 2.5 Wallet & Financials
- **`wallets`**: `id` (UUID, PK), `user_id` (FK -> users.id, UNIQUE), `balance` (NUMERIC(10,2), default 0.00, CHECK (balance >= 0)), `currency` (VARCHAR, default 'INR'), `updated_at`.
- **`wallet_transactions`**: `id` (UUID, PK), `wallet_id` (FK), `amount` (NUMERIC(10,2)), `type` (ENUM: 'credit', 'debit'), `purpose` (ENUM: 'topup', 'ride_fare', 'carpool_fare', 'driver_payout', 'refund'), `reference_id` (VARCHAR), `created_at`.
- **`driver_payouts`**: `id` (UUID, PK), `driver_id` (FK), `amount` (NUMERIC(10,2)), `upi_id` (VARCHAR), `status` (ENUM: 'pending', 'processed', 'failed'), `processed_at`.

### 2.6 Reviews, Notifications & Chat
- **`reviews`**: `id` (UUID, PK), `ride_id` (FK, nullable), `carpool_id` (FK, nullable), `reviewer_id` (FK -> users.id), `reviewee_id` (FK -> users.id), `rating` (INT, CHECK (rating BETWEEN 1 AND 5)), `comment` (TEXT), `created_at`.
- **`notifications`**: `id` (UUID, PK), `user_id` (FK), `title` (VARCHAR), `message` (TEXT), `type` (VARCHAR), `is_read` (BOOL, default false), `created_at`.
- **`chat_messages`**: `id` (UUID, PK), `context_type` ('ride' | 'carpool'), `context_id` (UUID), `sender_id` (FK -> users.id), `receiver_id` (FK -> users.id), `message_text` (TEXT), `created_at`.

---

## 3. Comprehensive Frontend-to-Backend Integration Matrix

| # | Frontend Screen & Component | User Action / Trigger | Target API Endpoint | HTTP Method | Request Body / Query Params | Response Structure | DB Tables Affected | Auth & Permissions |
|---|---|---|---|---|---|---|---|---|
| **1** | `LoginPage.tsx` | Click "Send OTP" | `/api/v1/auth/otp/send` | `POST` | `{ "phone": "+919876543210" }` | `{ "status": "sent", "expires_in": 300, "mock_otp": "4920" }` | `users` | Public |
| **2** | `LoginPage.tsx` | Submit 4-digit OTP | `/api/v1/auth/otp/verify` | `POST` | `{ "phone": "+919876543210", "otp": "4920" }` | `{ "access_token": "jwt...", "token_type": "bearer", "user": { "id", "name", "role", "rating" } }` | `users`, `user_profiles` | Public |
| **3** | `LoginPage.tsx` | Demo 1-Click Role Switch | `/api/v1/auth/demo-login` | `POST` | `{ "role": "passenger" \| "driver" \| "admin" }` | `{ "access_token": "jwt...", "user": {...} }` | `users`, `user_profiles` | Public (Dev mode) |
| **4** | `RegisterPage.tsx` | Create Account Form | `/api/v1/auth/register` | `POST` | `{ "full_name": "Rohan", "phone": "9823456789", "email": "rohan@ex.com", "role": "passenger" }` | `{ "user": { "id", "name", "role" }, "access_token": "jwt..." }` | `users`, `user_profiles`, `wallets` | Public |
| **5** | `LandingPage.tsx` & `BookRidePage.tsx` | Type Pickup & Dropoff | `/api/v1/rides/estimate-fare` | `POST` | `{ "pickup": { "address", "lat", "lng" }, "dropoff": { "address", "lat", "lng" } }` | `[ { "id": "bike", "title": "GOHOP Bike", "base_price": 35, "estimated_fare": 85, "estimated_mins": 3, "distance_km": 6.4 }, ... ]` | None (OSRM / Haversine Engine) | Optional / Public |
| **6** | `BookRidePage.tsx` | Click "Confirm & Request" | `/api/v1/rides/request` | `POST` | `{ "pickup_address", "pickup_lat", "pickup_lng", "dropoff_address", "dropoff_lat", "dropoff_lng", "vehicle_type": "bike" }` | `{ "ride_id": "uuid", "ride_code": "GH-84920", "status": "searching", "estimated_fare": 85, "otp": "4920" }` | `rides`, `ride_status_history` | Passenger JWT |
| **7** | `BookRidePage.tsx` | Live Driver Radar & Tracking | `/ws/rides/{ride_id}` | `WebSocket` | Real-time payload: Ping `{ "type": "location_sync" }` | Broadcast: `{ "status": "driver_assigned", "driver": { "name", "rating", "vehicle_plate" }, "location": { "lat", "lng" } }` | `rides`, `drivers` | Authenticated |
| **8** | `BookRidePage.tsx` | Click "Cancel Ride Request" | `/api/v1/rides/{ride_id}/cancel` | `POST` | `{ "reason": "Changed plans" }` | `{ "ride_id": "uuid", "status": "cancelled", "cancellation_fee": 0 }` | `rides`, `ride_status_history` | Passenger/Driver JWT |
| **9** | `CarpoolSearchPage.tsx` | Search Highway Rides | `/api/v1/carpools/search` | `GET` | `?from_city=Bengaluru&to_city=Mysuru&date=2026-11-22&seats=1&instant_only=false` | `{ "total": 3, "rides": [ { "id", "driver_name", "driver_avatar", "price_per_seat": 420, "available_seats": 3, "amenities": [...] } ] }` | `carpool_rides`, `drivers`, `user_profiles` | Public / Passenger |
| **10** | `CarpoolSearchPage.tsx` | Click "Book This Seat" | `/api/v1/carpools/{carpool_id}/book` | `POST` | `{ "seats_count": 1 }` | `{ "booking_id": "uuid", "carpool_id": "uuid", "seats_booked": 1, "total_price": 420, "status": "confirmed" }` | `carpool_rides` (Atomic Seat Decr), `carpool_bookings`, `wallets` | Passenger JWT (Transaction Safe) |
| **11** | `RideHistoryPage.tsx` | Load Past Trips & Receipts | `/api/v1/users/me/history` | `GET` | None | `[ { "id": "GH-84920", "type": "City Ride (Bike)", "origin": "...", "destination": "...", "amount": 65, "status": "Completed" }, ... ]` | `rides`, `carpool_bookings` | Passenger JWT |
| **12** | `DriverLayout.tsx` | Toggle Duty (Online/Offline) | `/api/v1/drivers/duty` | `PATCH` | `{ "is_online": true, "lat": 12.9352, "lng": 77.6245 }` | `{ "driver_id": "uuid", "is_online": true, "active_radar": true }` | `drivers` | Driver JWT |
| **13** | `DriverDashboard.tsx` | Fetch Incoming Ride Requests | `/api/v1/drivers/requests/nearby` | `GET` | `?radius_km=3.0` | `[ { "ride_id": "uuid", "vehicle_type": "bike", "passenger_name": "Neha V.", "pickup": "...", "dropoff": "...", "fare": 95 } ]` | `rides` | Driver JWT |
| **14** | `DriverDashboard.tsx` | Click "Accept Ride" | `/api/v1/rides/{ride_id}/accept` | `POST` | None | `{ "ride_id": "uuid", "status": "accepted", "passenger_phone": "...", "otp_required": true }` | `rides` (SELECT FOR UPDATE race safe), `ride_status_history` | Driver JWT |
| **15** | `DriverDashboard.tsx` | Complete Ride with OTP | `/api/v1/rides/{ride_id}/complete` | `POST` | `{ "otp": "4920", "actual_distance_km": 5.4 }` | `{ "ride_id": "uuid", "status": "completed", "final_fare": 95, "driver_earnings": 95 }` | `rides`, `wallets`, `wallet_transactions` | Driver JWT |
| **16** | `OfferRidePage.tsx` | Submit "Publish Highway Route" | `/api/v1/carpools/publish` | `POST` | `{ "origin_city": "Bengaluru", "destination_city": "Mysuru", "departure_time": "2026-11-22T06:30:00Z", "total_seats": 3, "price_per_seat": 450 }` | `{ "carpool_id": "uuid", "status": "published", "available_seats": 3 }` | `carpool_rides` | Verified Driver JWT |
| **17** | `EarningsPage.tsx` | Load Daily Earnings Chart & Payouts | `/api/v1/drivers/earnings` | `GET` | None | `{ "available_balance": 4250, "week_total": 13690, "chart_data": [ { "day": "Mon", "earnings": 1420 }, ... ] }` | `wallets`, `wallet_transactions`, `rides` | Driver JWT |
| **18** | `EarningsPage.tsx` | Click "Instant Bank Payout" | `/api/v1/wallet/payout` | `POST` | `{ "amount": 4250, "upi_id": "vikram@okhdfcbank" }` | `{ "payout_id": "uuid", "amount": 4250, "status": "processed", "reference_no": "UPI948210" }` | `wallets`, `driver_payouts`, `wallet_transactions` | Driver JWT |
| **19** | `AdminDashboard.tsx` | Real-time Fleet Telemetry & KPIs | `/api/v1/admin/overview` | `GET` | None | `{ "active_rides_now": 1482, "completed_today": 18450, "active_drivers": 3290, "gross_revenue_today": 842500, "recent_logs": [...] }` | `rides`, `drivers`, `wallet_transactions` | Admin JWT |
| **20** | `AdminLayout.tsx` & `SafetyPage.tsx` | Driver Aadhaar/RC Verification | `/api/v1/admin/drivers/{driver_id}/verify` | `POST` | `{ "decision": "approved" \| "rejected", "notes": "Aadhaar verified" }` | `{ "driver_id": "uuid", "verification_status": "approved" }` | `drivers`, `driver_documents` | Admin JWT |

---

## 4. Phased Execution Roadmap

- **Phase 1 (Current):** Inspect frontend, analyze every workflow, and formulate integration mapping.
- **Phase 2:** Initialize FastAPI backend project structure, virtual environment, and dependencies (`requirements.txt`).
- **Phase 3:** Configure PostgreSQL & SQLAlchemy 2.0 async engine with configuration management (`core/config.py`).
- **Phase 4:** Build normalized declarative ORM models and Alembic migrations.
- **Phase 5:** Implement JWT authentication, password hashing, and role-based access control.
- **Phase 6:** Implement passenger APIs (profiles, saved addresses, fare estimation).
- **Phase 7:** Implement driver partner APIs (onboarding, vehicle registration, duty toggle).
- **Phase 8:** Implement transaction-safe on-demand ride booking with driver matching.
- **Phase 9:** Implement intercity carpool publishing and atomic seat booking.
- **Phase 10:** Implement admin management, telemetry, and fleet overview APIs.
- **Phase 11:** Implement wallet ledger, transactions, and UPI payouts.
- **Phase 12:** Implement WebSockets for live driver location radar, ride status updates, and chat.
- **Phase 13:** Connect React frontend to live backend APIs via Axios and React Query, replacing mock data.
- **Phase 14:** Comprehensive end-to-end testing of passenger, driver, and admin journeys.
- **Phase 15:** Deployment configuration, Docker Compose, and documentation.
