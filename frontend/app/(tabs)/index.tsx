import React, { useRef, useState, useCallback } from 'react';
import { View, StyleSheet, SafeAreaView, StatusBar, Text, Platform } from 'react-native';
import { DrawingCanvas, DrawingCanvasRef } from '../../src/components/DrawingCanvas';
import { ColorPalette } from '../../src/components/ColorPalette';
import { BrushSelector, BrushType } from '../../src/components/BrushSelector';
import { ToolBar } from '../../src/components/ToolBar';
import { useAppStore } from '../../src/store/appStore';

export default function DrawScreen() {
  const canvasRef = useRef<DrawingCanvasRef>(null);
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [selectedBrush, setSelectedBrush] = useState<BrushType>('marker');
  const { currentTutorial, currentMode, currentStep } = useAppStore();

  // Get overlay image if in trace mode
  const overlayImage = currentMode === 'trace' && currentTutorial?.steps?.[currentStep - 1]?.trace_image_b64;

  const handleUndo = useCallback(() => {
    canvasRef.current?.undo();
  }, []);

  const handleRedo = useCallback(() => {
    canvasRef.current?.redo();
  }, []);

  const handleClear = useCallback(() => {
    canvasRef.current?.clear();
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF" />
      
      {/* Header with mode indicator */}
      <View style={styles.header}>
        <Text style={styles.title}>
          {currentMode === 'trace' ? 'Trace Mode' : currentMode === 'look' ? 'Look & Draw' : 'Free Canvas'}
        </Text>
        {currentTutorial && (
          <Text style={styles.subtitle}>{currentTutorial.title}</Text>
        )}
      </View>

      {/* Brush Selector */}
      <View style={styles.toolSection}>
        <BrushSelector 
          selectedBrush={selectedBrush} 
          onBrushSelect={setSelectedBrush} 
        />
      </View>

      {/* Color Palette */}
      <View style={styles.toolSection}>
        <ColorPalette 
          selectedColor={selectedColor} 
          onColorSelect={setSelectedColor} 
        />
      </View>

      {/* Canvas */}
      <View style={styles.canvasContainer}>
        <DrawingCanvas
          ref={canvasRef}
          color={selectedColor}
          brush={selectedBrush}
          overlayImage={overlayImage || undefined}
          overlayOpacity={0.25}
          backgroundColor="#FFFFFF"
        />
      </View>

      {/* Toolbar */}
      <ToolBar
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  toolSection: {
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  canvasContainer: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 8,
    margin: 8,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
});
