# ZENX Bot Host — lifecycle queue setup

The dashboard now has Request Start, Request Stop and Request Restart controls.
They write owner-scoped lifecycle command documents to:
`bots/{botId}/commands/{commandId}`.

## Publish Firestore rules
1. Open https://console.firebase.google.com/project/zenx-bot-host/firestore/rules
2. Replace the rules with the repository's current `firestore.rules`.
3. Click Publish.
4. Wait for the Firebase Hosting deployment from GitHub Actions to finish.
5. Sign in, open a project and submit a lifecycle request.

## Important current limitation
A successful request means only that the command was queued in Firestore.
It does NOT mean a Discord bot is running. The isolated Node.js worker,
server-side Firebase token verification, secure secret injection, process
supervision, and live log streaming are not deployed yet.

Do not paste Discord bot tokens into project files or send them in chat.
Never expose Render environment secrets in frontend JavaScript.

## Next production components
- Authenticated control API verifies Firebase ID tokens and project ownership.
- Private queue consumer claims commands with idempotency and lease expiry.
- Dedicated isolated runner executes Node.js projects with resource limits.
- Secret manager injects bot tokens only into the target process.
- Supervisor records running/stopped/failed states and bounded logs.
