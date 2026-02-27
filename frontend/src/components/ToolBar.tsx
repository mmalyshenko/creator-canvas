import React from 'react';
import { View, TouchableOpacity, StyleSheet, Text } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

interface ToolBarProps {
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onSave?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}

export const ToolBar: React.FC<ToolBarProps> = ({ 
  onUndo, 
  onRedo, 
  onClear, 
  onSave,
  canUndo = true,
  canRedo = true,
}) => {
  return (
    <View style={styles.container}>
      <TouchableOpacity 
        style={[styles.button, !canUndo && styles.disabled]} 
        onPress={onUndo}
        disabled={!canUndo}
        activeOpacity={0.7}
      >
        <Ionicons name="arrow-undo" size={28} color={canUndo ? '#4A90D9' : '#CCC'} />
        <Text style={[styles.label, !canUndo && styles.disabledLabel]}>Undo</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={[styles.button, !canRedo && styles.disabled]} 
        onPress={onRedo}
        disabled={!canRedo}
        activeOpacity={0.7}
      >
        <Ionicons name="arrow-redo" size={28} color={canRedo ? '#4A90D9' : '#CCC'} />
        <Text style={[styles.label, !canRedo && styles.disabledLabel]}>Redo</Text>
      </TouchableOpacity>
      
      <TouchableOpacity 
        style={styles.clearButton} 
        onPress={onClear}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons name="delete-sweep" size={28} color="#FF6B6B" />
        <Text style={styles.clearLabel}>Clear</Text>
      </TouchableOpacity>
      
      {onSave && (
        <TouchableOpacity 
          style={styles.saveButton} 
          onPress={onSave}
          activeOpacity={0.7}
        >
          <Ionicons name="save" size={28} color="#4CAF50" />
          <Text style={styles.saveLabel}>Save</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#EEE',
  },
  button: {
    width: 64,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F0F7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabled: {
    backgroundColor: '#F5F5F5',
  },
  clearButton: {
    width: 64,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFF0F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveButton: {
    width: 64,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F0FFF0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontSize: 10,
    marginTop: 2,
    color: '#4A90D9',
    fontWeight: '600',
  },
  disabledLabel: {
    color: '#CCC',
  },
  clearLabel: {
    fontSize: 10,
    marginTop: 2,
    color: '#FF6B6B',
    fontWeight: '600',
  },
  saveLabel: {
    fontSize: 10,
    marginTop: 2,
    color: '#4CAF50',
    fontWeight: '600',
  },
});
