# GOHOP Mobile (React Native / Expo — Android & iOS)

Native Android & iOS mobile application migrated from the GOHOP React web frontend, preserving all Passenger, Driver, Admin, Public, and Auth workflows.

## Prerequisites

- **Node.js**: Expo SDK 58 targets Node `>= 22.13.0` (if you see an engine warning on Node 20, upgrade Node LTS for best compatibility).
- **Android**: Android Studio Emulator or Expo Go on an Android phone.
- **iOS**: Xcode Simulator on macOS, or **Expo Go** on iPhone/iPad (even when developing on Windows), or **EAS Build** (`eas build -p ios`) for standalone `.ipa` builds.

## Quick Start

```bash
cd Go-HUB/mobile
npm start
```

Then press:
- `a` to open on Android Emulator
- `i` to open on iOS Simulator (macOS)
- Or scan the QR code with **Expo Go** on Android or iOS

## Connecting to the FastAPI Backend

By default (`src/services/api.ts`):
- **Android Emulator**: `http://10.0.2.2:8000/api/v1`
- **iOS Simulator**: `http://localhost:8000/api/v1`
- **Physical Device (Expo Go)**: Uses the Expo development host automatically. Keep the phone and computer on the same Wi-Fi and start FastAPI with `--host 0.0.0.0`.
- **Manual override**: Copy `.env.example` to `.env`, set `EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LAN_IP>:8000/api/v1`, then restart Expo.

Some screens use bundled demo data; API-backed screens require a reachable backend and show a retry option when a request fails.
In development mode without an SMS gateway, the returned test OTP is shown and prefilled on the OTP screen.
Ride status, driver offers, and open ride chats receive authenticated WebSocket updates instead of periodic polling. The app fetches initial state once and reconciles again after reconnecting.

### Driver journey demo

With the backend running in development mode, choose **Driver** on the login screen and tap **Login as Driver**. This signs in as **Afrid** (`8688501270`), puts the demo driver on duty, and provides a nearby sample ride request. Accept it, mark arrival, enter PIN `4829`, then start and complete the trip. The demo account uses a fixed development location so this flow can be exercised on a phone without GPS access.

The driver footer stays in driver workflows: **City Rides** opens the request radar, **Intercity Pool** shows the driver's published trips and passenger bookings, **Offer Carpool** publishes a trip, and **Earnings** shows driver payouts. Passenger ride search and seat-booking screens are not used in the driver tabs.
