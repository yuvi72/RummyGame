// ─────────────────────────────────────────────────────────────────────────────
// PokerTable.tsx — Texas Hold'em table screen.
//
// Subscribes to the public room state and the player's OWN private hole cards
// (roomPrivate/{roomId}/{uid}), and renders the lobby / table / showdown.
// All game actions go through the server-authoritative Cloud Functions.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getDatabase, ref, onValue } from '@react-native-firebase/database';
import Snackbar from 'react-native-snackbar';

import { RootStackParamList } from '../navigators/types';
import { RoomData, PlayerAction } from '../../../shared/types/schema';
import { CARD_DECK_META } from '../../../shared/constants/cardTypes';
import { useUser } from '../context/UserContext';
import BettingPanel from '../Components/BettingPanel';
import WaitingModal from '../Modals/WaitingModal';
import ShowdownModal from '../Modals/ShowdownModal';
import RulesModal from '../Modals/RulesModal';
import {
  setPlayerReady,
  startPokerHand,
  playerAction as sendAction,
  forceTimeout,
  leavePokerRoom,
} from '../services/pokerApi';

const POKER_RULES = [
  { num: '1', text: 'Each player is dealt 2 private hole cards. Five community cards are revealed across the flop, turn and river.' },
  { num: '2', text: 'Make your best 5-card hand from your 2 hole cards and the 5 shared cards.' },
  { num: '3', text: 'Each round you can Fold, Check, Call, Bet, Raise, or go All-in.' },
  { num: '4', text: 'The small and big blinds are forced bets that start the pot before the deal.' },
  { num: '5', text: 'A betting round ends once every active player has matched the highest bet.' },
  { num: '6', text: 'If everyone folds to one player, they win the pot uncontested.' },
  { num: '7', text: 'At showdown the best hand wins; equal hands split the pot. The dealer button (🔘) rotates each hand.' },
];

type Nav = NativeStackNavigationProp<RootStackParamList, 'PokerTable'>;
type Rt = RouteProp<RootStackParamList, 'PokerTable'>;

const RANK_LABEL: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const SUIT_SYM: Record<string, string> = { club: '♣', diamond: '♦', heart: '♥', spade: '♠' };

function PlayingCard({ id, hidden, small }: { id?: number; hidden?: boolean; small?: boolean }) {
  const size = small ? cardStyles.small : cardStyles.big;
  if (id == null) return <View style={[cardStyles.base, size, cardStyles.empty]} />;
  if (hidden) return <View style={[cardStyles.base, size, cardStyles.back]}><Text style={cardStyles.backText}>♠</Text></View>;
  const meta = CARD_DECK_META[id];
  const red = meta.suit === 'heart' || meta.suit === 'diamond';
  return (
    <View style={[cardStyles.base, size]}>
      <Text style={[cardStyles.rank, red && cardStyles.red]}>{RANK_LABEL[meta.rank] ?? meta.rank}</Text>
      <Text style={[cardStyles.suit, red && cardStyles.red]}>{SUIT_SYM[meta.suit]}</Text>
    </View>
  );
}

