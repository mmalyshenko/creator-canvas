import React from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const COLORS = [
  '#FF0000', // Red
  '#FF8C00', // Orange
  '#FFD700', // Yellow
  '#228B22', // Green
  '#1E90FF', // Blue
  '#9400D3', // Purple
  '#FF69B4', // Pink
  '#8B4513', // Brown
  '#000000', // Black
  '#FFFFFF', // White
  '#808080', // Gray
  '#00CED1', // Cyan
];

interface ColorPaletteProps {
  selectedColor: string;
  onColorSelect: (color: string) => void;
}

export const ColorPalette: React.FC<ColorPaletteProps> = ({ selectedColor, onColorSelect }) => {
  return (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {COLORS.map((color) => (
        <TouchableOpacity
          key={color}
          style={[
            styles.colorButton,
            { backgroundColor: color },
            selectedColor === color && styles.selectedColor,
            color === '#FFFFFF' && styles.whiteColor,
          ]}
          onPress={() => onColorSelect(color)}
          activeOpacity={0.7}
        >
          {selectedColor === color && (
            <Ionicons 
              name="checkmark" 
              size={24} 
              color={color === '#FFFFFF' || color === '#FFD700' ? '#000' : '#FFF'} 
            />
          )}
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 8,
  },
  colorButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  selectedColor: {
    borderWidth: 3,
    borderColor: '#333',
    transform: [{ scale: 1.1 }],
  },
  whiteColor: {
    borderWidth: 2,
    borderColor: '#DDD',
  },
});
