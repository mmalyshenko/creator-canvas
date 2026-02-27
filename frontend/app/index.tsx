import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Modal,
  Alert,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect } from 'react-native-svg';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Color palette - iOS style
const COLORS = [
  '#000000', // Black
  '#FF3B30', // Red
  '#FF9500', // Orange
  '#FFCC00', // Yellow
  '#34C759', // Green
  '#007AFF', // Blue
  '#5856D6', // Purple
  '#AF52DE', // Magenta
  '#FFFFFF', // White
];

// Brush sizes
const BRUSH_SIZES = [2, 4, 8, 12, 20];

interface PathData {
  d: string;
  color: string;
  strokeWidth: number;
}

export default function DrawingApp() {
  const insets = useSafeAreaInsets();
  const svgRef = useRef<any>(null);
  
  // Drawing state
  const [paths, setPaths] = useState<PathData[]>([]);
  const [currentPoints, setCurrentPoints] = useState<{ x: number; y: number }[]>([]);
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [brushSize, setBrushSize] = useState(4);
  const [isEraser, setIsEraser] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showBrushPicker, setShowBrushPicker] = useState(false);
  
  // Zoom and pan state
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const isZooming = useSharedValue(false);
  
  // Canvas dimensions
  const canvasWidth = SCREEN_WIDTH;
  const canvasHeight = SCREEN_HEIGHT - 180;

  // Convert points to SVG path string with smoothing
  const pointsToPath = (points: { x: number; y: number }[]): string => {
    if (points.length < 2) return '';
    
    let d = `M ${points[0].x} ${points[0].y}`;
    
    if (points.length === 2) {
      d += ` L ${points[1].x} ${points[1].y}`;
    } else {
      // Use quadratic bezier curves for smooth lines
      for (let i = 1; i < points.length - 1; i++) {
        const xc = (points[i].x + points[i + 1].x) / 2;
        const yc = (points[i].y + points[i + 1].y) / 2;
        d += ` Q ${points[i].x} ${points[i].y} ${xc} ${yc}`;
      }
      // Last point
      const last = points[points.length - 1];
      d += ` L ${last.x} ${last.y}`;
    }
    
    return d;
  };

  // Handle drawing
  const handleDrawStart = useCallback((x: number, y: number) => {
    if (isZooming.value) return;
    
    const adjustedX = (x - translateX.value) / scale.value;
    const adjustedY = (y - translateY.value) / scale.value;
    
    setCurrentPoints([{ x: adjustedX, y: adjustedY }]);
  }, [scale, translateX, translateY, isZooming]);

  const handleDrawMove = useCallback((x: number, y: number) => {
    if (isZooming.value) return;
    
    const adjustedX = (x - translateX.value) / scale.value;
    const adjustedY = (y - translateY.value) / scale.value;
    
    setCurrentPoints(prev => [...prev, { x: adjustedX, y: adjustedY }]);
  }, [scale, translateX, translateY, isZooming]);

  const handleDrawEnd = useCallback(() => {
    if (currentPoints.length > 0) {
      const pathD = pointsToPath(currentPoints);
      if (pathD) {
        setPaths(prev => [...prev, {
          d: pathD,
          color: isEraser ? '#FFFFFF' : selectedColor,
          strokeWidth: brushSize,
        }]);
      }
      setCurrentPoints([]);
    }
  }, [currentPoints, selectedColor, brushSize, isEraser]);

  // Drawing gesture (single finger)
  const drawGesture = Gesture.Pan()
    .minPointers(1)
    .maxPointers(1)
    .onStart((e) => {
      runOnJS(handleDrawStart)(e.x, e.y);
    })
    .onUpdate((e) => {
      runOnJS(handleDrawMove)(e.x, e.y);
    })
    .onEnd(() => {
      runOnJS(handleDrawEnd)();
    });

  // Pinch gesture for zoom
  const pinchGesture = Gesture.Pinch()
    .onStart(() => {
      isZooming.value = true;
      savedScale.value = scale.value;
    })
    .onUpdate((e) => {
      scale.value = Math.min(Math.max(savedScale.value * e.scale, 0.5), 4);
    })
    .onEnd(() => {
      isZooming.value = false;
      if (scale.value < 0.5) scale.value = withSpring(0.5);
      if (scale.value > 4) scale.value = withSpring(4);
    });

  // Pan gesture for moving canvas (two fingers)
  const panGesture = Gesture.Pan()
    .minPointers(2)
    .onStart(() => {
      isZooming.value = true;
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    })
    .onUpdate((e) => {
      translateX.value = savedTranslateX.value + e.translationX;
      translateY.value = savedTranslateY.value + e.translationY;
    })
    .onEnd(() => {
      isZooming.value = false;
    });

  // Combined gestures
  const composedGesture = Gesture.Simultaneous(
    drawGesture,
    Gesture.Simultaneous(pinchGesture, panGesture)
  );

  // Animated canvas style
  const canvasAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  // Undo function
  const handleUndo = () => {
    if (paths.length > 0) {
      setPaths(prev => prev.slice(0, -1));
    }
  };

  // Clear canvas
  const handleClear = () => {
    Alert.alert(
      'Clear Canvas',
      'Are you sure you want to clear the canvas?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Clear', 
          style: 'destructive',
          onPress: () => {
            setPaths([]);
          }
        },
      ]
    );
  };

  // Reset zoom
  const handleResetZoom = () => {
    scale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
  };

  // Save drawing
  const handleSave = async () => {
    try {
      const timestamp = Date.now();
      const drawingData = {
        id: timestamp,
        paths: paths,
        timestamp: timestamp,
      };
      
      // Save to AsyncStorage
      const savedDrawings = await AsyncStorage.getItem('savedDrawings');
      const drawings = savedDrawings ? JSON.parse(savedDrawings) : [];
      drawings.push(drawingData);
      await AsyncStorage.setItem('savedDrawings', JSON.stringify(drawings));
      
      Alert.alert('Saved!', 'Your drawing has been saved successfully.');
    } catch (error) {
      Alert.alert('Error', 'Failed to save drawing.');
      console.error(error);
    }
  };

  // Current path from points
  const currentPathD = pointsToPath(currentPoints);

  return (
    <GestureHandlerRootView style={styles.container}>
      <StatusBar style="light" />
      
      {/* Top Bar - iOS Photos Style */}
      <View style={[styles.topBar, { paddingTop: insets.top }]}>
        <TouchableOpacity style={styles.topBarButton} onPress={handleClear}>
          <Ionicons name="trash-outline" size={24} color="#FF3B30" />
        </TouchableOpacity>
        
        <Text style={styles.title}>Sketch</Text>
        
        <TouchableOpacity style={styles.topBarButton} onPress={handleSave}>
          <Text style={styles.saveButton}>Done</Text>
        </TouchableOpacity>
      </View>

      {/* Canvas Area */}
      <View style={styles.canvasContainer}>
        <GestureDetector gesture={composedGesture}>
          <Animated.View style={[styles.canvasWrapper, canvasAnimatedStyle]}>
            <Svg
              ref={svgRef}
              width={canvasWidth}
              height={canvasHeight}
              style={styles.canvas}
            >
              {/* White background */}
              <Rect
                x="0"
                y="0"
                width={canvasWidth}
                height={canvasHeight}
                fill="#FFFFFF"
              />
              
              {/* Render all paths */}
              {paths.map((pathData, index) => (
                <Path
                  key={index}
                  d={pathData.d}
                  stroke={pathData.color}
                  strokeWidth={pathData.strokeWidth}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              
              {/* Render current drawing path */}
              {currentPathD && (
                <Path
                  d={currentPathD}
                  stroke={isEraser ? '#FFFFFF' : selectedColor}
                  strokeWidth={brushSize}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </Svg>
          </Animated.View>
        </GestureDetector>
        
        {/* Zoom indicator */}
        <View style={styles.zoomIndicator}>
          <TouchableOpacity onPress={handleResetZoom} style={styles.zoomButton}>
            <Ionicons name="scan-outline" size={20} color="#007AFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom Toolbar - iOS Photos Style */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 10 }]}>
        {/* Undo Button */}
        <TouchableOpacity 
          style={styles.toolButton} 
          onPress={handleUndo}
          disabled={paths.length === 0}
        >
          <Ionicons 
            name="arrow-undo" 
            size={28} 
            color={paths.length === 0 ? '#555' : '#FFFFFF'} 
          />
        </TouchableOpacity>

        {/* Pen Tool */}
        <TouchableOpacity 
          style={[
            styles.toolButton,
            !isEraser && styles.toolButtonActive
          ]} 
          onPress={() => setIsEraser(false)}
        >
          <Ionicons name="pencil" size={28} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Eraser Tool */}
        <TouchableOpacity 
          style={[
            styles.toolButton,
            isEraser && styles.toolButtonActive
          ]} 
          onPress={() => setIsEraser(true)}
        >
          <Ionicons name="bandage-outline" size={28} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Color Picker */}
        <TouchableOpacity 
          style={styles.toolButton} 
          onPress={() => setShowColorPicker(true)}
        >
          <View style={[styles.colorIndicator, { backgroundColor: selectedColor }]} />
        </TouchableOpacity>

        {/* Brush Size */}
        <TouchableOpacity 
          style={styles.toolButton} 
          onPress={() => setShowBrushPicker(true)}
        >
          <View style={[styles.brushIndicator, { width: brushSize + 8, height: brushSize + 8 }]} />
        </TouchableOpacity>
      </View>

      {/* Color Picker Modal */}
      <Modal
        visible={showColorPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowColorPicker(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowColorPicker(false)}
        >
          <View style={[styles.pickerContainer, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.pickerHandle} />
            <Text style={styles.pickerTitle}>Colors</Text>
            <View style={styles.colorGrid}>
              {COLORS.map((color, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color },
                    color === '#FFFFFF' && styles.colorOptionWhite,
                    selectedColor === color && styles.colorOptionSelected,
                  ]}
                  onPress={() => {
                    setSelectedColor(color);
                    setShowColorPicker(false);
                    setIsEraser(false);
                  }}
                >
                  {selectedColor === color && (
                    <Ionicons 
                      name="checkmark" 
                      size={24} 
                      color={color === '#FFFFFF' || color === '#FFCC00' ? '#000' : '#FFF'} 
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Brush Size Picker Modal */}
      <Modal
        visible={showBrushPicker}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowBrushPicker(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1} 
          onPress={() => setShowBrushPicker(false)}
        >
          <View style={[styles.pickerContainer, { paddingBottom: insets.bottom + 20 }]}>
            <View style={styles.pickerHandle} />
            <Text style={styles.pickerTitle}>Brush Size</Text>
            <View style={styles.brushGrid}>
              {BRUSH_SIZES.map((size, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.brushOption,
                    brushSize === size && styles.brushOptionSelected,
                  ]}
                  onPress={() => {
                    setBrushSize(size);
                    setShowBrushPicker(false);
                  }}
                >
                  <View 
                    style={[
                      styles.brushPreview, 
                      { width: size + 8, height: size + 8 }
                    ]} 
                  />
                  <Text style={styles.brushLabel}>{size}px</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1C1C1E',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#1C1C1E',
    borderBottomWidth: 0.5,
    borderBottomColor: '#3A3A3C',
  },
  topBarButton: {
    padding: 8,
    minWidth: 60,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  saveButton: {
    fontSize: 17,
    fontWeight: '600',
    color: '#007AFF',
    textAlign: 'right',
  },
  canvasContainer: {
    flex: 1,
    backgroundColor: '#2C2C2E',
    overflow: 'hidden',
  },
  canvasWrapper: {
    flex: 1,
  },
  canvas: {
    backgroundColor: '#FFFFFF',
  },
  zoomIndicator: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 20,
    padding: 8,
  },
  zoomButton: {
    padding: 4,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 16,
    paddingHorizontal: 20,
    backgroundColor: '#1C1C1E',
    borderTopWidth: 0.5,
    borderTopColor: '#3A3A3C',
  },
  toolButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  toolButtonActive: {
    backgroundColor: '#007AFF',
  },
  colorIndicator: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  brushIndicator: {
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pickerContainer: {
    backgroundColor: '#2C2C2E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  pickerHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#5A5A5E',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 20,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 20,
  },
  colorOption: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorOptionWhite: {
    borderWidth: 1,
    borderColor: '#5A5A5E',
  },
  colorOptionSelected: {
    borderWidth: 3,
    borderColor: '#007AFF',
  },
  brushGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingBottom: 20,
  },
  brushOption: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  brushOptionSelected: {
    backgroundColor: '#007AFF',
  },
  brushPreview: {
    borderRadius: 50,
    backgroundColor: '#FFFFFF',
    marginBottom: 8,
  },
  brushLabel: {
    fontSize: 12,
    color: '#FFFFFF',
  },
});
