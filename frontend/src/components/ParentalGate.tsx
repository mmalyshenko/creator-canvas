import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Platform, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const NUMBER_WORDS = [
  { word: 'One', value: 1 },
  { word: 'Two', value: 2 },
  { word: 'Three', value: 3 },
  { word: 'Four', value: 4 },
  { word: 'Five', value: 5 },
  { word: 'Six', value: 6 },
  { word: 'Seven', value: 7 },
  { word: 'Eight', value: 8 },
  { word: 'Nine', value: 9 },
];

interface ParentalGateProps {
  visible: boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export const ParentalGate: React.FC<ParentalGateProps> = ({ visible, onSuccess, onClose }) => {
  const [targetNumber, setTargetNumber] = useState<{ word: string; value: number } | null>(null);
  const [options, setOptions] = useState<number[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (visible) {
      generateChallenge();
    }
  }, [visible]);

  const generateChallenge = () => {
    const randomIndex = Math.floor(Math.random() * NUMBER_WORDS.length);
    const target = NUMBER_WORDS[randomIndex];
    setTargetNumber(target);
    
    // Generate 4 random options including the correct answer
    const shuffled = [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .sort(() => Math.random() - 0.5)
      .filter(n => n !== target.value)
      .slice(0, 3);
    
    const allOptions = [...shuffled, target.value].sort(() => Math.random() - 0.5);
    setOptions(allOptions);
    setError(false);
  };

  const handleSelect = (value: number) => {
    if (value === targetNumber?.value) {
      onSuccess();
    } else {
      setError(true);
      setTimeout(() => {
        generateChallenge();
      }, 1000);
    }
  };

  if (!visible) return null;

  const content = (
    <View style={styles.overlay}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.closeButton} onPress={onClose}>
          <Ionicons name="close" size={28} color="#666" />
        </TouchableOpacity>
        
        <Ionicons name="lock-closed" size={48} color="#4A90D9" style={styles.icon} />
        
        <Text style={styles.title}>Parental Gate</Text>
        
        <Text style={styles.instruction}>
          Tap the number
        </Text>
        
        <Text style={styles.targetWord}>
          {targetNumber?.word}
        </Text>
        
        {error && (
          <Text style={styles.errorText}>Try again!</Text>
        )}
        
        <View style={styles.optionsContainer}>
          {options.map((num, index) => (
            <TouchableOpacity
              key={index}
              style={styles.optionButton}
              onPress={() => handleSelect(num)}
              activeOpacity={0.7}
            >
              <Text style={styles.optionText}>{num}</Text>
            </TouchableOpacity>
          ))}
        </View>
        
        <Text style={styles.note}>
          This gate helps ensure a parent is present
        </Text>
      </View>
    </View>
  );

  // For web, use a portal-like approach with fixed positioning
  if (Platform.OS === 'web') {
    return content;
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      {content}
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: Platform.OS === 'web' ? 'fixed' as any : 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  container: {
    width: '85%',
    maxWidth: 400,
    backgroundColor: '#FFF',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
  },
  icon: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
    marginBottom: 24,
  },
  instruction: {
    fontSize: 18,
    color: '#666',
    marginBottom: 8,
  },
  targetWord: {
    fontSize: 36,
    fontWeight: '700',
    color: '#4A90D9',
    marginBottom: 24,
  },
  errorText: {
    fontSize: 16,
    color: '#FF6B6B',
    marginBottom: 16,
    fontWeight: '600',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 24,
  },
  optionButton: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: '#F0F7FF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  optionText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#333',
  },
  note: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
});
