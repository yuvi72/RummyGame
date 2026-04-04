import { useEffect, useState } from 'react';
import { RoomData } from '../Backend/schema'; 
import { playerId } from '../Screens/Playground';

type Params = {
  room: RoomData | null;
};

export default function useGameModals({ room }: Params) {
  const [waitingRoomVisible, setWaitingRoomVisible] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [endGameVisible, setEndGameVisible] = useState(false);
  const [quitGameVisible, setQuitGameVisible] = useState(false);
  const [winningPlayer, setWinningPlayer] = useState<playerId>();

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
        const winners = room.result?.winners;
        if (winners) {
          setWinningPlayer(winners);
          setEndGameVisible(true);
        }
        break;
      }
      default:
        break;
    }
  }, [room?.status]);

  const closeWaitingModal = () => setWaitingRoomVisible(false);

  const openRules = () => setRulesVisible(true);   // ← NEW
  const closeRules = () => setRulesVisible(false);
  const openRules = () => setRulesVisible(true);

  const openQuitGame = () => setQuitGameVisible(true);
  const closeQuitGame = () => setQuitGameVisible(false);

  const closeEndGame = () => setEndGameVisible(false);
  const openEndGame = () => setEndGameVisible(true);

  const resetAllModals = () => {
    setWaitingRoomVisible(false);
    setRulesVisible(false);
    setEndGameVisible(false);
    setQuitGameVisible(false);
    setWinningPlayer(undefined);
  };

  return {
    waitingRoomVisible,
    rulesVisible,
    endGameVisible,
    quitGameVisible,
    winningPlayer,

    openRules,     // ← newly exported
    closeRules,
    openRules,
    openQuitGame,
    closeQuitGame,
    closeEndGame,
    openEndGame,
    resetAllModals,
    closeWaitingModal,
  };
}