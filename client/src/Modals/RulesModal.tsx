import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type Rule = { num: string; text: string };

type RulesModalProps = {
  visible: boolean;
  onClose: () => void;
  rules?: Rule[];
  subtitle?: string;
};

const RULES = [
  { num: '1', text: 'You must draw a card from the deck or from the discard pile before discarding.' },
  { num: '2', text: 'You can only pick or discard one card per turn.' },
  { num: '3', text: 'If you pick from the discard pile, you must wait until your next turn to play that card (or others of the same value).' },
  { num: '4', text: 'A card picked from the discard pile cannot be used as your last discard in the same turn.' },
  { num: '5', text: 'Cards of the same value can all be discarded together in one turn.' },
  { num: '6', text: 'Highlighted cards indicate whose turn it currently is.' },
  { num: '7', text: 'The player who empties their hand first — or has the lowest total value when the game ends — wins.' },
];

export default function RulesModal({
  visible,
  onClose,
  rules = RULES,
  subtitle = 'How to play Rummy',
}: RulesModalProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.headerBar} />

          {/* Header */}
          <View style={styles.titleRow}>
            <Text style={styles.suitIcon}>♠</Text>
            <Text style={styles.title}>Rules</Text>
            <Text style={styles.suitIcon}>♠</Text>
          </View>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.divider} />

          {/* Rules list */}
          <ScrollView
            style={styles.rulesList}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 4 }}
          >
            {rules.map((rule) => (
              <View key={rule.num} style={styles.ruleRow}>
                <View style={styles.ruleNumber}>
                  <Text style={styles.ruleNumberText}>{rule.num}</Text>
                </View>
                <Text style={styles.ruleText}>{rule.text}</Text>
              </View>
            ))}
          </ScrollView>

          <View style={styles.divider} />

          <Pressable
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.8 }]}
            onPress={onClose}
            android_ripple={{ color: '#3f3f46' }}
          >
            <Text style={styles.closeBtnText}>Got it</Text>
          </Pressable>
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
    maxWidth: 360,
    maxHeight: '80%',
    backgroundColor: '#111117',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2d2d35',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.35,
    shadowRadius: 28,
    elevation: 12,
  },
  headerBar: {
    width: 36,
    height: 3,
    backgroundColor: '#27272a',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 4,
  },
  suitIcon: {
    fontSize: 16,
    color: '#4ade80',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 1,
  },
  subtitle: {
    fontSize: 12,
    color: '#3f3f46',
    textAlign: 'center',
    letterSpacing: 1,
    fontWeight: '600',
    marginBottom: 18,
  },
  divider: {
    height: 1,
    backgroundColor: '#1e1e26',
    marginVertical: 16,
  },
  rulesList: {
    maxHeight: 320,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  ruleNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(74, 222, 128, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  ruleNumberText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4ade80',
  },
  ruleText: {
    flex: 1,
    fontSize: 13,
    color: '#a1a1aa',
    lineHeight: 20,
  },
  closeBtn: {
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#2d2d35',
  },
  closeBtnText: {
    color: '#d4d4d8',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});