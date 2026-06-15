import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type EndModalProps = {
  visible: boolean;
  player?: string | null;
  onClose: () => void;
  onProceed: () => void;
  mainMenu?: () => void;
  heading: string;
  message: string;
  button1: string;
  button2: string;
  button3?: string;
};

export default function EndModal({
  visible,
  player,
  onClose,
  onProceed,
  mainMenu,
  heading,
  message,
  button1,
  button2,
  button3,
}: EndModalProps) {
  const isGameEnd = heading.toLowerCase().includes('game');
  const isQuit = heading.toLowerCase().includes('quit');

  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Icon */}
          <View style={[styles.iconContainer, isQuit && styles.iconDanger]}>
            <Text style={styles.iconText}>{isQuit ? '⚠' : '♚'}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>{heading.toUpperCase()}</Text>

          {/* Message */}
          <Text style={styles.message}>{message}</Text>

          <View style={styles.divider} />

          {/* Buttons */}
          <View style={styles.actions}>
            <View style={styles.rowButtons}>
              <Pressable
                style={({ pressed }) => [styles.rowBtn, styles.secondaryBtn, pressed && { opacity: 0.7 }]}
                onPress={onClose}
              >
                <Text style={styles.secondaryText}>{button1}</Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.rowBtn,
                  isQuit ? styles.dangerBtn : styles.primaryBtn,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={onProceed}
              >
                <Text style={isQuit ? styles.dangerBtnText : styles.primaryBtnText}>{button2}</Text>
              </Pressable>
            </View>

            {button3 && (
              <Pressable
                style={({ pressed }) => [styles.fullBtn, styles.ghostBtn, pressed && { opacity: 0.7 }]}
                onPress={mainMenu}
              >
                <Text style={styles.ghostBtnText}>{button3}</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modal: {
    width: '88%',
    maxWidth: 340,
    backgroundColor: '#111117',
    borderRadius: 28,
    padding: 28,
    borderWidth: 1,
    borderColor: '#2d2d35',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 14,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  iconDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
  },
  iconText: {
    fontSize: 28,
    color: '#4ade80',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 2,
    marginBottom: 10,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    color: '#71717a',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 8,
    marginBottom: 24,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: '#1e1e26',
    marginBottom: 20,
  },
  actions: {
    width: '100%',
    gap: 10,
  },
  rowButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  rowBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullBtn: {
    width: '100%',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#27272a',
    backgroundColor: 'transparent',
  },
  secondaryText: {
    color: '#71717a',
    fontSize: 14,
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: '#4ade80',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '700',
  },
  dangerBtn: {
    backgroundColor: '#1a0808',
    borderWidth: 1,
    borderColor: '#7f1d1d',
  },
  dangerBtnText: {
    color: '#fca5a5',
    fontSize: 14,
    fontWeight: '700',
  },
  ghostBtn: {
    borderWidth: 1,
    borderColor: '#27272a',
    backgroundColor: 'transparent',
  },
  ghostBtnText: {
    color: '#52525b',
    fontSize: 13,
    fontWeight: '600',
  },
});