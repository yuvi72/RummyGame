// ─────────────────────────────────────────────────────────────────────────────
// handlers.ts — framework-agnostic poker handlers.
//
// Each handler is a plain `(uid, data) => Promise<result>` that throws ApiError.
// They back BOTH the Firebase onCall wrappers (poker/*.ts) and the standalone
// Express server (server.ts), so the secure backend can run on Cloud Functions
// (Blaze) OR any free Node host (Render/Railway) with firebase-admin.
// ─────────────────────────────────────────────────────────────────────────────

import { getDatabase } from 'firebase-admin/database';
import { PlayerAction, RoomData, Player } from '../../../../shared/types/schema';
import { POKER_CONSTANTS } from '../../../../shared/constants/game';
import { setupHand, SeatInput } from '../../../../shared/poker/handSetup';
import { applyAndResolve } from './engine';

export type ApiCode =
  | 'unauthenticated' | 'invalid-argument' | 'not-found'
  | 'failed-precondition' | 'permission-denied' | 'already-exists' | 'internal';

export class ApiError extends Error {
  constructor(public code: ApiCode, message: string) {
    super(message);
  }
}

const requireUid = (uid?: string): string => {
  if (!uid) throw new ApiError('unauthenticated', 'Sign in required');
  return uid;
};
const seatFromKey = (key: string): number => {
  const n = parseInt(key.replace(/\D/g, ''), 10);
  return Number.isNaN(n) ? 0 : n;
};

// ── Lobby ─────────────────────────────────────────────────────────────────────
export async function createPokerRoomHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId, playerCount, userName, smallBlind, bigBlind } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');
  const count = Number(playerCount) || 2;
  if (count < POKER_CONSTANTS.MIN_PLAYERS || count > POKER_CONSTANTS.MAX_PLAYERS) {
    throw new ApiError('invalid-argument', `playerCount must be ${POKER_CONSTANTS.MIN_PLAYERS}-${POKER_CONSTANTS.MAX_PLAYERS}`);
  }

  const db = getDatabase();
  const roomRef = db.ref(`room/${roomId}`);
  if ((await roomRef.get()).exists()) throw new ApiError('already-exists', 'Room already exists');

  const host: Player = {
    userId: uid, userName: userName || 'Host', connected: true, dropped: false,
    ready: true, holeCards: [], chips: POKER_CONSTANTS.STARTING_CHIPS,
    currentBet: 0, totalBetThisHand: 0, hasFolded: false, isAllIn: false, seatIndex: 0,
  };
  const room: RoomData = {
    status: 'waiting', gameType: 'poker', roomId: Number(roomId), playerCount: count,
    createdAt: new Date().toISOString(), hostUid: uid, players: { p1: host },
    communityCards: [], pot: 0, currentBet: 0,
    minRaise: bigBlind || POKER_CONSTANTS.DEFAULT_BIG_BLIND, lastRaiseAmount: 0,
    dealerIndex: 0, actionNumber: 0,
    blinds: {
      smallBlind: smallBlind || POKER_CONSTANTS.DEFAULT_SMALL_BLIND,
      bigBlind: bigBlind || POKER_CONSTANTS.DEFAULT_BIG_BLIND,
    },
  };
  await roomRef.set(room);
  return { ok: true, roomId: Number(roomId), playerId: 'p1' };
}

export async function joinPokerRoomHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId, userName } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');

  const db = getDatabase();
  const roomRef = db.ref(`room/${roomId}`);
  let assignedId = '';
  const res = await roomRef.transaction((room: RoomData | null) => {
    if (!room || room.gameType !== 'poker') return room;
    const players = room.players ?? {};
    const existing = Object.entries(players).find(([, p]) => p.userId === uid);
    if (existing) { assignedId = existing[0]; return room; }
    const seated = Object.values(players).filter(p => !p.dropped);
    if (seated.length >= room.playerCount) return room;
    const seatIndex = Object.keys(players).length;
    assignedId = `p${seatIndex + 1}`;
    players[assignedId] = {
      userId: uid!, userName: userName || `Player ${seatIndex + 1}`, connected: true,
      dropped: false, ready: false, holeCards: [], chips: POKER_CONSTANTS.STARTING_CHIPS,
      currentBet: 0, totalBetThisHand: 0, hasFolded: false, isAllIn: false, seatIndex,
    };
    room.players = players;
    return room;
  });
  const room = res.snapshot.val() as RoomData | null;
  if (!room) throw new ApiError('not-found', 'Room not found');
  if (room.gameType !== 'poker') throw new ApiError('failed-precondition', 'Not a poker room');
  if (!assignedId) throw new ApiError('failed-precondition', 'Room is full');
  return { ok: true, roomId: Number(roomId), playerId: assignedId, playerCount: room.playerCount };
}

