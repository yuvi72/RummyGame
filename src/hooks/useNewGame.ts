// import { getDatabase, ref, update } from '@react-native-firebase/database';
// import { getRoomSnap } from '../services/db.service'; 
// // import { useNavigation } from '@react-navigation/native'; // Typically not needed if just resetting the board, but keep if you redirect.

// type NewGameProps = {
//   roomId: number;
//   resetAllCards: () => void;
//   // Add other setters you used in your snippet if they are local states
//   setGameStarted?: (started: boolean) => void;
//   setGameEnded?: (ended: boolean) => void;
//   setRevealAllCards?: (reveal: boolean) => void;
// };

// export default function useNewGame({
//   roomId,
//   resetAllCards,
//   setGameStarted,
//   setGameEnded,
//   setRevealAllCards,
// }: NewGameProps) {
  
//   const db = getDatabase();
//   // const navigation = useNavigation(); 

//   const startNewGame = async () => {
//     try {
//       // 1. Get current room data to access the player list
//       const roomSnap = await getRoomSnap(roomId);
      
//       if (!roomSnap) {
//         console.error("Room not found");
//         return;
//       }
      
//       const room = roomSnap; // Assuming getRoomSnap returns the data directly
//       if (!room?.players) return;

//       // 2. Reset Local UI State (Visuals only)
//       resetAllCards();
//       if (setGameStarted) setGameStarted(true); // Usually 'true' for a new game?
//       if (setGameEnded) setGameEnded(false);
//       if (setRevealAllCards) setRevealAllCards(false);

//       // Reset other local refs if needed (e.g., hasDealtRef.current = false)

//       // 3. Prepare Player Reset Object
//       // We keep the player ID and info, but wipe their hand
//       const resetPlayers = Object.entries(room.players).reduce(
//         (acc, [playerId, player]: [string, any]) => {
//           acc[playerId] = {
//             ...player,
//             handCards: null, // Wipe cards
//             score: 0,        // Optional: Reset round score if applicable
//             // isReady: false // Optional: If you need them to click "Ready" again
//           };
//           return acc;
//         },
//         {} as Record<string, any>,
//       );

//       // 4. Update Firebase (The Source of Truth)
//       // We use 'update' so we don't destroy the room node
//       await update(ref(db, `room/${roomId}`), {
//         status: 'playing',       // Or 'waiting' if you need a lobby phase first
//         players: resetPlayers,
//         activePlayer: null,      // Reset turn logic
//         turnNumber: 0,
//         PreviousCard: null,
//         abandonedCards: null,
//         turnLocks: null,
//         deck: null,              // Triggers deck regeneration if you have a listener for this
//         cardSent: null,
//         result: null,
//       });

//       console.log("New game started successfully");

//     } catch (error) {
//       console.error("Error starting new game:", error);
//     }
//   };

//   return {
//     startNewGame,
//   };
// }