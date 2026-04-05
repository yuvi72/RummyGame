import { getDatabase, ref, update } from '@react-native-firebase/database';
import { getApp } from '@react-native-firebase/app';
import { RoomData, PokerPhase } from '../Backend/schema';
import { NetworkCard } from '../Backend/useGameStarted';
import { determineWinners } from './handEvaluator';
import { DEFAULT_MIN_RAISE } from '../constants/game';

export type BetAction = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns the next player ID who hasn't folded and isn't all-in.
 * Loops in sorted order (p1, p2, p3…) starting after currentPlayerId.
 */
export function getNextActivePlayer(
  room: RoomData,
  currentPlayerId: string,
): string | null {
  const playerIds = Object.keys(room.players).sort();
  const currentIndex = playerIds.indexOf(currentPlayerId);

  for (let i = 1; i < playerIds.length; i++) {
    const nextIndex = (currentIndex + i) % playerIds.length;
    const nextPlayerId = playerIds[nextIndex];
    const nextPlayer = room.players[nextPlayerId];

    if (!nextPlayer.hasFolded && !nextPlayer.isAllIn) {
      return nextPlayerId;
    }
  }

  return null;
}

/**
 * Returns true when every active (non-folded, non-all-in) player has acted
 * AND everyone's currentBet matches the room's currentBet.
 */
export function isBettingRoundOver(room: RoomData): boolean {
  const activePlayers = Object.values(room.players).filter(
    p => !p.hasFolded && !p.isAllIn,
  );

  return activePlayers.every(
    p => p.hasActedThisRound && p.currentBet === room.currentBet,
  );
}

/**
 * Returns the phase that follows the current one.
 */
export function getNextPhase(current: PokerPhase): PokerPhase {
  const order: PokerPhase[] = ['pre-flop', 'flop', 'turn', 'river', 'showdown'];
  const idx = order.indexOf(current);
  return order[idx + 1] ?? 'showdown';
}

/**
 * Returns the card IDs to deal from the top of the deck for the given phase.
 * flop → 3 cards, turn → 1 card, river → 1 card, else → none.
 */
export function dealCommunityCards(room: RoomData, phase: PokerPhase): number[] {
  if (!room.deck?.order) return [];

  const deck = room.deck.order;

  if (phase === 'flop') return deck.slice(0, 3);
  if (phase === 'turn' || phase === 'river') return deck.slice(0, 1);
  return [];
}

// ─────────────────────────────────────────────────────────────────────────────
// PHASE ADVANCEMENT
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Called when a betting round ends.
 * Deals community cards for the next phase, resets player bets,
 * and advances activePlayer to the first player after the dealer.
 */
export async function advancePhase(
  roomId: number,
  room: RoomData,
): Promise<void> {
  const nextPhase = getNextPhase(room.phase ?? 'pre-flop');

  // If we've reached showdown, resolve the hand immediately
  if (nextPhase === 'showdown') {
    await resolveShowdown(roomId, room);
    return;
  }

  const newCardIds = dealCommunityCards(room, nextPhase);

  // Build the communityCards update in the correct { flop, turn, river } shape
  const communityUpdate: Record<string, any> = { ...(room.communityCards ?? {}) };
  if (nextPhase === 'flop') {
    // newCardIds is [id, id, id] — store as NetworkCard objects
    communityUpdate.flop = newCardIds.map((id, i) => ({
      id,
      owner: 'board',
      state: 'show',
      indexInHand: i,
      priority: (id % 13) + 1,
    }));
  } else if (nextPhase === 'turn') {
    communityUpdate.turn = {
      id: newCardIds[0],
      owner: 'board',
      state: 'show',
      indexInHand: 0,
      priority: (newCardIds[0] % 13) + 1,
    };
  } else if (nextPhase === 'river') {
    communityUpdate.river = {
      id: newCardIds[0],
      owner: 'board',
      state: 'show',
      indexInHand: 0,
      priority: (newCardIds[0] % 13) + 1,
    };
  }

  // Build a single Firebase update object — never mutate local objects
  const updates: Record<string, any> = {};

  // Reset every non-folded player's bet state for the new round
  Object.entries(room.players).forEach(([pid, player]) => {
    if (!player.hasFolded) {
      updates[`players/${pid}/currentBet`] = 0;
      updates[`players/${pid}/hasActedThisRound`] = false;
    }
  });

  // Room-level state for the new phase
  updates.phase = nextPhase;
  updates.currentBet = 0;
  updates.minRaise = DEFAULT_MIN_RAISE;
  updates.communityCards = communityUpdate;

  // Remove the dealt cards from the top of the deck
  updates.deck = { order: (room.deck?.order ?? []).slice(newCardIds.length) };

  // First to act post-flop = first active player after the dealer
  const dealerPlayerId =
    Object.keys(room.players).sort()[room.dealerIndex ?? 0];
  updates.activePlayer = getNextActivePlayer(room, dealerPlayerId);

  updates.actionNumber = (room.actionNumber ?? 0) + 1;

  const db = getDatabase(getApp());
  await update(ref(db, `room/${roomId}`), updates);
}

