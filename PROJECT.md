# RummyGame — Project Overview

A real-time multiplayer card game built with **React Native** and **Firebase Realtime Database**. Players create or join numbered rooms, get dealt cards, and play turn-based over a live-synced game state.

> **Note on naming:** The repo is called *RummyGame* and the UI/branding says "RUMMY", but the shared data model (`shared/types/schema.ts`) and constants are written for **Texas Hold'em poker** (hole cards, community cards, blinds, pots, betting phases). The repo is mid-refactor between a Rummy-style turn engine (the live client logic) and a Poker domain model (the shared types). See [Current State](#current-state--caveats).

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Mobile client | React Native `0.82.1`, React `19.1.1`, TypeScript `5.8` |
| Navigation | `@react-navigation/native` + native-stack |
| Rendering / graphics | `@shopify/react-native-skia` (canvas-based card table) |
| Animation / gestures | `react-native-reanimated` v4, `react-native-gesture-handler`, `react-native-worklets` |
| Backend / realtime | Firebase: Realtime Database, Auth, Firestore (`@react-native-firebase/*` v23) |
| Cloud functions | `firebase-functions` v6 + `firebase-admin` v12 (Node 20) |
| Notifications | `react-native-snackbar` |
| Testing | Jest + `react-test-renderer` |
| Platforms | Android (primary, CI builds APKs) + iOS |

---

## Repository Layout

The project is split into three top-level areas plus shared code:

```
RummyGame/
├── client/        # React Native mobile app
├── Backend/       # Firebase Cloud Functions
├── shared/        # Code shared between client & backend (types, engine, utils, constants)
├── Build.yaml     # CI: Build & sign release APK
└── .github/workflows/main.yml  # CI: Build debug APK
```

> The git history shows files being moved out of the repo root into `client/`, `Backend/`, and `shared/` — this is the "code seggregation" branch reorganizing a flat layout into separated concerns.

### `shared/` — cross-cutting code

- `types/schema.ts` — Core data model (poker-oriented): `RoomData`, `Player`, `NetworkCard`, `PokerPhase`, `PlayerAction`, `SidePot`, `HandResult`, `PotWinner`.
- `constants/cardTypes.ts` — `Card`, `Suit`, `Rank`, `CardState`, and `CARD_DECK_META` (generates a full 52-card deck with IDs 0–51).
- `constants/game.ts` — `POKER_CONSTANTS` (min/max players 2–9, starting chips 1000, blinds, turn timer), deck/animation config.
- `utils/handEvaluator.ts` — 5-card poker hand evaluation (combination generation; evaluation is a **stub/placeholder**).
- `utils/getPlayerHands.ts`, `utils/getNextHandIndex.ts` — hand helpers used by the turn engine.

### `client/` — React Native app (`client/src/`)

- `App.tsx` — Root. Wraps app in `GestureHandlerRootView` + `UserProvider`; routes to `AuthStack` (Login/SignUp) or `GameStack` (Home/Playground) based on auth state.
- **`Screens/`**
  - `Home.tsx` — Landing screen with animated card-themed UI; create/join room flows.
  - `Playground.tsx` — Main game table, rendered with Skia canvas; wires together layout, animations, room sync, actions, and modals.
- **`Authentication/`** — `Login.tsx`, `Signup.tsx` (Firebase Auth).
- **`Components/`** — `PlaygroundScene.tsx`, `Card.tsx`, `Bot.tsx`, `BettingPanel.tsx`.
- **`Modals/`** — `CreateGameRoomModal`, `JoinGameRoomModal`, `WaitingModal`, `ReadyModal`, `RulesModal`, `ShowdownModal`, `EndModal`.
- **`hooks/`** — Game logic split into composable hooks:
  - `useDeck`, `useCardCreation`, `useCardLayout`, `useCardAnimation` — card data & rendering.
  - `useGameRoomSync` — subscribes to Firebase room state.
  - `useGameActions`, `useGameStarted`, `useNewGame`, `useGameModals` — gameplay orchestration.
  - `getRoomAvailibility`, `usecard`.
- **`api/`** — `Room.ts` (create/join room), `useGameStarted.ts`.
- **`services/`** — `db.service.ts` (Firebase read/write helpers), `gameEngine.ts` (turn logic: ready toggle, start game, draw/discard cards), `RemoveCard`, `ReleasePrevCard`, `ReleaseDeckCard`.
- **`context/`** — `UserContext.tsx` (auth/user state).
- **`database/`** — `UserServices.ts`.
- **`constants/`** — `ui.ts`, `animation.ts`.
- **`navigators/types.ts`** — `RootStackParamList` (App, Login, SignUp, Home, Playground).
- Native projects: `client/android/`, `client/ios/`. Tests in `client/__tests__/`.

