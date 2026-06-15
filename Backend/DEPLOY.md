# Deploying the poker backend — free, no Blaze

The poker backend is **server-authoritative** (hidden hole cards, validated betting). Firebase Cloud Functions would require the paid **Blaze** plan, so instead we run the *same* secure Node backend on a **free host** and keep Auth + Realtime Database + security rules on Firebase **Spark (free)**.

```
Client (RN app) ──fetch──▶  Node poker backend (Render, free)  ──firebase-admin──▶  Firebase RTDB (Spark)
        └──────────────── Firebase Auth (Spark) ◀── ID tokens ──────────────────────────┘
```

## What's already done
- ✅ RTDB **security rules deployed to production** (`firebase deploy --only database`) — hidden hole cards + poker write-protection are live.
- ✅ Portable backend: `Backend/functions/src/server.ts` (Express) serves the same handlers as the Cloud Functions. Verified end-to-end against the emulator.
- ✅ `render.yaml` blueprint at the repo root.

## One-time deploy steps (you do these)

### 1. Get a Firebase service-account key
Firebase Console → ⚙ **Project settings → Service accounts → Generate new private key**. Downloads a JSON file. Keep it secret.

### 2. Put the code on GitHub
Render deploys from a Git repo. Push this repo to GitHub if it isn't already.

### 3. Create the Render service (free, no card)
1. Sign up at https://render.com with your GitHub account.
2. **New → Blueprint**, pick this repo. Render reads `render.yaml` and creates `rummy-poker-backend`.
   (Or **New → Web Service** manually: Root Dir `Backend/functions`, Build `npm install && npm run build`, Start `npm start`.)
3. Add the secret env var **`SERVICE_ACCOUNT_JSON`** = the *entire contents* of the key JSON from step 1.
4. Deploy. You'll get a URL like `https://rummy-poker-backend.onrender.com`.

### 4. Point the app at it
In `client/src/services/firebaseConfig.ts`:
```ts
export const USE_EMULATOR = false;                       // ← go live
export const PROD_FUNCTIONS_BASE = 'https://<your-render-url>';
```
Then rebuild the app: `cd client && npx react-native run-android`.

## Notes
- **Cold starts:** Render's free tier sleeps after ~15 min idle; the first request then takes ~30–50s. Fine for casual play.
- **Local dev** is unchanged: `USE_EMULATOR = true` + the Firebase emulator + `adb reverse`.
- If you ever enable Blaze, the Cloud Functions path still works (`firebase deploy --only functions`) — same handlers, exported from `src/index.ts`.

## Test the deployed server
```bash
curl https://<your-render-url>/            # -> {"ok":true,"service":"poker-backend"}
```