// ─────────────────────────────────────────────────────────────────────────────
// SHOWDOWN
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Evaluates all remaining (non-folded) hands, determines winner(s),
 * awards the pot, and marks the room as ended.
 */
export async function resolveShowdown(
  roomId: number,
  room: RoomData,
): Promise<void> {
  // Collect each non-folded player's full 7-card hand
  const playerCards: Record<string, NetworkCard[]> = {};

  const flop: NetworkCard[] = Object.values(room.communityCards?.flop ?? {});
  const turn: NetworkCard[] = room.communityCards?.turn
    ? [room.communityCards.turn]
    : [];
  const river: NetworkCard[] = room.communityCards?.river
    ? [room.communityCards.river]
    : [];
  const boardCards = [...flop, ...turn, ...river];

  for (const [pid, player] of Object.entries(room.players)) {
    if (!player.hasFolded) {
      const holeCards = Object.values(player.handCards ?? {}).filter(Boolean);
      playerCards[pid] = [...holeCards, ...boardCards];
    }
  }

  const { winners, handResults } = determineWinners(playerCards);

  const pot = room.pot ?? 0;
  const share = winners.length > 0 ? Math.floor(pot / winners.length) : 0;

  const updates: Record<string, any> = {
    status: 'ended',
    activePlayer: null,
    result: {
      winnersByPot: [
        {
          potAmount: pot,
          winners,
          winnerNames: winners.map(w => room.players[w]?.userName ?? w),
          handDescription: handResults[winners[0]]?.description ?? '',
        },
      ],
      reason: 'showdown',
      endedAt: Date.now(),
    },
  };

  // Credit each winner their share of the pot
  winners.forEach(w => {
    updates[`players/${w}/chips`] = (room.players[w]?.chips ?? 0) + share;
  });

  const db = getDatabase(getApp());
  await update(ref(db, `room/${roomId}`), updates);
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN ACTION HANDLER
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Central entry point for all player actions.
 * Validates the action, writes to Firebase in a single update,
 * then advances the phase or passes the turn.
 */
export async function performAction(
  room: RoomData,
  roomId: number,
  playerId: string,
  action: BetAction,
  amount?: number,
): Promise<void> {
  const db = getDatabase(getApp());
  const roomRef = ref(db, `room/${roomId}`);

  const player = room.players[playerId];
  if (!player) return;
  if (room.status !== 'playing') return;
  if (room.activePlayer !== playerId) return;

  const updates: Record<string, any> = {};

  // ── FOLD ──────────────────────────────────────────────────────────────────
  if (action === 'fold') {
    updates[`players/${playerId}/hasFolded`] = true;
    updates[`players/${playerId}/hasActedThisRound`] = true;

    // Count players still in the hand after this fold
    const remaining = Object.entries(room.players).filter(
      ([pid, p]) => pid !== playerId && !p.hasFolded,
    );

    if (remaining.length === 1) {
      // Only one player left — they win without showdown
      const winnerId = remaining[0][0];
      const pot = room.pot ?? 0;

      updates.status = 'ended';
      updates.activePlayer = null;
      updates.result = {
        winnersByPot: [
          {
            potAmount: pot,
            winners: [winnerId],
            winnerNames: [room.players[winnerId]?.userName ?? winnerId],
            handDescription: 'All others folded',
          },
        ],
        reason: 'all-folded',
        endedAt: Date.now(),
      };
      updates[`players/${winnerId}/chips`] =
        (room.players[winnerId]?.chips ?? 0) + pot;

      await update(roomRef, updates);
      return;
    }

    // More than one player left — pass the turn
    const updatedRoom = {
      ...room,
      players: {
        ...room.players,
        [playerId]: { ...player, hasFolded: true, hasActedThisRound: true },
      },
    };
    updates.activePlayer = getNextActivePlayer(updatedRoom, playerId);
    updates.actionNumber = (room.actionNumber ?? 0) + 1;
    await update(roomRef, updates);
    return;
  }

  // ── CHECK ─────────────────────────────────────────────────────────────────
  if (action === 'check') {
    // Check is only valid when there's no outstanding bet to call
    if (player.currentBet !== (room.currentBet ?? 0)) {
      console.warn('[Poker] Cannot check — there is a bet to call');
      return;
    }

    updates[`players/${playerId}/hasActedThisRound`] = true;
    updates.actionNumber = (room.actionNumber ?? 0) + 1;
    await update(roomRef, updates);

    // Re-read fresh state to check if the round is over
    const updatedRoom: RoomData = {
      ...room,
      players: {
        ...room.players,
        [playerId]: { ...player, hasActedThisRound: true },
      },
    };

    if (isBettingRoundOver(updatedRoom)) {
      await advancePhase(roomId, updatedRoom);
    } else {
      await update(roomRef, {
        activePlayer: getNextActivePlayer(updatedRoom, playerId),
      });
    }
    return;
  }

  // ── CALL ──────────────────────────────────────────────────────────────────
  if (action === 'call') {
    const amountToCall = Math.min(
      (room.currentBet ?? 0) - player.currentBet,
      player.chips, // can't call more than you have
    );

    if (amountToCall <= 0) {
      console.warn('[Poker] Nothing to call');
      return;
    }

    const isAllIn = amountToCall >= player.chips;

    updates[`players/${playerId}/chips`] = player.chips - amountToCall;
    updates[`players/${playerId}/currentBet`] =
      player.currentBet + amountToCall;
    updates[`players/${playerId}/totalBetThisHand`] =
      (player.totalBetThisHand ?? 0) + amountToCall;
    updates[`players/${playerId}/hasActedThisRound`] = true;
    updates[`players/${playerId}/isAllIn`] = isAllIn;
    updates.pot = (room.pot ?? 0) + amountToCall;
    updates.actionNumber = (room.actionNumber ?? 0) + 1;

    await update(roomRef, updates);

    const updatedRoom: RoomData = {
      ...room,
      pot: (room.pot ?? 0) + amountToCall,
      players: {
        ...room.players,
        [playerId]: {
          ...player,
          chips: player.chips - amountToCall,
          currentBet: player.currentBet + amountToCall,
          hasActedThisRound: true,
          isAllIn,
        },
      },
    };

    if (isBettingRoundOver(updatedRoom)) {
      await advancePhase(roomId, updatedRoom);
    } else {
      await update(roomRef, {
        activePlayer: getNextActivePlayer(updatedRoom, playerId),
      });
    }
    return;
  }

  // ── BET ───────────────────────────────────────────────────────────────────
  if (action === 'bet') {
    // Bet is only valid when currentBet is 0 (no one has bet yet this round)
    if ((room.currentBet ?? 0) > 0) {
      console.warn('[Poker] Cannot bet — use raise instead');
      return;
    }
    if (!amount || amount < (room.minRaise ?? DEFAULT_MIN_RAISE)) {
      console.warn('[Poker] Bet amount below minimum');
      return;
    }
    if (amount > player.chips) {
      console.warn('[Poker] Not enough chips');
      return;
    }

    const isAllIn = amount >= player.chips;

    updates[`players/${playerId}/chips`] = player.chips - amount;
    updates[`players/${playerId}/currentBet`] = amount;
    updates[`players/${playerId}/totalBetThisHand`] =
      (player.totalBetThisHand ?? 0) + amount;
    updates[`players/${playerId}/hasActedThisRound`] = true;
    updates[`players/${playerId}/isAllIn`] = isAllIn;
    updates.pot = (room.pot ?? 0) + amount;
    updates.currentBet = amount;
    updates.minRaise = amount; // next raise must be at least this much
    updates.actionNumber = (room.actionNumber ?? 0) + 1;

    // Everyone else needs to act again
    Object.entries(room.players).forEach(([pid, p]) => {
      if (pid !== playerId && !p.hasFolded && !p.isAllIn) {
        updates[`players/${pid}/hasActedThisRound`] = false;
      }
    });

    const updatedRoom: RoomData = {
      ...room,
      currentBet: amount,
      pot: (room.pot ?? 0) + amount,
      players: {
        ...room.players,
        [playerId]: { ...player, chips: player.chips - amount, currentBet: amount, hasActedThisRound: true, isAllIn },
      },
    };

    updates.activePlayer = getNextActivePlayer(updatedRoom, playerId);
    await update(roomRef, updates);
    return;
  }

  // ── RAISE ─────────────────────────────────────────────────────────────────
  if (action === 'raise') {
    if ((room.currentBet ?? 0) === 0) {
      console.warn('[Poker] No bet to raise — use bet instead');
      return;
    }

    const minRaiseTotal = (room.currentBet ?? 0) + (room.minRaise ?? DEFAULT_MIN_RAISE);

    if (!amount || amount < minRaiseTotal) {
      console.warn('[Poker] Raise amount below minimum raise');
      return;
    }

    const extraChips = amount - player.currentBet; // additional chips going in
    if (extraChips > player.chips) {
      console.warn('[Poker] Not enough chips to raise');
      return;
    }

    const raiseBy = amount - (room.currentBet ?? 0); // size of the raise itself
    const isAllIn = extraChips >= player.chips;

    updates[`players/${playerId}/chips`] = player.chips - extraChips;
    updates[`players/${playerId}/currentBet`] = amount;
    updates[`players/${playerId}/totalBetThisHand`] =
      (player.totalBetThisHand ?? 0) + extraChips;
    updates[`players/${playerId}/hasActedThisRound`] = true;
    updates[`players/${playerId}/isAllIn`] = isAllIn;
    updates.pot = (room.pot ?? 0) + extraChips;
    updates.currentBet = amount;
    updates.minRaise = raiseBy; // minimum re-raise = size of this raise
    updates.actionNumber = (room.actionNumber ?? 0) + 1;

    // Everyone else must act again after a raise
    Object.entries(room.players).forEach(([pid, p]) => {
      if (pid !== playerId && !p.hasFolded && !p.isAllIn) {
        updates[`players/${pid}/hasActedThisRound`] = false;
      }
    });

    const updatedRoom: RoomData = {
      ...room,
      currentBet: amount,
      pot: (room.pot ?? 0) + extraChips,
      players: {
        ...room.players,
        [playerId]: { ...player, chips: player.chips - extraChips, currentBet: amount, hasActedThisRound: true, isAllIn },
      },
    };

    updates.activePlayer = getNextActivePlayer(updatedRoom, playerId);
    await update(roomRef, updates);
    return;
  }

  // ── ALL-IN ────────────────────────────────────────────────────────────────
  if (action === 'all-in') {
    const allInAmount = player.chips;
    if (allInAmount <= 0) return;

    const newCurrentBet = Math.max(room.currentBet ?? 0, player.currentBet + allInAmount);

    updates[`players/${playerId}/chips`] = 0;
    updates[`players/${playerId}/currentBet`] = player.currentBet + allInAmount;
    updates[`players/${playerId}/totalBetThisHand`] =
      (player.totalBetThisHand ?? 0) + allInAmount;
    updates[`players/${playerId}/hasActedThisRound`] = true;
    updates[`players/${playerId}/isAllIn`] = true;
    updates.pot = (room.pot ?? 0) + allInAmount;
    updates.actionNumber = (room.actionNumber ?? 0) + 1;

    // Only update room.currentBet if this all-in is a raise
    if (newCurrentBet > (room.currentBet ?? 0)) {
      updates.currentBet = newCurrentBet;
      // Force others to act again only if this is effectively a raise
      Object.entries(room.players).forEach(([pid, p]) => {
        if (pid !== playerId && !p.hasFolded && !p.isAllIn) {
          updates[`players/${pid}/hasActedThisRound`] = false;
        }
      });
    }

    const updatedRoom: RoomData = {
      ...room,
      currentBet: newCurrentBet,
      pot: (room.pot ?? 0) + allInAmount,
      players: {
        ...room.players,
        [playerId]: {
          ...player,
          chips: 0,
          currentBet: player.currentBet + allInAmount,
          hasActedThisRound: true,
          isAllIn: true,
        },
      },
    };

    if (isBettingRoundOver(updatedRoom)) {
      await update(roomRef, updates);
      await advancePhase(roomId, updatedRoom);
    } else {
      updates.activePlayer = getNextActivePlayer(updatedRoom, playerId);
      await update(roomRef, updates);
    }
    return;
  }
}