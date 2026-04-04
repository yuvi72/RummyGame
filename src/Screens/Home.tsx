import {
  StyleSheet,
  Text,
  View,
  ImageBackground,
  StatusBar,
  Dimensions,
  Animated,
  TouchableOpacity,
} from 'react-native';
import React, { useState, useEffect, useRef } from 'react';
import { GameButton } from '../Utility/GameButton';
import CreateGameRoomModal from '../Modals/CreateGameRoomModal';
import JoinGameRoomModal from '../Modals/JoinGameRoomModal';
import { useUser } from '../context/UserContext';
import { createRoom, JoinRoom, JoinRoomBot } from '../Backend/Room';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigators/types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type NavigationProp = NativeStackNavigationProp<RootStackParamList, 'Home'>;

const { width } = Dimensions.get('window');

const BG_IMAGE = {
  uri: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=2070&auto=format&fit=crop',
};

export default function Home() {
  const [CreateRoomModal, setCreateRoomModal] = useState(false);
  const [JoinRoomModal, setJoinRoomModal] = useState(false);
  const [playersCount, setPlayersCount] = useState(0);
  const [roomId, setRoomId] = useState(0);
  const insets = useSafeAreaInsets();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;
  const titleAnim = useRef(new Animated.Value(0)).current;
  const titleSlide = useRef(new Animated.Value(-20)).current;

  const navigation = useNavigation<NavigationProp>();
  const { user } = useUser();

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(titleAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.timing(titleSlide, { toValue: 0, duration: 600, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]),
    ]).start();
  }, []);

  async function createRoomFunction(roomId: number, totalPlayers: number) {
    setPlayersCount(totalPlayers);
    setRoomId(roomId);
    if (user?.uid && roomId) {
      const created = await createRoom(user.uid, roomId, totalPlayers);
      if (created) {
        setCreateRoomModal(false);
        joinRoomFunction(roomId);
      }
    }
  }

  async function singlePlayerFunction() {
    if (!user?.uid) return;
    const userHash = user.uid.split('').reduce((acc: number, char: string) => acc + char.charCodeAt(0), 0);
    const uniqueRoomId = parseInt(`${userHash}${Math.floor(Math.random() * 100)}${Date.now().toString().slice(-3)}`);
    const totalPlayers = 2;
    const created = await createRoom(user.uid, uniqueRoomId, totalPlayers);
    if (created) {
      setRoomId(uniqueRoomId);
      setPlayersCount(totalPlayers);
      await joinRoomFunction(uniqueRoomId);
      await joinRoomFunction(uniqueRoomId, true);
    }
  }

  async function joinRoomFunction(roomId: number, isBot?: boolean) {
    setRoomId(roomId);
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
        navigation.navigate('Playground', { roomid: roomId, playerCount: result.playerCount });
      }
    }
  }

  return (
    <ImageBackground
      source={BG_IMAGE}
      style={styles.backgroundImage}
      blurRadius={4}
      resizeMode="cover"
    >
      {/* Dark overlay for better readability */}
      <View style={styles.overlay} />

      <StatusBar barStyle="light-content" />
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom + 16,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        {CreateRoomModal && (
          <CreateGameRoomModal
            visible={CreateRoomModal}
            onClose={() => setCreateRoomModal(false)}
            onProceed={(roomId, totalPlayers) => createRoomFunction(roomId, totalPlayers)}
            heading="Create Room"
            button1="Cancel"
            button2="Create"
          />
        )}
        {JoinRoomModal && (
          <JoinGameRoomModal
            visible={JoinRoomModal}
            onClose={() => setJoinRoomModal(false)}
            onProceed={roomId => joinRoomFunction(roomId)}
            heading="Join Room"
            button1="Cancel"
            button2="Join"
          />
        )}

        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.userBadge}>
            <Text style={styles.userBadgeIcon}>♠</Text>
            <Text style={styles.userBadgeText}>{user?.username || 'Player'}</Text>
          </View>
        </View>

        {/* Center: Logo */}
        <View style={styles.center}>
          <Animated.View
            style={{
              opacity: titleAnim,
              transform: [{ translateY: titleSlide }],
              alignItems: 'center',
            }}
          >
            {/* Suit row */}
            <View style={styles.suitRow}>
              <Text style={styles.suitBlack}>♠</Text>
              <Text style={styles.suitRed}>♥</Text>
              <Text style={styles.suitRed}>♦</Text>
              <Text style={styles.suitBlack}>♣</Text>
            </View>

            <Text style={styles.titleMain}>RUMMY</Text>
            <View style={styles.titleUnderline} />
            <Text style={styles.titleSub}>CARD GAME</Text>
          </Animated.View>
        </View>

        {/* Bottom: Buttons */}
        <Animated.View
          style={[
            styles.buttonSection,
            {
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Panel */}
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <View style={styles.panelDot} />
              <Text style={styles.panelTitle}>Choose Mode</Text>
              <View style={styles.panelDot} />
            </View>

            <View style={styles.buttonWrapper}>
              <GameButton title="Single Player" onPress={singlePlayerFunction} />
            </View>
            <View style={styles.buttonWrapper}>
              <GameButton title="Create Room" onPress={() => setCreateRoomModal(true)} />
            </View>
            <View style={styles.buttonWrapper}>
              <GameButton title="Join Room" onPress={() => setJoinRoomModal(true)} />
            </View>
          </View>
        </Animated.View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    backgroundColor: '#070a0f',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(6, 8, 15, 0.75)',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  userBadgeIcon: {
    fontSize: 14,
    color: '#4ade80',
  },
  userBadgeText: {
    color: '#d4d4d8',
    fontSize: 14,
    fontWeight: '600',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  suitRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  suitBlack: {
    fontSize: 28,
    color: '#4ade80',
  },
  suitRed: {
    fontSize: 28,
    color: '#f87171',
  },
  titleMain: {
    fontSize: 64,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 10,
    textShadowColor: 'rgba(74, 222, 128, 0.3)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  titleUnderline: {
    width: 60,
    height: 2,
    backgroundColor: '#4ade80',
    borderRadius: 1,
    marginVertical: 10,
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  titleSub: {
    fontSize: 13,
    color: '#52525b',
    letterSpacing: 6,
    fontWeight: '700',
  },
  buttonSection: {
    paddingHorizontal: 24,
  },
  panel: {
    backgroundColor: 'rgba(14, 14, 20, 0.92)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.1)',
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
  },
  panelDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#27272a',
  },
  panelTitle: {
    fontSize: 11,
    color: '#3f3f46',
    letterSpacing: 2.5,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  buttonWrapper: {
    marginBottom: 10,
  },
});