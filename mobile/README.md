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
- **Physical Device (Expo Go)**: Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LAN_IP>:8000/api/v1`.

Some screens use bundled demo data; API-backed screens require a reachable backend and show a retry option when a request fails.
