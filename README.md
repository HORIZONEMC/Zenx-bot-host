# ZENX Bot Host
Mobile-friendly Firebase project dashboard MVP. Email/password registration and bot project metadata; no bot runtime, Discord OAuth, file upload or live console yet.

1. Create a Firebase project and add a Web app.
2. Copy its web configuration into firebase-config.js (public web config only).
3. Enable Authentication > Email/Password.
4. Create Firestore and publish firestore.rules in the Rules tab.
5. Deploy the repository as a static site on Vercel (no build command, root directory .).
6. Add your deployed domain under Authentication authorized domains.

A separate isolated runtime service is required for actual bot execution. Do not put bot tokens or service-account keys in the frontend or Firestore project documents. Discord login needs a server-side OAuth integration. Test with two accounts before public launch.