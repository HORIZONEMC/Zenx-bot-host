# ZENX Runtime Prototype

Deploy this folder as a Render Web Service.

- Root Directory: `runtime`
- Build Command: `npm install`
- Start Command: `npm start`
- Health Check Path: `/health`
- Environment variable: `ZENX_RUNTIME_KEY` (generate a long random secret; never commit it)

This is only a health/status prototype. It does not execute uploaded bot code or keep Discord Gateway bots online. Render Free Web Services can sleep when idle, so this is not 24/7 bot hosting.
