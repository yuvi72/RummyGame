// ─────────────────────────────────────────────────────────────────────────────
// useGameModals.ts  —  Texas Hold'em Poker
//
// CHANGES FROM RUMMY:
//   • Fixed duplicate `openRules` declaration (was a bug in the original)
//   • result.winners is now an array (winnersByPot[0].winners) — updated accordingly
//   • Added showdownVisible state for ShowdownModal
//   • Removed winningPlayer string — ShowdownModal reads from room.result directly
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react';
import { RoomData } from '../Backend/schema';

type Params = {
  room: RoomData | null;
};

export default function useGameModals({ room }: Params) {
  const [waitingRoomVisible, setWaitingRoomVisible] = useState(false);
  const [rulesVisible, setRulesVisible]             = useState(false);
  const [showdownVisible, setShowdownVisible]       = useState(false);
  const [quitGameVisible, setQuitGameVisible]       = useState(false);

  useEffect(() => {
    if (!room) return;

    switch (room.status) {
      case 'waiting': {
        setWaitingRoomVisible(true);
        break;
      }
      case 'playing': {
        setWaitingRoomVisible(false);
        setRulesVisible(true);
        break;
      }
      case 'ended': {
        // Show the showdown modal when the hand ends
        if (room.result) {
          setShowdownVisible(true);
        }
        break;
      }
      default:
        break;
    }
  }, [room?.status]);

  const closeWaitingModal = () => setWaitingRoomVisible(false);

  const openRules  = () => setRulesVisible(true);
  const closeRules = () => setRulesVisible(false);

  const openQuitGame  = () => setQuitGameVisible(true);
  const closeQuitGame = () => setQuitGameVisible(false);

  const openShowdown  = () => setShowdownVisible(true);
  const closeShowdown = () => setShowdownVisible(false);

  const resetAllModals = () => {
    setWaitingRoomVisible(false);
    setRulesVisible(false);
    setShowdownVisible(false);
    setQuitGameVisible(false);
  };

  return {
    waitingRoomVisible,
    rulesVisible,
    showdownVisible,
    quitGameVisible,

    openRules,
    closeRules,
    openQuitGame,
    closeQuitGame,
    openShowdown,
    closeShowdown,
    resetAllModals,
    closeWaitingModal,
  };
}