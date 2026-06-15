// ─────────────────────────────────────────────────────────────────────────────
// server.ts — standalone HTTP server for the poker backend.
//
// Runs the SAME secure handlers as the Firebase Cloud Functions, but on any
// plain Node host (Render/Railway/VPS) — no Blaze required. Uses firebase-admin
// to verify Firebase ID tokens and read/write the project's Realtime Database.
//
// Speaks the Firebase "callable" protocol the client already uses:
//   POST /<name>   body {"data": {...}}   ->   {"result": ...} | {"error": {...}}
//
// Env:
//   PORT                    (Render sets this; default 8080)
//   SERVICE_ACCOUNT_JSON    service-account key JSON (production)
//   DATABASE_URL            RTDB url (default: asia-southeast1 instance)
//   FIREBASE_*_EMULATOR_HOST set these to run against the local emulator
// ─────────────────────────────────────────────────────────────────────────────

import express from 'express';
import { initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { ApiError, HANDLERS } from './poker/handlers';

const PROJECT = process.env.GCLOUD_PROJECT || 'rummygame-d8a27';

// ── Admin SDK init (emulator vs production) ──────────────────────────────────
const dbEmu = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
if (dbEmu) {
  initializeApp({ projectId: PROJECT, databaseURL: `http://${dbEmu}/?ns=${PROJECT}-default-rtdb` });
  console.log('⚙️  server: using emulator RTDB', dbEmu);
} else {
  const databaseURL =
    process.env.DATABASE_URL ||
    `https://${PROJECT}-default-rtdb.asia-southeast1.firebasedatabase.app`;
  const saJson = process.env.SERVICE_ACCOUNT_JSON;
  // A Render "Secret File" is mounted at /etc/secrets/<name>; point
  // GOOGLE_APPLICATION_CREDENTIALS at it (or set SERVICE_ACCOUNT_JSON directly).
  const adcPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (saJson && saJson.trim().length > 1) {
    let parsed: any;
    try {
      parsed = JSON.parse(saJson);
    } catch {
      throw new Error('SERVICE_ACCOUNT_JSON is not valid JSON — paste the entire key file contents.');
    }
    initializeApp({ credential: cert(parsed), databaseURL });
    console.log('⚙️  server: production RTDB', databaseURL, '| service account (env):', parsed.client_email);
  } else if (adcPath) {
    // firebase-admin's applicationDefault() reads the file at GOOGLE_APPLICATION_CREDENTIALS.
    initializeApp({ credential: applicationDefault(), databaseURL });
    console.log('⚙️  server: production RTDB', databaseURL, '| credentials from file:', adcPath);
  } else {
    throw new Error(
      'No Firebase credentials found. Either set the env var SERVICE_ACCOUNT_JSON to your ' +
      'service-account key JSON, OR add the key as a Render Secret File and set the env var ' +
      'GOOGLE_APPLICATION_CREDENTIALS to its path (e.g. /etc/secrets/service-account.json). ' +
      'See Backend/DEPLOY.md.',
    );
  }

  // Async boot self-check (logs only) so RTDB connectivity issues are visible.
  (async () => {
    try {
      await Promise.race([
        getDatabase().ref('/.info/serverTimeOffset').get(),
        new Promise((_r, rej) => setTimeout(() => rej(new Error('timeout after 15s')), 15000)),
      ]);
      console.log('✅ RTDB reachable');
    } catch (e: any) {
      console.error('❌ RTDB self-check failed:', e?.message);
    }
  })();
}

const HTTP_STATUS: Record<string, number> = {
  unauthenticated: 401, 'permission-denied': 403, 'not-found': 404,
  'already-exists': 409, 'invalid-argument': 400, 'failed-precondition': 400, internal: 500,
};

const app = express();
app.use(express.json());

// Permissive CORS (RN doesn't need it; handy for a web client / debugging).
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/', (_req, res) => res.json({ ok: true, service: 'poker-backend' }));

app.post('/:name', async (req, res) => {
  const handler = HANDLERS[req.params.name];
  if (!handler) return res.status(404).json({ error: { message: 'Unknown function' } });

  // Verify the Firebase ID token (if present) -> uid.
  let uid: string | undefined;
  const m = (req.headers.authorization || '').match(/^Bearer (.+)$/);
  if (m) {
    try {
      uid = (await getAuth().verifyIdToken(m[1])).uid;
    } catch {
      /* leave uid undefined -> handler rejects if it requires auth */
    }
  }

  try {
    const result = await handler(uid, req.body?.data ?? {});
    res.json({ result });
  } catch (e) {
    const code = e instanceof ApiError ? e.code : 'internal';
    const message = (e as any)?.message ?? 'Internal error';
    res.status(HTTP_STATUS[code] ?? 500).json({ error: { message, status: code } });
  }
});

const port = Number(process.env.PORT) || 8080;
app.listen(port, () => console.log(`🃏 poker backend listening on :${port}`));
