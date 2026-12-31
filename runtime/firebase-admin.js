import admin from 'firebase-admin';

export function initializeFirebaseAdmin() {
  if (admin.apps.length) return admin;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('Missing FIREBASE_SERVICE_ACCOUNT_JSON');
  const serviceAccount = JSON.parse(raw);
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  return admin;
}

export function getAdminAuth() {
  return initializeFirebaseAdmin().auth();
}

export function getAdminDb() {
  return initializeFirebaseAdmin().firestore();
}
