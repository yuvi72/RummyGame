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
import React, { useEffect, useState } from 'react';
import { getAvailableRooms } from '../services/db.service';
import { OpenRoomData } from '../Backend/schema';
import { Dropdown } from 'react-native-element-dropdown';

type JoinGameRoomModalProps = {
  visible: boolean;
  onClose: () => void;
  onProceed: (roomId: number) => void;
  heading: string;
  button1: string;
  button2: string;
};

type AvailableRoom = {
  roomId: number;
  playersJoined: number;
  totalPlayers: number;
};

export default function JoinGameRoomModal({
  visible,
  onClose,
  onProceed,
  heading,
  button1,
  button2,
}: JoinGameRoomModalProps) {
  const [roomId, setRoomId] = useState(0);
  const [availableRooms, setAvailableRooms] = useState<AvailableRoom[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const loadRooms = async () => {
      setLoadingRooms(true);
      setLoadError(null);
      try {
        const rooms = await getAvailableRooms();
        console.log('🚀 ~ loadRooms ~ raw rooms:', JSON.stringify(rooms));
        if (rooms) {
          const available = Object.entries(rooms)
            .filter((entry): entry is [string, OpenRoomData] => {
              const roomData = entry[1];
              return roomData != null && roomData.status === 'waiting';
            })
            .map(([id, roomData]) => ({
              roomId: roomData.roomId ?? Number(id),
              playersJoined: roomData.playersJoined ?? 0,
              totalPlayers: roomData.totalPlayers,
            }));
          console.log('🚀 ~ loadRooms ~ filtered available:', JSON.stringify(available));
          setAvailableRooms(available);
        } else {
          setAvailableRooms([]);
        }
      } catch (e: any) {
        console.error('Failed to load rooms', e);
        setAvailableRooms([]);
        setLoadError(e?.message || 'Failed to load rooms');
      } finally {
        setLoadingRooms(false);
      }
    };
    if (visible) loadRooms(); // Only load when modal opens
  }, [visible]);

  const dropdownData = availableRooms.map(room => ({
    label: `Room ${room.roomId} (${room.playersJoined}/${room.totalPlayers})`,
    value: room.roomId,
  }));

  const handleManualInput = (text: string) => {
    const numeric = text.replace(/[^0-9]/g, '');
    const val = numeric ? parseInt(numeric, 10) : 0;
    setRoomId(val);
    setSelectedRoomId(null); // Clear dropdown selection if typing manually
  };

  const isProceedDisabled = !selectedRoomId && !roomId;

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

            <Text style={styles.label}>Enter ID Manually</Text>
            <TextInput
              value={roomId ? roomId.toString() : ''}
              onChangeText={handleManualInput}
              keyboardType="numeric"
              placeholder="e.g. 8821"
              placeholderTextColor="#52525b"
              style={styles.input}
            />

            <View style={styles.separatorContainer}>
              <View style={styles.line} />
              <Text style={styles.orText}>OR</Text>
              <View style={styles.line} />
            </View>

            <Text style={styles.label}>Select Available Room</Text>
            <Dropdown
              style={styles.dropdown}
              placeholderStyle={styles.placeholder}
              selectedTextStyle={styles.selectedText}
              iconStyle={styles.icon}
              containerStyle={styles.dropdownContainer}
              itemTextStyle={styles.itemText}
              activeColor="#27272a"
              data={dropdownData}
              maxHeight={250}
              value={selectedRoomId}
              labelField="label"
              valueField="value"
              placeholder={
                loadingRooms
                  ? 'Loading rooms...'
                  : availableRooms.length > 0
                    ? 'Select from list'
                    : 'No active rooms'
              }
              disable={loadingRooms || availableRooms.length === 0}
              onChange={item => {
                setSelectedRoomId(item.value);
                setRoomId(item.value);
              }}
            />

            {loadError ? (
              <Text style={styles.errorText}>{loadError}</Text>
            ) : null}

            <View style={styles.actions}>
              <Pressable style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>{button1}</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.primaryBtn, 
                  isProceedDisabled && styles.disabledBtn
                ]}
                disabled={isProceedDisabled}
                onPress={() => {
                  if (selectedRoomId) onProceed(selectedRoomId);
                  else if (roomId) onProceed(roomId);
                }}
              >
                <Text style={[
                  styles.primaryText, 
                  isProceedDisabled && styles.disabledText
                ]}>{button2}</Text>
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
    backgroundColor: 'rgba(0,0,0,0.85)',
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
    shadowColor: '#4ade80',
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
  input: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    backgroundColor: '#09090b',
    color: '#f4f4f5',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#27272a',
    fontSize: 16,
  },
  // Separator Styling
  separatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    width: '100%',
  },
  line: {
    flex: 1,
    height: 1,
    backgroundColor: '#3f3f46',
  },
  orText: {
    color: '#71717a',
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: 'bold',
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
  dropdownContainer: {
    backgroundColor: '#18181b',
    borderColor: '#3f3f46',
    borderRadius: 12,
  },
  itemText: {
    color: '#f4f4f5',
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
    backgroundColor: '#4ade80',
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: "#4ade80",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  disabledBtn: {
    backgroundColor: '#27272a',
    shadowOpacity: 0,
    elevation: 0,
  },
  primaryText: {
    color: '#052e16',
    fontSize: 16,
    fontWeight: '700',
  },
  disabledText: {
    color: '#52525b',
  },
  errorText: {
    color: '#f87171',
    fontSize: 12,
    marginTop: -20,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
});