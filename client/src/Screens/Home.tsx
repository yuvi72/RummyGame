import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Animated,
  useWindowDimensions,
} from 'react-native';
import React, { useState, useEffect, useRef } from 'react';
import CreateGameRoomModal from '../Modals/CreateGameRoomModal';
import JoinGameRoomModal from '../Modals/JoinGameRoomModal';
import { useUser } from '../context/UserContext';
import { createRoom, JoinRoom, JoinRoomBot } from '../api/Room';
import {
  createPokerRoom as createPokerRoomApi,
  joinPokerRoom as joinPokerRoomApi,
  wakeBackend,
} from '../services/pokerApi';
import { getDatabase, ref, get } from '@react-native-firebase/database';
import Snackbar from 'react-native-snackbar';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigators/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

// ─── Decorative card suit badge ──────────────────────────────────────────────
function SuitBadge({
  suit,
  style,
  red = false,
}: {
  suit: string;
  style?: object;
  red?: boolean;
}) {
  return (
    <View style={[decorStyles.badge, style]}>
      <Text style={[decorStyles.badgeText, red && decorStyles.badgeRed]}>
        {suit}
      </Text>
    </View>
  );
}

// ─── Primary button ───────────────────────────────────────────────────────────
function HomeButton({
  title,
  subtitle,
  onPress,
  variant = 'primary',
}: {
  title: string;
  subtitle: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const onPressIn = () =>
    Animated.spring(scale, { toValue: 0.96, useNativeDriver: true }).start();
  const onPressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true }).start();

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        android_ripple={{ color: 'rgba(34,197,94,0.12)' }}
        style={[btnStyles.base, variant === 'primary' ? btnStyles.primary : btnStyles.secondary]}
      >
        <Text style={btnStyles.title}>{title}</Text>
        <Text style={btnStyles.subtitle}>{subtitle}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Home() {
  const [CreateRoomModal, setCreateRoomModal] = useState(false);
  const [JoinRoomModal, setJoinRoomModal] = useState(false);
  const [playersCount, setPlayersCount] = useState(0);
  const [roomId, setRoomId] = useState(0);
  const insets = useSafeAreaInsets();

  const navigation = useNavigation<NavigationProp>();
  const { user } = useUser();
  const { width } = useWindowDimensions();

  // Entrance animations
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleY = useRef(new Animated.Value(-20)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const btnOpacity = useRef(new Animated.Value(0)).current;

  // Nudge the (possibly sleeping) backend awake as soon as Home opens, so it's
  // warm by the time the user creates/joins a room.
  useEffect(() => {
    wakeBackend();
  }, []);

  useEffect(() => {
    Animated.stagger(120, [
      Animated.parallel([
        Animated.timing(titleOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(titleY, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
      Animated.timing(cardOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(btnOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();
  }, []);



  const displayName = user?.username || user?.email || 'Player';

  async function createRoomFunction(
    roomId: number,
    totalPlayers: number,
    gameType: 'rummy' | 'poker' = 'rummy',
  ) {
    setPlayersCount(totalPlayers);
    setRoomId(roomId);
    if (!user?.uid || !roomId) return;

    if (gameType === 'poker') {
      try {
        await createPokerRoomApi(roomId, totalPlayers, displayName);
        setCreateRoomModal(false);
        navigation.navigate('PokerTable', { roomid: roomId });
      } catch (e: any) {
        Snackbar.show({ text: e?.message ?? 'Failed to create room', duration: 2500 });
      }
      return;
    }

    const created = await createRoom(user.uid, roomId, totalPlayers);
    if (created) {
      setCreateRoomModal(false);
      joinRoomFunction(roomId);
    }
  }

  const isBot = false;

  async function joinRoomFunction(roomId: number) {
    setRoomId(roomId);

    // Route poker rooms to the poker table via the server-side join.
    try {
      const gtSnap = await get(ref(getDatabase(), `room/${roomId}/gameType`));
      if (gtSnap.val() === 'poker') {
        await joinPokerRoomApi(roomId, displayName);
        setJoinRoomModal(false);
        navigation.navigate('PokerTable', { roomid: roomId });
        return;
      }
    } catch (e: any) {
      Snackbar.show({ text: e?.message ?? 'Failed to join room', duration: 2500 });
      return;
    }

    if (user?.uid && isBot) {
      const result = await JoinRoomBot(roomId);
      if (result.gameStart) {
        setJoinRoomModal(false);
        setPlayersCount(result.playerCount);
        navigation.navigate('Playground', { roomid: roomId, playerCount: 2 });
      }
    }
    if (user?.uid) {
      const result = await JoinRoom(roomId, user.uid, user.username);
      if (result.gameStart) {
        setJoinRoomModal(false);
        setPlayersCount(result.playerCount);
        navigation.navigate('Playground', {
          roomid: roomId,
          playerCount: result.playerCount,
        });
      }
    }
  }

  return (
    <>
      {/* ── Modals ── */}
      {CreateRoomModal && (
        <CreateGameRoomModal
          visible={CreateRoomModal}
          onClose={() => setCreateRoomModal(false)}
          onProceed={(id, count, gameType) => createRoomFunction(id, count, gameType)}
          heading="Create Room"
          button1="Cancel"
          button2="Create"
        />
      )}
      {JoinRoomModal && (
        <JoinGameRoomModal
          visible={JoinRoomModal}
          onClose={() => setJoinRoomModal(false)}
          onProceed={id => joinRoomFunction(id)}
          heading="Join Room"
          button1="Cancel"
          button2="Join"
        />
      )}

      {/* ── Screen ── */}
      <View style={styles.screen}>
        {/* Decorative corner suits */}
        <SuitBadge suit="♠" style={styles.cornerTL} />
        <SuitBadge suit="♥" style={styles.cornerTR} red />
        <SuitBadge suit="♦" style={styles.cornerBL} red />
        <SuitBadge suit="♣" style={styles.cornerBR} />

        {/* Subtle grid-line background overlay */}
        <View style={styles.gridOverlay} pointerEvents="none" />

        {/* ── Title block ── */}
        <Animated.View
          style={[
            styles.titleBlock,
            { opacity: titleOpacity, transform: [{ translateY: titleY }] },
          ]}
        >
          <View style={styles.suitRow}>
            {['♠', '♥', '♦', '♣'].map((s, i) => (
              <Text key={i} style={[styles.miniSuit, (i === 1 || i === 2) && styles.miniSuitRed]}>
                {s}
              </Text>
            ))}
          </View>

          <Text style={styles.gameTitle}>RUMMY</Text>
          <View style={styles.titleUnderline} />
          <Text style={styles.tagline}>Deal · Draw · Dominate</Text>
        </Animated.View>

        {/* ── Card art row ── */}
        <Animated.View style={[styles.cardArtRow, { opacity: cardOpacity }]}>
          {[
            { label: 'A', suit: '♠', red: false },
            { label: 'K', suit: '♥', red: true },
            { label: 'Q', suit: '♦', red: true },
            { label: 'J', suit: '♣', red: false },
          ].map(({ label, suit, red }, i) => (
            <View
              key={i}
              style={[
                styles.miniCard,
                i % 2 === 1 && styles.miniCardShifted,
              ]}
            >
              <Text style={[styles.miniCardRank, red && styles.redText]}>{label}</Text>
              <Text style={[styles.miniCardSuit, red && styles.redText]}>{suit}</Text>
            </View>
          ))}
        </Animated.View>

        {/* ── User greeting ── */}
        {user?.username ? (
          <Animated.Text style={[styles.greeting, { opacity: btnOpacity }]}>
            Welcome back,{' '}
            <Text style={styles.greetingName}>{user.username}</Text>
          </Animated.Text>
        ) : null}

        {/* ── Buttons ── */}
        <Animated.View style={[styles.btnGroup, { opacity: btnOpacity }]}>
          <HomeButton
            title="JOIN ROOM"
            subtitle="Enter with a Room ID"
            onPress={() => setJoinRoomModal(true)}
            variant="secondary"
          />
          <HomeButton
            title="CREATE ROOM"
            subtitle="Host a new game"
            onPress={() => setCreateRoomModal(true)}
            variant="primary"
          />
        </Animated.View>

        {/* Bottom version tag */}
        <Text style={styles.versionTag}>v1.0  ·  2–6 Players</Text>
      </View>
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const ACCENT = '#22c55e';
const BG = '#0f0f11';
const SURFACE = '#18181b';

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BG,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },

  // ── Corner suit badges ──
  cornerTL: { position: 'absolute', top: 48, left: 24 },
  cornerTR: { position: 'absolute', top: 48, right: 24 },
  cornerBL: { position: 'absolute', bottom: 48, left: 24 },
  cornerBR: { position: 'absolute', bottom: 48, right: 24 },

  // ── Subtle grid overlay ──
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.03,
    backgroundColor: 'transparent',
    // Achieve grid with border-based trick
    borderWidth: 40,
    borderColor: '#ffffff',
  },

  // ── Title block ──
  titleBlock: {
    alignItems: 'center',
    marginBottom: 32,
  },
  suitRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  miniSuit: {
    fontSize: 18,
    color: '#52525b',
  },
  miniSuitRed: {
    color: '#7f1d1d',
  },
  gameTitle: {
    fontSize: 64,
    fontWeight: '900',
    color: '#f4f4f5',
    letterSpacing: 14,
    textTransform: 'uppercase',
  },
  titleUnderline: {
    width: 80,
    height: 3,
    backgroundColor: ACCENT,
    borderRadius: 2,
    marginTop: 4,
    marginBottom: 12,
  },
  tagline: {
    fontSize: 13,
    color: '#52525b',
    letterSpacing: 4,
    textTransform: 'uppercase',
  },

  // ── Mini card art ──
  cardArtRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 36,
    gap: 0,
  },
  miniCard: {
    width: 52,
    height: 74,
    backgroundColor: '#fafafa',
    borderRadius: 7,
    marginHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  miniCardShifted: {
    transform: [{ translateY: -8 }],
  },
  miniCardRank: {
    fontSize: 22,
    fontWeight: '800',
    color: '#18181b',
    lineHeight: 26,
  },
  miniCardSuit: {
    fontSize: 14,
    color: '#18181b',
    lineHeight: 16,
  },
  redText: {
    color: '#dc2626',
  },

  // ── Greeting ──
  greeting: {
    fontSize: 14,
    color: '#71717a',
    marginBottom: 24,
    letterSpacing: 0.3,
  },
  greetingName: {
    color: ACCENT,
    fontWeight: '700',
  },

  // ── Button group ──
  btnGroup: {
    width: '100%',
    gap: 12,
    marginBottom: 32,
  },

  // ── Version tag ──
  versionTag: {
    position: 'absolute',
    bottom: 24,
    fontSize: 11,
    color: '#3f3f46',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
});

// ── Decorator badge styles ──
const decorStyles = StyleSheet.create({
  badge: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 18,
    color: '#52525b',
  },
  badgeRed: {
    color: '#7f1d1d',
  },
});

// ── Home button styles ──
const btnStyles = StyleSheet.create({
  base: {
    width: '100%',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 14,
    borderWidth: 1,
  },
  primary: {
    backgroundColor: ACCENT,
    borderColor: '#16a34a',
    shadowColor: ACCENT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  secondary: {
    backgroundColor: SURFACE,
    borderColor: '#3f3f46',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(244,244,245,0.45)',
    letterSpacing: 0.3,
  },
});