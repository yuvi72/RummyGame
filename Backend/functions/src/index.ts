// Firebase Cloud Functions entry point (used when deploying to Firebase / Blaze).
// The same handlers also run on a free Node host via server.ts — see handlers.ts.

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { ApiError, HANDLERS } from './poker/handlers';

// Pin the Admin SDK to the rules-bound "<project>-default-rtdb" instance when
// emulating (no-op in production). See the emulator namespace note.
const emulatorHost = process.env.FIREBASE_DATABASE_EMULATOR_HOST;
const projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || 'rummygame-d8a27';
const databaseURL = emulatorHost ? `http://${emulatorHost}/?ns=${projectId}-default-rtdb` : undefined;
initializeApp(databaseURL ? { databaseURL } : undefined);

export const ping = onCall(() => ({ ok: true, ts: Date.now() }));

function wrap(handler: (uid: string | undefined, data: any) => Promise<any>) {
  return onCall(async req => {
    try {
      return await handler(req.auth?.uid, req.data ?? {});
    } catch (e) {
      if (e instanceof ApiError) throw new HttpsError(e.code as any, e.message);
      throw new HttpsError('internal', (e as any)?.message ?? 'Internal error');
    }
  });
}

export const createPokerRoom = wrap(HANDLERS.createPokerRoom);
export const joinPokerRoom = wrap(HANDLERS.joinPokerRoom);
export const setPlayerReady = wrap(HANDLERS.setPlayerReady);
export const leavePokerRoom = wrap(HANDLERS.leavePokerRoom);
export const startPokerHand = wrap(HANDLERS.startPokerHand);
export const playerAction = wrap(HANDLERS.playerAction);
export const forceTimeout = wrap(HANDLERS.forceTimeout);
