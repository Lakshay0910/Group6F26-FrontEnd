# DriveWise — Smartphone-Based Driver Analytics System

**Group 6 | SENG71000 — Systems Analysis and Design | Fall 2026**

**Team:** Lakshay Bhatia, Salman Imran, and Khushboo Nayyar

DriveWise is a university project that uses a smartphone to record trips and help drivers understand their driving habits. The app combines GPS tracking, driving statistics, trip history, score-based analytics, and demonstration rewards and insurance benefits. It also includes a prototype parent interface.

> **Project status (December 2026):** Core features have been implemented and tested locally on an iOS simulator. Cloud deployment and physical-device validation are still in progress. DriveWise is an educational prototype, not a certified road-safety, insurance, or telematics product.

## Features

### Accounts and interface
- Driver and parent role selection, with a prototype parent dashboard.
- Firebase Authentication for registration, login, and persistent sessions.
- Driver dashboard, profile, account settings, and help/support information.
- Light mode, dark mode, and system appearance preferences, saved between sessions.

### Trip recording and scores
- Start and end authenticated trips through the Express API.
- Foreground GPS tracking for route coordinates, distance, speed, and maximum speed.
- Motion sensor readings on supported devices, including sudden-movement detection.
- Prototype driving score using GPS-based harsh braking and rapid acceleration detection.
- Trip completion summary with driving statistics.
- Authenticated trip history and trip details using records stored in PostgreSQL.
- Recorded GPS route visualization on the native mobile map (when coordinates are available).
- Recent, weekly, and monthly driving-score views and driving analytics.

### Demonstration benefits
- Score-based reward cards with example retailer offers.
- Example insurance discount tiers derived from the monthly driving score.

**Important:** Retailer rewards and insurance discounts are simulated. They are not real offers, partnerships, policies, or guaranteed savings. The prototype does not share driving data with insurers.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Mobile | React Native, Expo SDK 58, TypeScript |
| UI and maps | React Native Maps, React Native SVG, Expo Location, Expo Sensors |
| Authentication | Firebase Authentication and Firebase Admin SDK |
| Backend | Node.js, Express, TypeScript |
| Database | Supabase PostgreSQL |
| Development | Git, GitHub, Azure DevOps |
| Planned deployment | Render web service for the backend |

## Project structure

```text
.
├── App.tsx                    # Main mobile app and screen navigation
├── Components/                # Screens, UI components, trip map
├── services/                  # GPS, motion, driving score, API services
├── theme/                     # Appearance preferences and theme colors
├── config/api.ts              # Shared backend API URL configuration
├── firebaseConfig.ts          # Firebase client initialization
├── backend/
│   ├── src/                   # Express server, routes, Firebase verification, DB
│   ├── certs/                 # Public database CA certificate
│   └── secrets/               # Local private credentials (not committed)
└── supabase/migrations/       # PostgreSQL schema migrations
```

## Run locally

### Prerequisites
- Node.js and npm.
- An iOS simulator, Android emulator, or compatible physical device.
- Access to the project's Firebase configuration and Supabase PostgreSQL database.
- A Firebase Admin service-account JSON file for the backend.

### 1. Clone and install the mobile app

```bash
git clone https://github.com/Lakshay0910/Group6F26-FrontEnd.git
cd Group6F26-FrontEnd
npm ci
```

### 2. Configure the backend

```bash
cd backend
npm ci
```

Create `backend/.env` with your own authorized connection string:

```dotenv
DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<database>
PORT=3000
```

For local Firebase Admin initialization, place the **private** service-account JSON at:

```text
backend/secrets/firebase-service-account.json
```

The backend can alternatively read a `FIREBASE_SERVICE_ACCOUNT` environment variable containing the complete service-account JSON. Its database connection uses the CA certificate in `backend/certs/`.

**Never commit** `.env`, database passwords, service-account JSON, or other secret values. Do not put private server credentials in Expo public environment variables.

Start the backend in development mode:

```bash
npm run dev
```

Verify that the health endpoint responds at `http://localhost:3000/api/health`.

### 3. Start the mobile app

From the repository root, in a separate terminal:

```bash
EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo start
```

Open the app in your simulator or supported development environment. `localhost` works for the iOS simulator when the backend runs on the same Mac; a physical phone generally needs a reachable network URL or deployed HTTPS API instead.

`EXPO_PUBLIC_API_URL` is the backend **base URL** (without `/api/trips`). If omitted, the app defaults to `http://localhost:3000`. As an Expo public setting, this value is embedded in the client and must not contain secrets.

### Build and type-check

```bash
# Repository root
npx tsc --noEmit

# Backend folder
cd backend
npm run build
npm start
```

## API overview

The Express backend exposes:

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Public health check |
| POST | `/api/trips/start` | Start an authenticated trip |
| POST | `/api/trips/end` | Complete a trip and save stats / route points |
| GET | `/api/trips/history` | Get the authenticated driver's completed trips |
| GET | `/api/trips/:tripId/route` | Read an owned completed trip's saved GPS route |

Trip endpoints require a Firebase ID token in the `Authorization: Bearer <token>` header. The server uses Firebase Admin to verify it and PostgreSQL to store trip information. Trip endpoints also have basic per-IP rate limiting.

## Render deployment (in progress)

The repository is public and can be selected through Render's **Public Git Repository** option using:

```text
https://github.com/Lakshay0910/Group6F26-FrontEnd
```

Expected backend service settings:

| Setting | Value |
| --- | --- |
| Service type | Web Service |
| Runtime | Node |
| Branch | `main` |
| Root directory | `backend` |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Configure private Render environment variables `DATABASE_URL` and `FIREBASE_SERVICE_ACCOUNT`. The platform provides its runtime port through `PORT`. After verifying the deployed service, point the mobile app's `EXPO_PUBLIC_API_URL` at its HTTPS base URL and rebuild/restart the Expo app as appropriate.

**Deployment is not yet confirmed as complete.** Verify production startup, Firebase verification, PostgreSQL SSL connectivity, route ownership between accounts, and proxy-aware rate limiting before relying on the service.

## Current limitations

- GPS recording currently works while the app is active; background tracking and recovery after an interrupted trip are not implemented.
- Driving scores are experimental and based on simple GPS-derived acceleration/braking rules, not validated driving-safety measurements.
- Speeding and some other driving-event categories are not fully implemented.
- Route storage occurs when a trip ends, subject to API request-size and route-point limits.
- Parent-driver account linking is still a demonstration flow rather than a production monitoring system.
- Rewards and insurance tiers are demonstration data only.
- Native route-map testing has focused on the iOS simulator; Android and physical-device verification remain outstanding.
- Cloud deployment and production security checks are ongoing.

## Team and purpose

Developed by **Lakshay Bhatia**, **Salman Imran**, and **Khushboo Nayyar** for **SENG71000 — Systems Analysis and Design**, Fall 2026. The project demonstrates mobile app development, authentication, geolocation, API design, relational data storage, and iterative team delivery.

See the repository's `LICENSE` file for license terms.