export default function PokerTable() {
  const { roomid } = useRoute<Rt>().params;
  const navigation = useNavigation<Nav>();
  const { user } = useUser();

  const [room, setRoom] = useState<RoomData | null>(null);
  const [myHole, setMyHole] = useState<number[]>([]);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const unsub = onValue(ref(getDatabase(), `room/${roomid}`), snap => setRoom(snap.val()));
    return () => unsub();
  }, [roomid]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onValue(
      ref(getDatabase(), `roomPrivate/${roomid}/${user.uid}/holeCards`),
      snap => setMyHole(snap.val() || []),
    );
    return () => unsub();
  }, [roomid, user?.uid]);

  const myPlayerId = useMemo(() => {
    if (!room?.players || !user?.uid) return null;
    return Object.entries(room.players).find(([, p]) => p.userId === user.uid)?.[0] ?? null;
  }, [room, user?.uid]);

  const isHost = room?.hostUid === user?.uid;

  // Turn timeout: if it's NOT my turn and the active player's deadline passes,
  // nudge the server to auto-fold/check them so the hand can't stall.
  useEffect(() => {
    if (!room || room.status !== 'playing' || !room.turnDeadline) return;
    if (!myPlayerId || room.activePlayer === myPlayerId) return; // the staller doesn't police itself
    const delay = room.turnDeadline - Date.now() + 1200; // small grace buffer
    const t = setTimeout(() => {
      forceTimeout(roomid).catch(() => {});
    }, Math.max(delay, 500));
    return () => clearTimeout(t);
  }, [room?.turnDeadline, room?.activePlayer, room?.status, myPlayerId, roomid]);

  // 1s ticker so the turn countdown updates while a hand is in progress.
  useEffect(() => {
    if (room?.status !== 'playing') return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [room?.status]);

  const act = async (action: PlayerAction, amount?: number) => {
    try {
      await sendAction(roomid, action, amount);
    } catch (e: any) {
      Snackbar.show({ text: e?.message ?? 'Action failed', duration: 2500 });
    }
  };

  const onStartHand = async () => {
    try {
      await startPokerHand(roomid);
    } catch (e: any) {
      Snackbar.show({ text: e?.message ?? 'Could not start hand', duration: 2500 });
    }
  };

  const leave = () => {
    leavePokerRoom(roomid).catch(() => {});
    navigation.navigate('Home');
  };

  if (!room) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.dim}>Loading room {roomid}…</Text>
      </View>
    );
  }

  const players = Object.entries(room.players ?? {})
    .filter(([, p]) => !p.dropped)
    .sort((a, b) => (a[1].seatIndex ?? 0) - (b[1].seatIndex ?? 0));
  const community = room.communityCards ?? [];
  const me = myPlayerId ? room.players[myPlayerId] : null;
  const secondsLeft =
    room.status === 'playing' && room.turnDeadline
      ? Math.max(0, Math.ceil((room.turnDeadline - now) / 1000))
      : null;

  return (
    <View style={styles.screen}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <Pressable onPress={leave} hitSlop={12}><Text style={styles.leave}>‹ Leave</Text></Pressable>
        <Text style={styles.roomTag}>Room {room.roomId}</Text>
        <View style={styles.headerRight}>
          <Text style={styles.phase}>{(room.phase ?? 'pre-flop').toUpperCase()}</Text>
          <Pressable onPress={() => setRulesVisible(true)} hitSlop={12}>
            <Text style={styles.rulesBtn}>ⓘ</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {/* ── Pot ── */}
        <View style={styles.potWrap}>
          <Text style={styles.potLabel}>POT</Text>
          <Text style={styles.potAmount}>{(room.pot ?? 0).toLocaleString()}</Text>
        </View>

        {/* ── Community board ── */}
        <View style={styles.board}>
          {[0, 1, 2, 3, 4].map(i => (
            <PlayingCard key={i} id={community[i]} />
          ))}
        </View>

        {/* ── Opponents ── */}
        <View style={styles.seats}>
          {players.map(([pid, p]) => {
            const isActive = room.activePlayer === pid && room.status === 'playing';
            const isDealer = p.seatIndex === room.dealerIndex;
            const isMe = pid === myPlayerId;
            return (
              <View key={pid} style={[styles.seat, isActive && styles.seatActive, p.hasFolded && styles.seatFolded]}>
                <View style={styles.seatTop}>
                  <Text style={styles.seatName}>
                    {p.userName}{isMe ? ' (you)' : ''} {isDealer ? '🔘' : ''}
                  </Text>
                  {p.hasFolded && <Text style={styles.badgeFold}>FOLD</Text>}
                  {p.isAllIn && <Text style={styles.badgeAllIn}>ALL-IN</Text>}
                  {isActive && secondsLeft != null && (
                    <Text style={[styles.timer, secondsLeft <= 5 && styles.timerLow]}>
                      ⏱ {secondsLeft}s
                    </Text>
                  )}
                  {room.status === 'waiting' && (p.ready ? <Text style={styles.badgeReady}>READY</Text> : <Text style={styles.badgeWait}>…</Text>)}
                </View>
                <View style={styles.seatBottom}>
                  <Text style={styles.chips}>💰 {(p.chips ?? 0).toLocaleString()}</Text>
                  {(p.currentBet ?? 0) > 0 && <Text style={styles.bet}>bet {p.currentBet}</Text>}
                  {/* show opponents' cards only if revealed at showdown */}
                  {!isMe && (p.holeCards?.length ?? 0) > 0 && (
                    <View style={styles.miniCards}>
                      {p.holeCards!.map((c, i) => <PlayingCard key={i} id={c} small />)}
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* ── My hole cards ── */}
        {room.status === 'playing' && (
          <View style={styles.myArea}>
            <Text style={styles.myLabel}>YOUR HAND</Text>
            <View style={styles.myCards}>
              {myHole.length > 0
                ? myHole.map((c, i) => <PlayingCard key={i} id={c} />)
                : [0, 1].map(i => <PlayingCard key={i} hidden />)}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Action panel (in-hand) ── */}
      {room.status === 'playing' && me && !me.hasFolded && !me.isAllIn && myPlayerId && (
        <BettingPanel
          room={room}
          myPlayerId={myPlayerId}
          onFold={() => act('fold')}
          onCheck={() => act('check')}
          onCall={() => act('call')}
          onBet={amt => act('bet', amt)}
          onRaise={amt => act('raise', amt)}
          onAllIn={() => act('all-in')}
        />
      )}

      {/* ── Lobby ── */}
      <WaitingModal
        visible={room.status === 'waiting'}
        room={room}
        myPlayerId={myPlayerId}
        isHost={isHost}
        onLeave={leave}
        onToggleReady={v => setPlayerReady(roomid, v).catch(() => {})}
        onStartGame={onStartHand}
      />

      {/* ── Showdown ── */}
      <ShowdownModal
        visible={room.status === 'ended'}
        room={room}
        onNewGame={onStartHand}
        onMainMenu={leave}
      />

      {/* ── Rules ── */}
      <RulesModal
        visible={rulesVisible}
        onClose={() => setRulesVisible(false)}
        rules={POKER_RULES}
        subtitle="How to play Texas Hold'em"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0b1f17' },
  center: { justifyContent: 'center', alignItems: 'center' },
  dim: { color: '#71717a', fontSize: 16 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: 48, paddingHorizontal: 16, paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: '#14352a',
  },
  leave: { color: '#4ade80', fontSize: 15, fontWeight: '700' },
  roomTag: { color: '#a1a1aa', fontSize: 13, fontWeight: '600' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  phase: { color: '#4ade80', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  rulesBtn: { color: '#a1a1aa', fontSize: 18, fontWeight: '700' },
  body: { padding: 16, paddingBottom: 24 },
  potWrap: { alignItems: 'center', marginBottom: 14 },
  potLabel: { color: '#86efac', fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  potAmount: { color: '#f0fdf4', fontSize: 30, fontWeight: '900' },
  board: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 20 },
  seats: { gap: 8, marginBottom: 18 },
  seat: {
    backgroundColor: '#0f2a20', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#1c4334',
  },
  seatActive: { borderColor: '#4ade80', backgroundColor: '#103024' },
  seatFolded: { opacity: 0.5 },
  seatTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  seatName: { color: '#f4f4f5', fontSize: 15, fontWeight: '700', flexShrink: 1 },
  seatBottom: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  chips: { color: '#fde68a', fontSize: 14, fontWeight: '600' },
  bet: { color: '#93c5fd', fontSize: 13 },
  miniCards: { flexDirection: 'row', gap: 3, marginLeft: 'auto' },
  timer: { color: '#86efac', fontSize: 11, fontWeight: '800', marginLeft: 'auto' },
  timerLow: { color: '#f87171' },
  badgeFold: { color: '#fca5a5', fontSize: 10, fontWeight: '800' },
  badgeAllIn: { color: '#fb923c', fontSize: 10, fontWeight: '800' },
  badgeReady: { color: '#4ade80', fontSize: 10, fontWeight: '800' },
  badgeWait: { color: '#71717a', fontSize: 12, fontWeight: '800' },
  myArea: { alignItems: 'center', marginTop: 8 },
  myLabel: { color: '#86efac', fontSize: 11, letterSpacing: 2, fontWeight: '700', marginBottom: 8 },
  myCards: { flexDirection: 'row', gap: 8 },
});

const cardStyles = StyleSheet.create({
  base: {
    backgroundColor: '#fafafa', borderRadius: 8, alignItems: 'center',
    justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4,
    shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  big: { width: 46, height: 64 },
  small: { width: 26, height: 36 },
  empty: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: '#1c4334' },
  back: { backgroundColor: '#1e3a8a' },
  backText: { color: '#3b82f6', fontSize: 18 },
  rank: { fontSize: 18, fontWeight: '900', color: '#18181b', lineHeight: 20 },
  suit: { fontSize: 14, color: '#18181b', lineHeight: 16 },
  red: { color: '#dc2626' },
});
