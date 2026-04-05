// ─────────────────────────────────────────────────────────────────────────────
// useGameActions.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Replaced draw/discard tap logic with fold/check/call/bet/raise/all-in
//   • No more card tap detection — poker actions are button-driven
//   • Exposes: onFold, onCheck, onCall, onBet, onRaise, onAllIn
// ─────────────────────────────────────────────────────────────────────────────

import Snackbar from 'react-native-snackbar';
import { RoomData } from '../Backend/schema';
import { playerId } from '../Screens/Playground';
import { performAction } from '../poker/pokerActions';

type Params = {
  room: RoomData | null;
  roomId: number;
  myPlayerId: playerId | null;
};

export default function useGameActions({ room, roomId, myPlayerId }: Params) {
  // ── Guard helpers ───────────────────────────────────────────────────────────

  function canAct(): boolean {
    if (!room || !myPlayerId) return false;
    if (room.status !== 'playing') return false;
    if (room.activePlayer !== myPlayerId) {
      Snackbar.show({
        text: 'Not your turn',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return false;
    }
    const me = room.players[myPlayerId];
    if (me?.hasFolded) return false;
    return true;
  }

  // ── Actions ─────────────────────────────────────────────────────────────────

  async function onFold() {
    if (!canAct() || !room || !myPlayerId) return;
    await performAction(room, roomId, myPlayerId, 'fold');
  }

  async function onCheck() {
    if (!canAct() || !room || !myPlayerId) return;

    const me = room.players[myPlayerId];
    if ((me?.currentBet ?? 0) !== (room.currentBet ?? 0)) {
      Snackbar.show({
        text: 'Cannot check — there is a bet to call',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    await performAction(room, roomId, myPlayerId, 'check');
  }

  async function onCall() {
    if (!canAct() || !room || !myPlayerId) return;

    const me = room.players[myPlayerId];
    const amountToCall = (room.currentBet ?? 0) - (me?.currentBet ?? 0);

    if (amountToCall <= 0) {
      Snackbar.show({
        text: 'Nothing to call — use Check instead',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    await performAction(room, roomId, myPlayerId, 'call');
  }

  async function onBet(amount: number) {
    if (!canAct() || !room || !myPlayerId) return;

    if ((room.currentBet ?? 0) > 0) {
      Snackbar.show({
        text: 'There is already a bet — use Raise instead',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    const me = room.players[myPlayerId];
    if (amount > (me?.chips ?? 0)) {
      Snackbar.show({
        text: 'Not enough chips',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    await performAction(room, roomId, myPlayerId, 'bet', amount);
  }

  async function onRaise(amount: number) {
    if (!canAct() || !room || !myPlayerId) return;

    const minRaiseTotal = (room.currentBet ?? 0) + (room.minRaise ?? 0);

    if (amount < minRaiseTotal) {
      Snackbar.show({
        text: `Minimum raise is ${minRaiseTotal} chips`,
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    const me = room.players[myPlayerId];
    const extraChips = amount - (me?.currentBet ?? 0);
    if (extraChips > (me?.chips ?? 0)) {
      Snackbar.show({
        text: 'Not enough chips',
        duration: 2000,
        textColor: '#FFFFFF',
        backgroundColor: '#F59E0B',
      });
      return;
    }

    await performAction(room, roomId, myPlayerId, 'raise', amount);
  }

  async function onAllIn() {
    if (!canAct() || !room || !myPlayerId) return;
    await performAction(room, roomId, myPlayerId, 'all-in');
  }

  return { onFold, onCheck, onCall, onBet, onRaise, onAllIn };
}
