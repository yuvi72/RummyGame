import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import React, { useState } from 'react';
import { Dropdown } from 'react-native-element-dropdown';

type GameType = 'rummy' | 'poker';

type CreateGameModalProps = {
  visible: boolean;
  onClose: () => void;
  onProceed: (roomId: number, playerCount: number, gameType: GameType) => void;
  heading: string;
  button1: string;
  button2: string;
};

const data = [
  { label: '2 Players', value: 2 },
  { label: '3 Players', value: 3 },
  { label: '4 Players', value: 4 },
  { label: '5 Players', value: 5 },
  { label: '6 Players', value: 6 },
];

export default function CreateGameRoomModal({
  visible,
  onClose,
  onProceed,
  heading,
  button1,
  button2,
}: CreateGameModalProps) {
  const [roomId, setRoomId] = useState(0);
  const [playersCount, setPlayersCount] = useState(2);
  const [isFocus, setIsFocus] = useState(false);
  const [gameType, setGameType] = useState<GameType>('poker');

  const MIN_ROOM_ID = 1;
  const MAX_ROOM_ID = 999999;

  return (
    <Modal transparent visible={visible} animationType="fade">
      <View style={styles.overlay}>
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.modal}>
            <View style={styles.headerBar} />
            <Text style={styles.title}>{heading}</Text>

            <Text style={styles.label}>Game</Text>
            <View style={styles.gameTypeRow}>
              {(['poker', 'rummy'] as GameType[]).map(gt => (
                <Pressable
                  key={gt}
                  onPress={() => setGameType(gt)}
                  style={[styles.gameTypeBtn, gameType === gt && styles.gameTypeBtnActive]}
                >
                  <Text style={[styles.gameTypeText, gameType === gt && styles.gameTypeTextActive]}>
                    {gt === 'poker' ? "♠ Hold'em Poker" : '🃏 Rummy'}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Room ID</Text>
            <TextInput
              value={roomId ? roomId.toString() : ''}
              keyboardType="numeric"
              placeholder="Ex: 1234"
              placeholderTextColor="#52525b"
              style={[styles.input, isFocus && styles.inputFocus]}
              onFocus={() => setIsFocus(true)}
              onBlur={() => setIsFocus(false)}
              onChangeText={text => {
                const numeric = text.replace(/[^0-9]/g, '');
                if (numeric === '') {
                  setRoomId(0);
                  return;
                }
                let value = parseInt(numeric, 10);
                if (value < MIN_ROOM_ID) value = MIN_ROOM_ID;
                if (value > MAX_ROOM_ID) value = MAX_ROOM_ID;
                setRoomId(value);
              }}
            />

            <Text style={styles.label}>Max Players</Text>
            <Dropdown
              style={styles.dropdown}
              placeholderStyle={styles.placeholder}
              selectedTextStyle={styles.selectedText}
              inputSearchStyle={styles.inputSearchStyle}
              iconStyle={styles.icon}
              containerStyle={styles.dropdownContainer} // Styles the popup menu
              itemTextStyle={styles.itemText} // Styles the text inside popup
              activeColor="#27272a" // Hover color in popup
              data={data}
              maxHeight={250}
              value={playersCount}
              labelField="label"
              valueField="value"
              placeholder="Select Players"
              onChange={item => setPlayersCount(item.value)}
            />

            <View style={styles.actions}>
              <Pressable 
                style={({pressed}) => [styles.cancelBtn, pressed && {opacity: 0.7}]} 
                onPress={onClose}
              >
                <Text style={styles.cancelText}>{button1}</Text>
              </Pressable>

              <Pressable
                style={({pressed}) => [styles.primaryBtn, pressed && {opacity: 0.9, transform: [{scale: 0.98}]}]}
                onPress={() => onProceed(roomId, playersCount, gameType)}
              >
                <Text style={styles.primaryText}>{button2}</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)', // Darker overlay for focus
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardView: {
    width: '100%',
    alignItems: 'center',
  },
  modal: {
    width: '85%',
    maxWidth: 360,
    backgroundColor: '#18181b', 
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#3f3f46',
    shadowColor: '#4ade80', // Green glow hint
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    alignItems: 'center',
  },
  headerBar: {
    width: 40,
    height: 4,
    backgroundColor: '#3f3f46',
    borderRadius: 2,
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 24,
    textAlign: 'center',
    letterSpacing: 1,
  },
  label: {
    alignSelf: 'flex-start',
    color: '#a1a1aa',
    fontSize: 12,
    marginBottom: 6,
    marginLeft: 4,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  gameTypeRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginBottom: 20,
  },
  gameTypeBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    backgroundColor: '#09090b',
    borderWidth: 1,
    borderColor: '#27272a',
  },
  gameTypeBtnActive: {
    borderColor: '#4ade80',
    backgroundColor: '#0c1f14',
  },
  gameTypeText: {
    color: '#a1a1aa',
    fontSize: 14,
    fontWeight: '700',
  },
  gameTypeTextActive: {
    color: '#4ade80',
  },
  input: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    backgroundColor: '#09090b', // Deep inset
    color: '#f4f4f5',
    paddingHorizontal: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#27272a',
    fontSize: 16,
  },
  inputFocus: {
    borderColor: '#4ade80', // Green border on focus
  },
  dropdown: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    backgroundColor: '#09090b',
    paddingHorizontal: 16,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  // Dropdown Popup Styling
  dropdownContainer: {
    backgroundColor: '#18181b',
    borderColor: '#3f3f46',
    borderRadius: 12,
  },
  itemText: {
    color: '#f4f4f5',
  },
  inputSearchStyle: {
    height: 40,
    fontSize: 16,
  },
  placeholder: {
    color: '#52525b',
    fontSize: 16,
  },
  selectedText: {
    color: '#f4f4f5',
    fontSize: 16,
    fontWeight: '500',
  },
  icon: {
    width: 20,
    height: 20,
    tintColor: '#4ade80',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  cancelText: {
    color: '#d4d4d8',
    fontSize: 16,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    paddingVertical: 14,
    backgroundColor: '#4ade80', // Vibrant Green
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: "#4ade80",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryText: {
    color: '#052e16',
    fontSize: 16,
    fontWeight: '700',
  },
});