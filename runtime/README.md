# ZENX Runtime

The runtime contains two separate Render services:

## Web Service (control plane)
- Root Directory: `runtime`
- Build: `npm install`
- Start: `npm start`
- Health check: `/health`

## Background Worker (Discord connection MVP)
- Root Directory: `runtime`
- Build: `npm install`
- Start: `npm run worker`
- Requires paid always-on compute on Render.

## Required Render secrets
Set on BOTH services:
- `FIREBASE_SERVICE_ACCOUNT_JSON`: dedicated Firebase service-account JSON key.
- `ZENX_TOKEN_ENCRYPTION_KEY`: cryptographically random 32-byte key, 64 hex characters.

The web service also retains `ZENX_RUNTIME_KEY` for its prototype status endpoint.

Follow [RENDER-WORKER-SETUP.md](./RENDER-WORKER-SETUP.md) before enabling the worker.

## Supported MVP
The dashboard can save a Discord bot token through an authenticated API. The server encrypts it using AES-256-GCM and stores it in a Firestore path inaccessible to browser clients. The worker consumes Start/Stop/Restart queue requests and runs only a built-in Discord.js connection template.

Uploaded source files are cloud storage only. Arbitrary uploaded code is NOT executed. Custom commands, live log streaming, per-bot sandbox containers, and production-grade recovery are not implemented yet.
