// ─────────────────────────────────────────────────────────────────────────────
// pokerApi.ts — client for the poker Cloud Functions.
//
// Calls the HTTPS callables directly via fetch (no @react-native-firebase/
// functions native module needed): POST { data } with the user's ID token.
// ─────────────────────────────────────────────────────────────────────────────

import { getAuth } from '@react-native-firebase/auth';
import { PlayerAction } from '../../../shared/types/schema';
import { FUNCTIONS_BASE } from './firebaseConfig';
import { beginRequest, endRequest } from './serverStatus';

// Generous timeout so a free-host cold start (~30–50s) still completes.
const REQUEST_TIMEOUT_MS = 65000;

async function callFn<T = any>(name: string, data: Record<string, unknown>): Promise<T> {
  const user = getAuth().currentUser;
  if (!user) throw new Error('You must be signed in');
  const token = await user.getIdToken();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  beginRequest();
  try {
    const res = await fetch(`${FUNCTIONS_BASE}/${name}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data }),
      signal: controller.signal,
    });

    const json = await res.json().catch(() => ({}));
    if (json.error) throw new Error(json.error.message || `${name} failed`);
    if (!res.ok) throw new Error(`${name} failed (${res.status})`);
    return json.result as T;
  } catch (e: any) {
    if (e?.name === 'AbortError') {
      throw new Error('Server took too long to respond. Please try again.');
    }
    throw e;
  } finally {
    clearTimeout(timeout);
    endRequest();
  }
}

// Best-effort warm-up: pings the backend so the dyno starts waking before the
// user acts. No-op against the emulator (no flat health route there).
export async function wakeBackend(): Promise<void> {
  try {
    await fetch(`${FUNCTIONS_BASE.replace(/\/[^/]*\/us-central1$/, '')}/`, { method: 'GET' });
  } catch {
    /* ignore */
  }
}

export const createPokerRoom = (roomId: number, playerCount: number, userName: string) =>
  callFn<{ ok: boolean; roomId: number; playerId: string }>('createPokerRoom', {
    roomId, playerCount, userName,
  });

export const joinPokerRoom = (roomId: number, userName: string) =>
  callFn<{ ok: boolean; roomId: number; playerId: string; playerCount: number }>('joinPokerRoom', {
    roomId, userName,
  });

export const setPlayerReady = (roomId: number, ready: boolean) =>
  callFn<{ ok: boolean }>('setPlayerReady', { roomId, ready });

export const startPokerHand = (roomId: number) =>
  callFn<{ ok: boolean; activePlayer: string; pot: number }>('startPokerHand', { roomId });

export const playerAction = (roomId: number, action: PlayerAction, amount?: number) =>
  callFn<{ ok: boolean; ended: boolean; phase: string; activePlayer: string | null; pot: number }>(
    'playerAction', { roomId, action, amount },
  );

export const forceTimeout = (roomId: number) =>
  callFn<{ ok: boolean; timedOut: boolean }>('forceTimeout', { roomId });

export const leavePokerRoom = (roomId: number) =>
  callFn<{ ok: boolean }>('leavePokerRoom', { roomId });
