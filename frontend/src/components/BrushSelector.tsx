import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text, ScrollView } from 'react-native';
import { MaterialCommunityIcons, Ionicons, FontAwesome5 } from '@expo/vector-icons';

export type BrushType = 'crayon' | 'marker' | 'paintbrush' | 'glow' | 'eraser';

interface BrushConfig {
  type: BrushType;
  icon: React.ReactNode;
  label: string;
  strokeWidth: number;
  opacity: number;
}

const BRUSHES: BrushConfig[] = [
  {
    type: 'crayon',
    icon: <MaterialCommunityIcons name="pencil" size={28} color="#8B4513" />,
    label: 'Crayon',
    strokeWidth: 8,
    opacity: 0.85,
  },
  {
    type: 'marker',
    icon: <MaterialCommunityIcons name="marker" size={28} color="#333" />,
    label: 'Marker',
    strokeWidth: 12,
    opacity: 1,
  },
  {
    type: 'paintbrush',
    icon: <FontAwesome5 name="paint-brush" size={24} color="#4A90D9" />,
    label: 'Brush',
    strokeWidth: 6,
    opacity: 0.9,
  },
  {
    type: 'glow',
    icon: <Ionicons name="sparkles" size={28} color="#FFD700" />,
    label: 'Glow',
    strokeWidth: 10,
    opacity: 0.6,
  },
  {
    type: 'eraser',
    icon: <MaterialCommunityIcons name="eraser" size={28} color="#FF6B6B" />,
    label: 'Eraser',
    strokeWidth: 20,
    opacity: 1,
  },
];

interface BrushSelectorProps {
  selectedBrush: BrushType;
  onBrushSelect: (brush: BrushType) => void;
}

export const BrushSelector: React.FC<BrushSelectorProps> = ({ selectedBrush, onBrushSelect }) => {
  return (
    <ScrollView 
      horizontal 
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {BRUSHES.map((brush) => (
        <TouchableOpacity
          key={brush.type}
          style={[
            styles.brushButton,
            selectedBrush === brush.type && styles.selectedBrush,
          ]}
          onPress={() => onBrushSelect(brush.type)}
          activeOpacity={0.7}
        >
          {brush.icon}
          <Text style={[
            styles.brushLabel,
            selectedBrush === brush.type && styles.selectedLabel,
          ]}>
            {brush.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

export const getBrushConfig = (brush: BrushType): { strokeWidth: number; opacity: number } => {
  const config = BRUSHES.find(b => b.type === brush);
  return config ? { strokeWidth: config.strokeWidth, opacity: config.opacity } : { strokeWidth: 6, opacity: 1 };
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 8,
  },
  brushButton: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  selectedBrush: {
    backgroundColor: '#E8F4FD',
    borderWidth: 2,
    borderColor: '#4A90D9',
  },
  brushLabel: {
    fontSize: 10,
    marginTop: 2,
    color: '#666',
    fontWeight: '500',
  },
  selectedLabel: {
    color: '#4A90D9',
    fontWeight: '700',
  },
});