export async function setPlayerReadyHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId, ready } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');
  const db = getDatabase();
  const room = (await db.ref(`room/${roomId}`).get()).val() as RoomData | null;
  if (!room) throw new ApiError('not-found', 'Room not found');
  const entry = Object.entries(room.players ?? {}).find(([, p]) => p.userId === uid);
  if (!entry) throw new ApiError('permission-denied', 'You are not in this room');
  await db.ref(`room/${roomId}/players/${entry[0]}/ready`).set(!!ready);
  return { ok: true };
}

export async function leavePokerRoomHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');
  const db = getDatabase();
  const room = (await db.ref(`room/${roomId}`).get()).val() as RoomData | null;
  if (!room) return { ok: true };
  const entry = Object.entries(room.players ?? {}).find(([, p]) => p.userId === uid);
  if (!entry) return { ok: true };
  const [playerId, player] = entry;

  if (room.status === 'playing' && !player.hasFolded && !player.dropped) {
    if (room.activePlayer === playerId) {
      await applyAndResolve(db, roomId, room, playerId, 'fold', undefined);
    } else {
      await db.ref(`room/${roomId}/players/${playerId}/hasFolded`).set(true);
    }
    await db.ref(`room/${roomId}/players/${playerId}/dropped`).set(true);
    return { ok: true, folded: true };
  }

  const remaining = Object.entries(room.players ?? {}).filter(([pid]) => pid !== playerId);
  if (remaining.length === 0) {
    await db.ref(`room/${roomId}`).remove();
    await db.ref(`roomPrivate/${roomId}`).remove();
    return { ok: true, roomClosed: true };
  }
  const updates: Record<string, unknown> = {};
  updates[`room/${roomId}/players/${playerId}`] = null;
  if (room.hostUid === uid) {
    const [newHostId, newHost] = remaining[0];
    updates[`room/${roomId}/hostUid`] = newHost.userId;
    updates[`room/${roomId}/players/${newHostId}/ready`] = true;
  }
  await db.ref().update(updates);
  return { ok: true, hostTransferred: room.hostUid === uid };
}

// ── Deal ────────────────────────────────────────────────────────────────────
export async function startPokerHandHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');

  const db = getDatabase();
  const roomRef = db.ref(`room/${roomId}`);
  const room = (await roomRef.get()).val() as RoomData | null;
  if (!room) throw new ApiError('not-found', 'Room not found');
  if (room.gameType !== 'poker') throw new ApiError('failed-precondition', 'Not a poker room');
  if (room.hostUid !== uid) throw new ApiError('permission-denied', 'Only the host can start the hand');
  if (room.status === 'playing') throw new ApiError('failed-precondition', 'A hand is already in progress');

  const effectiveChips = (chips?: number) => chips ?? POKER_CONSTANTS.STARTING_CHIPS;
  const entries = Object.entries(room.players ?? {}).filter(
    ([, p]) => !p.dropped && effectiveChips(p.chips) > 0,
  );
  if (entries.length < POKER_CONSTANTS.MIN_PLAYERS) {
    throw new ApiError('failed-precondition', 'Need at least 2 funded players to start');
  }
  entries.sort((a, b) => (a[1].seatIndex ?? seatFromKey(a[0])) - (b[1].seatIndex ?? seatFromKey(b[0])));
  const seatOrder: SeatInput[] = entries.map(([pid, p]) => ({
    playerId: pid, chips: p.chips && p.chips > 0 ? p.chips : POKER_CONSTANTS.STARTING_CHIPS,
  }));
  const blinds = room.blinds ?? {
    smallBlind: POKER_CONSTANTS.DEFAULT_SMALL_BLIND, bigBlind: POKER_CONSTANTS.DEFAULT_BIG_BLIND,
  };
  const prevDealer = room.status === 'ended' ? room.dealerIndex : undefined;
  const setup = setupHand(seatOrder, blinds, prevDealer);

  const updates: Record<string, unknown> = {};
  const base = `room/${roomId}`;
  for (const [pid, p] of Object.entries(room.players ?? {})) {
    if (!p.dropped && effectiveChips(p.chips) <= 0) updates[`${base}/players/${pid}/dropped`] = true;
  }
  for (const [pid, st] of Object.entries(setup.players)) {
    const pp = `${base}/players/${pid}`;
    updates[`${pp}/seatIndex`] = st.seatIndex;
    updates[`${pp}/chips`] = st.chips;
    updates[`${pp}/currentBet`] = st.currentBet;
    updates[`${pp}/totalBetThisHand`] = st.totalBetThisHand;
    updates[`${pp}/hasFolded`] = st.hasFolded;
    updates[`${pp}/isAllIn`] = st.isAllIn;
    updates[`${pp}/hasActedThisRound`] = st.hasActedThisRound;
    updates[`${pp}/lastAction`] = null;
    updates[`${pp}/holeCards`] = null;
  }
  updates[`${base}/status`] = 'playing';
  updates[`${base}/phase`] = 'pre-flop';
  updates[`${base}/pot`] = setup.pot;
  updates[`${base}/currentBet`] = setup.currentBet;
  updates[`${base}/minRaise`] = setup.minRaise;
  updates[`${base}/lastRaiseAmount`] = setup.minRaise;
  updates[`${base}/dealerIndex`] = setup.dealerIndex;
  updates[`${base}/activePlayer`] = setup.activePlayer;
  updates[`${base}/turnDeadline`] = Date.now() + POKER_CONSTANTS.TURN_TIME_LIMIT_MS;
  updates[`${base}/firstToAct`] = setup.firstToAct;
  updates[`${base}/communityCards`] = [];
  updates[`${base}/sidePots`] = null;
  updates[`${base}/result`] = null;
  updates[`${base}/actionNumber`] = 0;
  updates[`${base}/blinds`] = blinds;

  const priv = `roomPrivate/${roomId}`;
  for (const [pid, cards] of Object.entries(setup.holeCards)) {
    updates[`${priv}/${room.players[pid].userId}/holeCards`] = cards;
  }
  updates[`${priv}/_deck`] = setup.deckRemaining;

  await db.ref().update(updates);
  return { ok: true, dealerIndex: setup.dealerIndex, activePlayer: setup.activePlayer, pot: setup.pot };
}

