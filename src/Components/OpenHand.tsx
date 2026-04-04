import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  ScrollView,
} from 'react-native';
import React, { useState } from 'react';
import { Canvas, useImage } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { CardData } from '../Screens/Playground';
import Card from './Card';

type OpenHandProps = {
  visible: boolean;
  player: string;
  onClose: () => void;
  onProceed: (card: CardData) => void;
  hand: CardData[];
};

export default function OpenHand({
  visible,
  onClose,
  player,
  onProceed,
  hand,
}: OpenHandProps) {
  const { width } = useWindowDimensions();
  const backCardImg = useImage(require('../../assets/cardBackground.png'));

  const cardWidth = width * 0.15;
  const cardHeight = cardWidth * 1.4;

  const staticZero = useSharedValue(0);
  const staticFaceUp = useSharedValue(true);

  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);

  const handleSelect = (card: CardData) => {
    setSelectedCardId(prev => prev === card.meta.id ? null : card.meta.id);
  };

  const handleConfirm = () => {
    const card = hand.find(c => c.meta.id === selectedCardId);
    if (card) {
      onProceed(card);
      setSelectedCardId(null);
    }
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.box} onPress={e => e.stopPropagation()}>

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerBar} />
            <View style={styles.titleRow}>
              <Text style={styles.suitIcon}>♠</Text>
              <View>
                <Text style={styles.title}>{player}'s Hand</Text>
                <Text style={styles.subtitle}>Tap a card to select it</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Card grid */}
          <ScrollView
            contentContainerStyle={styles.grid}
            showsVerticalScrollIndicator={false}
          >
            {hand.map(card => {
              const isSelected = selectedCardId === card.meta.id;

              return (
                <Pressable
                  key={card.meta.id}
                  onPress={() => handleSelect(card)}
                  style={[
                    styles.cardWrapper,
                    { width: cardWidth, height: cardHeight },
                    isSelected && styles.cardWrapperSelected,
                  ]}
                >
                  {/* Selection glow ring */}
                  {isSelected && <View style={styles.selectedRing} />}

                  <Canvas style={{ flex: 1 }}>
                    {backCardImg && (
                      <Card
                        x={staticZero}
                        y={staticZero}
                        faceup={staticFaceUp}
                        backCardImg={backCardImg}
                        faceCardImg={card.cardFaceImg}
                        cardWidth={cardWidth}
                        cardHeight={cardHeight}
                      />
                    )}
                  </Canvas>

                  {isSelected && (
                    <View style={styles.selectedCheck}>
                      <Text style={styles.selectedCheckText}>✓</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.divider} />

          {/* Footer actions */}
          <View style={styles.footer}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={handleConfirm}
              style={({ pressed }) => [
                styles.confirmBtn,
                !selectedCardId && styles.confirmBtnDisabled,
                pressed && selectedCardId && { opacity: 0.85 },
              ]}
              disabled={!selectedCardId}
            >
              <Text style={[styles.confirmText, !selectedCardId && styles.confirmTextDisabled]}>
                Play Card
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  box: {
    width: '92%',
    maxHeight: '75%',
    backgroundColor: '#111117',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#2d2d35',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 14,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
  },
  headerBar: {
    width: 36,
    height: 3,
    backgroundColor: '#27272a',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  suitIcon: {
    fontSize: 24,
    color: '#4ade80',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f4f4f5',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 12,
    color: '#52525b',
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#1e1e26',
    marginHorizontal: 0,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
  },
  cardWrapper: {
    borderRadius: 10,
    overflow: 'visible',
    position: 'relative',
  },
  cardWrapperSelected: {
    transform: [{ translateY: -6 }],
  },
  selectedRing: {
    position: 'absolute',
    inset: -3,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#4ade80',
    zIndex: 10,
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  selectedCheck: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#4ade80',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
  },
  selectedCheckText: {
    fontSize: 11,
    color: '#052e16',
    fontWeight: '800',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#27272a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    color: '#71717a',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 2,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#4ade80',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4ade80',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  confirmBtnDisabled: {
    backgroundColor: '#1a1a24',
    borderWidth: 1,
    borderColor: '#27272a',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmText: {
    color: '#052e16',
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  confirmTextDisabled: {
    color: '#3f3f46',
  },
});