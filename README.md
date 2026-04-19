# Delfos Mobile — Kinetic Digital Oracle

A React Native (Expo Snack) app that transforms random Wikipedia articles into oracle-like revelations, triggered by physically shaking the device.

## Features

- **Entropy Mode** — Fetches a completely random article from English Wikipedia as the oracle's answer
- **Shake Detection** — Accelerometer-based state machine (idle → chaos → brake → reveal)
- **Chaos Visuals** — Glitch text animation and red overlay during the shaking phase
- **Sensor Dashboard** — Real-time accelerometer data with an interactive tilt ball
- **Firebase Auth** — Email/password authentication via REST API
- **Tab + Stack Navigation** — Oracle flow, sensor debug screen, and profile/auth screen

## Tech Stack

- React Native + Expo (Snack-compatible single file)
- TypeScript
- `expo-sensors` (Accelerometer)
- `expo-image` for Wikipedia thumbnails
- Firebase Auth (REST API — no SDK dependency)
- Wikipedia REST API (`en.wikipedia.org`)

## How It Works

1. Open the app and tap **Entropy**
2. Type a question
3. **Shake the device** — the screen enters chaos mode (glitch text + red flash)
4. **Stop shaking** — the oracle fetches a random Wikipedia article
5. The article is revealed as the oracle's answer to your question

> On web, use the "Simulate Shake" button since browser accelerometer APIs are limited.

## Running

This project is designed to run on [Expo Snack](https://snack.expo.dev/). Copy `App.tsx` into a new Snack, or run locally:

```bash
npx expo start
```

## Project Structure

```
├── App.tsx          # Single-file app (all screens, logic, styles)
├── app.json         # Expo configuration
├── package.json     # Dependencies
├── index.ts         # Entry point
├── assets/          # App icons and splash
└── components/      # Expo default components
```

## Security Note

The Firebase API key in `App.tsx` is a **client-side web key** — it is [designed to be public](https://firebase.google.com/docs/projects/api-keys). Security is enforced via Firebase Security Rules, not key secrecy.