// ── Betting ───────────────────────────────────────────────────────────────────
const VALID_ACTIONS: PlayerAction[] = ['fold', 'check', 'call', 'bet', 'raise', 'all-in'];

export async function playerActionHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId, action, amount } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');
  if (!VALID_ACTIONS.includes(action)) throw new ApiError('invalid-argument', `Invalid action: ${action}`);

  const db = getDatabase();
  const room = (await db.ref(`room/${roomId}`).get()).val() as RoomData | null;
  if (!room) throw new ApiError('not-found', 'Room not found');
  if (room.gameType !== 'poker') throw new ApiError('failed-precondition', 'Not a poker room');
  if (room.status !== 'playing') throw new ApiError('failed-precondition', 'No hand in progress');

  const meEntry = Object.entries(room.players ?? {}).find(([, p]) => p.userId === uid);
  if (!meEntry) throw new ApiError('permission-denied', 'You are not in this room');
  const playerId = meEntry[0];
  if (room.activePlayer !== playerId) throw new ApiError('failed-precondition', 'Not your turn');

  const me = room.players[playerId];
  let resolvedAction: PlayerAction = action;
  let resolvedAmount: number | undefined = amount;
  if (action === 'all-in') {
    const target = (me.currentBet ?? 0) + (me.chips ?? 0);
    if ((room.currentBet ?? 0) === 0) { resolvedAction = 'bet'; resolvedAmount = target; }
    else if (target > (room.currentBet ?? 0)) { resolvedAction = 'raise'; resolvedAmount = target; }
    else resolvedAction = 'call';
  }
  try {
    return await applyAndResolve(db, roomId, room, playerId, resolvedAction, resolvedAmount);
  } catch (e: any) {
    throw new ApiError('failed-precondition', e?.message ?? 'Action failed');
  }
}

export async function forceTimeoutHandler(uid: string | undefined, data: any) {
  uid = requireUid(uid);
  const { roomId } = data ?? {};
  if (roomId == null) throw new ApiError('invalid-argument', 'roomId required');
  const db = getDatabase();
  const room = (await db.ref(`room/${roomId}`).get()).val() as RoomData | null;
  if (!room) throw new ApiError('not-found', 'Room not found');
  if (room.status !== 'playing' || !room.activePlayer) return { ok: true, timedOut: false };

  const deadline = room.turnDeadline ?? 0;
  if (Date.now() <= deadline) return { ok: true, timedOut: false, remainingMs: deadline - Date.now() };

  const activeId = room.activePlayer;
  const active = room.players[activeId];
  const facingBet = (room.currentBet ?? 0) - (active.currentBet ?? 0) > 0;
  const action = facingBet ? 'fold' : 'check';
  try {
    const result = await applyAndResolve(db, roomId, room, activeId, action, undefined);
    return { ...result, timedOut: true, action };
  } catch (e: any) {
    throw new ApiError('failed-precondition', e?.message ?? 'Timeout resolution failed');
  }
}

// Route name -> handler, used by both the onCall wrappers and the Express server.
export const HANDLERS: Record<string, (uid: string | undefined, data: any) => Promise<any>> = {
  createPokerRoom: createPokerRoomHandler,
  joinPokerRoom: joinPokerRoomHandler,
  setPlayerReady: setPlayerReadyHandler,
  leavePokerRoom: leavePokerRoomHandler,
  startPokerHand: startPokerHandHandler,
  playerAction: playerActionHandler,
  forceTimeout: forceTimeoutHandler,
};
