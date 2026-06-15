// ─────────────────────────────────────────────────────────────────────────────
// firebaseConfig.ts — optional Firebase Emulator Suite wiring for local dev.
//
// The poker Cloud Functions only run locally (emulator) until deployed. When
// USE_EMULATOR is true, the app routes Auth + Realtime Database + Functions to
// the local emulators. The device reaches the host via `adb reverse` on ports
// 9099 (auth), 9000 (database), 5001 (functions).
//
// Flip USE_EMULATOR to false to use production Firebase.
// ─────────────────────────────────────────────────────────────────────────────

import { getAuth } from '@react-native-firebase/auth';
import { getDatabase } from '@react-native-firebase/database';

export const USE_EMULATOR = false;
const PROJECT_ID = 'rummygame-d8a27';
const EMU_HOST = 'localhost'; // forwarded to the dev machine via `adb reverse`

// Your deployed poker backend (the standalone Node server, e.g. on Render).
// Set this to your service URL, then flip USE_EMULATOR to false to go live.
// Routes are flat: `${PROD_FUNCTIONS_BASE}/createPokerRoom`, etc.
export const PROD_FUNCTIONS_BASE = 'https://rummy-poker-backend.onrender.com';

export const FUNCTIONS_BASE = USE_EMULATOR
  ? `http://${EMU_HOST}:5001/${PROJECT_ID}/us-central1`
  : PROD_FUNCTIONS_BASE;

let connected = false;
export function connectEmulators(): void {
  if (!USE_EMULATOR || connected) return;
  connected = true;
  try {
    getAuth().useEmulator(`http://${EMU_HOST}:9099`);
    getDatabase().useEmulator(EMU_HOST, 9000);
    console.log('🔌 Firebase emulators connected:', EMU_HOST);
  } catch (e) {
    console.warn('Failed to connect Firebase emulators', e);
  }
}