### `Backend/functions/` — Firebase Cloud Functions

- `index.ts` — Functions entry point.
- `Firebase.tsx` — Firebase app initialization + config (project `rummygame-d8a27`, asia-southeast1 RTDB).
- **`src/room/`** — `createRoom.ts`, `joinroom.ts`.
- **`src/game/`** — `startGame.ts` (`startGameIfAllReady` transaction), `toggleReady.ts`.
- **`src/cards/`** — `updateCard.ts`.

---

## Data Model (`shared/types/schema.ts`)

A **room** is the unit of a game, stored at `room/{roomId}` in the Realtime Database:

- `RoomData`: `status` (`waiting` | `playing` | `ended`), `roomId`, `playerCount`, `hostUid`, `players`, `deck.order`, `communityCards`, `phase`, `pot`, `sidePots`, `currentBet`, `blinds`, `dealerIndex`, `activePlayer`, `result`, etc.
- `Player`: `userId`, `userName`, `connected`, `dropped`, `ready`, `holeCards`, `chips`, `currentBet`, `hasFolded`, `isAllIn`, `lastAction`, `seatIndex`.

Cards are referenced by integer ID `0–51`; `CARD_DECK_META` maps each ID to `{ suit, rank }`. Card art lives in `client/assets/cards/`.

---

## Game Flow

1. **Auth** — user logs in / signs up via Firebase Auth (`UserContext` tracks state).
2. **Home** — user creates a room (picks room ID + player count) or joins by room ID.
3. **Room fills** — players join up to `playerCount`; each marks **ready** (`toggleReady`).
4. **Start** — host triggers `startGameIfAllReady`, a Firebase transaction that flips `status` to `playing` once all non-host players are ready.
5. **Play (Playground)** — turn-based: the active player draws from the deck and discards; state syncs live via `useGameRoomSync`. The live engine (`gameEngine.ts`) implements a Rummy-style draw/discard with `handCards`, priority grouping, turn locks, and an "empty-hand" win condition.
6. **End** — game ends (`status: 'ended'`) with a `result`; shown via `EndModal` / `ShowdownModal`.

---

## Build & Run

From `client/` (React Native app root):

```sh
npm install          # install dependencies
npm start            # start Metro bundler
npm run android      # build & run on Android
npm run ios          # build & run on iOS (run `bundle install` + pod install first)
npm test             # Jest tests
npm run lint         # ESLint
```

Requirements: Node ≥ 20, React Native environment set up (Android Studio / Xcode).

### CI / CD (GitHub Actions)

- **`Build.yaml`** — On push to `main`/`master`: installs deps, generates a temporary keystore, runs `./gradlew assembleRelease`, uploads a signed release APK artifact (`app-release`).
- **`.github/workflows/main.yml`** — Builds a debug APK (`assembleDebug`) and uploads it as `rummy-apk`.

---

## Firebase

- Project: **`rummygame-d8a27`** (config in `Backend/functions/Firebase.tsx`; client uses `google-services.json`).
- Realtime Database (asia-southeast1) holds live room/game state under `room/{roomId}`.
- Auth for users; Firestore available.
- Cloud Functions (Node 20) handle authoritative room/game operations.

---

## Current State & Caveats

- **Domain mismatch / in-progress refactor:** Shared types model **poker** (Texas Hold'em), while the live client engine (`services/gameEngine.ts`) implements **Rummy-style** draw/discard turns. The two are not fully reconciled.
- **Stubs:** `shared/utils/handEvaluator.ts` (`evaluate5CardHand`) is a placeholder — poker hand ranking is not implemented.
- **Duplicated logic:** Some functions (e.g. `startGameIfAllReady`, `createRoom`) exist in both `client/` and `Backend/`/`shared/` — consolidation is pending.
- **Bot support** is partially wired (`JoinRoomBot`, `Bot.tsx`) but gated off (`isBot = false` in `Home.tsx`).
- Branch `code-seggregation` is actively restructuring the repo into `client` / `Backend` / `shared`; git status shows many old root-level paths as deleted (moved, not lost).
- **Security note:** Firebase API keys and a debug keystore are committed in the repo. Firebase web API keys are not secret by design, but RTDB security rules should be the real access control.

---

*Generated as a project scan summary. Update as the refactor lands and the poker vs. rummy direction is finalized.*
