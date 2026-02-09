import {
  StyleSheet,
  Text,
  View,
  ImageBackground,
  StatusBar,
  Dimensions,
  Animated,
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

  // Animation Value
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;

  const navigation = useNavigation<NavigationProp>();
  const { user, loading } = useUser();
  // console.log("🚀 ~ Home ~ user:>>>>>>>>>>>> ", user)

  // Run animation on mount
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  async function createRoomFunction(roomId: number, totalPlayers: number) {
    setPlayersCount(totalPlayers);
    setRoomId(roomId);
    // console.log("🚀 ~ createRoomFunction ~ user?.uid:", user?.uid)
    // console.log("🚀 ~ createRoomFunction ~ roomId:", roomId)
    if (user?.uid && roomId) {
      const created = await createRoom(user.uid, roomId, totalPlayers);
      if (created) {
        setCreateRoomModal(false);
        joinRoomFunction(roomId);
      }
    }

  }

  // console.log(user);
  // async function singlePlayerFunction() {
  //   console.log("hi single");
  //   const roomid = Date.now();
  //   setPlayersCount(2);
  //   setRoomId(roomid);
  //   if (user?.uid && roomid) {
  //     const created = await createRoom(user.uid, roomId, playersCount);
  //     if (created) {
  //       setCreateRoomModal(false);
  //       joinRoomFunction(roomId);
  //       joinRoomFunction(roomId, true);
  //     }
  //   }
  // }

  async function singlePlayerFunction() {
  if (!user?.uid) return;

  const userHash = user.uid.split('').reduce((acc:number, char:string) => acc + char.charCodeAt(0), 0);
  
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
        setJoinRoomModal(() => false);
        setPlayersCount(() => result.playerCount);
        navigation.navigate('Playground', {
          roomid: roomId,
          playerCount: 2,
        });
      }
    }
    if (user?.uid) {
      const result = await JoinRoom(roomId, user.uid, user.username);

      if (result.gameStart) {
        setJoinRoomModal(() => false);
        setPlayersCount(() => result.playerCount);
        navigation.navigate('Playground', {
          roomid: roomId,
          playerCount: result.playerCount,
        });
      }
    }
  }


  return (
    <ImageBackground
      source={BG_IMAGE}
      style={styles.backgroundImage}
      blurRadius={3}
      resizeMode="cover"
    >
      <StatusBar barStyle="light-content" />
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            paddingRight: insets.right,
            paddingLeft: insets.left,
          },
        ]}
      >
        {CreateRoomModal && (
          <CreateGameRoomModal
            visible={CreateRoomModal}
            onClose={() => setCreateRoomModal(false)}
            onProceed={(roomId, totalPlayers) =>
              createRoomFunction(roomId, totalPlayers)
            }
            heading={'Create Room'}
            button1="Cancel"
            button2="Create"
          />
        )}
        {JoinRoomModal && (
          <JoinGameRoomModal
            visible={JoinRoomModal}
            onClose={() => setJoinRoomModal(false)}
            onProceed={roomId => joinRoomFunction(roomId)}
            heading={'Join Room'}
            button1="Cancel"
            button2="Join"
          />
        )}

        <View style={styles.header}>
          <Text style={styles.welcomeText}>
            Welcome back,{' '}
            <Text style={styles.username}>{user?.username || 'Player'}</Text>
          </Text>
        </View>

        <View style={styles.contentContainer}>
          <View style={styles.logoContainer}>
            <Text style={styles.gameTitle}>RummyGame</Text>
            <Text style={styles.gameSubtitle}>Ready to play?</Text>
          </View>

          <Animated.View
            style={[
              styles.menuContainer,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <View style={styles.buttonWrapper}>
              <GameButton
                title="Join Room"
                onPress={() => setJoinRoomModal(true)}
              />
            </View>

            <View style={styles.buttonWrapper}>
              <GameButton
                title="Create Room"
                onPress={() => setCreateRoomModal(true)}
              />
            </View>

            <View style={styles.buttonWrapper}>
              <GameButton
                title="Single Player"
                onPress={singlePlayerFunction}
              />
            </View>
          </Animated.View>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  backgroundImage: {
    flex: 1,
    width: '100%',
    backgroundColor: '#1a1a2e',
  },
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    flexDirection: 'row',
    justifyContent: 'flex-start',
  },
  welcomeText: {
    color: '#e0e0e0',
    fontSize: 16,
    fontWeight: '500',
  },
  username: {
    color: '#4ade80',
    fontWeight: 'bold',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logoContainer: {
    marginBottom: 60,
    alignItems: 'center',
  },
  gameTitle: {
    fontSize: 45,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: 2,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
    textAlign: 'center',
  },
  gameSubtitle: {
    fontSize: 18,
    color: '#a0a0b0',
    marginTop: 5,
    letterSpacing: 1,
  },
  menuContainer: {
    width: '100%',
    maxWidth: 350,
    gap: 20,
    alignItems: 'center',
  },
  buttonWrapper: {
    width: '100%',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
});
