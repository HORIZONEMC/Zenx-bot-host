# Enable the ZENX trusted Discord bot worker

This release supports a fixed, trusted Discord connection template. It does NOT run uploaded JavaScript or arbitrary user code.

## 1. Firebase Admin credential
Create a dedicated Firebase service account for the project with only the permissions needed for Firebase Authentication token verification and Firestore access. Store its complete JSON key as a Render secret environment variable named `FIREBASE_SERVICE_ACCOUNT_JSON` on BOTH the existing web service and the worker. Never commit the JSON key or paste it into chat.

## 2. Encryption key
Generate a cryptographically random 32-byte key encoded as 64 hexadecimal characters. Set the exact same value as `ZENX_TOKEN_ENCRYPTION_KEY` on BOTH Render services. Keep it private and back it up securely. If it is lost, encrypted Discord tokens cannot be recovered.

## 3. Existing Render Web Service
Keep:
- Root Directory: `runtime`
- Build Command: `npm install`
- Start Command: `npm start`
Add environment variables:
- `FIREBASE_SERVICE_ACCOUNT_JSON`
- `ZENX_TOKEN_ENCRYPTION_KEY`
Keep the existing `ZENX_RUNTIME_KEY` secret if other integrations use it.

## 4. Create the Background Worker
In Render, create a new Background Worker connected to the same GitHub repository and branch:
- Root Directory: `runtime`
- Build Command: `npm install`
- Start Command: `npm run worker`
- Add `FIREBASE_SERVICE_ACCOUNT_JSON`
- Add `ZENX_TOKEN_ENCRYPTION_KEY`
Choose a paid always-on compute plan. Render Free does not support always-on background workers.

## 5. Connect a bot
After BOTH services deploy:
1. Open the ZENX dashboard and open a project.
2. Paste the Discord bot token into the password-style token field and choose Save token securely.
3. The control API encrypts it with AES-256-GCM before writing it to the private Firestore secrets path.
4. Press Start bot. The worker polls the Firestore command queue and connects using the built-in Discord.js template.
5. Refresh bot status. It should show Online when Discord accepts the token.

## Security and limitations
- Never put tokens in project files, GitHub, screenshots, or chat.
- Firestore client rules deny access to the secrets subcollection. Only the server Admin SDK can read it.
- Tokens are never returned by the API and are never logged by this worker.
- The worker only runs the built-in Discord connection template. It does not execute uploaded files.
- This first MVP connects with the Guilds intent and reports online/offline status. It does not yet provide custom commands, live log streaming, multiple independent sandbox containers, or guaranteed zero-downtime recovery.
- Run only bots and accounts you own or are authorized to manage, and follow Discord's Developer Terms and policies.
