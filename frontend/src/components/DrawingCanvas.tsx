import React, { useRef, useState, useCallback, forwardRef, useImperativeHandle, useEffect } from 'react';
import { View, StyleSheet, Image, Platform, PanResponder, Dimensions } from 'react-native';
import { BrushType, getBrushConfig } from './BrushSelector';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface DrawingCanvasProps {
  color: string;
  brush: BrushType;
  overlayImage?: string; // base64 image for trace mode
  overlayOpacity?: number;
  backgroundColor?: string;
  onDrawEnd?: () => void;
}

export interface DrawingCanvasRef {
  clear: () => void;
  undo: () => void;
  redo: () => void;
  getData: () => Promise<string>;
}

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  points: Point[];
  color: string;
  width: number;
  brush: BrushType;
}

// Web Canvas Implementation
const WebCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>(
  ({ color, brush, overlayImage, overlayOpacity = 0.3, backgroundColor = '#FFFFFF', onDrawEnd }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
    const [redoStack, setRedoStack] = useState<Stroke[]>([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const brushConfig = getBrushConfig(brush);

    useImperativeHandle(ref, () => ({
      clear: () => {
        setStrokes([]);
        setRedoStack([]);
        redrawCanvas([]);
      },
      undo: () => {
        if (strokes.length > 0) {
          const newStrokes = [...strokes];
          const lastStroke = newStrokes.pop()!;
          setRedoStack([...redoStack, lastStroke]);
          setStrokes(newStrokes);
          redrawCanvas(newStrokes);
        }
      },
      redo: () => {
        if (redoStack.length > 0) {
          const newRedoStack = [...redoStack];
          const strokeToRedo = newRedoStack.pop()!;
          setStrokes([...strokes, strokeToRedo]);
          setRedoStack(newRedoStack);
          redrawCanvas([...strokes, strokeToRedo]);
        }
      },
      getData: async () => {
        const canvas = canvasRef.current;
        if (canvas) {
          return canvas.toDataURL('image/png').split(',')[1];
        }
        return '';
      },
    }));

    const redrawCanvas = useCallback((strokesToDraw: Stroke[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clear canvas
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw each stroke
      strokesToDraw.forEach((stroke) => {
        if (stroke.points.length < 2) return;
        ctx.beginPath();
        ctx.strokeStyle = stroke.brush === 'eraser' ? backgroundColor : stroke.color;
        ctx.lineWidth = stroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Apply brush-specific effects
        if (stroke.brush === 'glow') {
          ctx.shadowColor = stroke.color;
          ctx.shadowBlur = 15;
        } else if (stroke.brush === 'crayon') {
          ctx.globalAlpha = 0.85;
        } else {
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 1;
        }

        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      });
    }, [backgroundColor]);

    useEffect(() => {
      redrawCanvas(strokes);
    }, [strokes, redrawCanvas]);

    const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      
      if ('touches' in e) {
        return {
          x: e.touches[0].clientX - rect.left,
          y: e.touches[0].clientY - rect.top,
        };
      }
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      const coords = getCoordinates(e);
      setIsDrawing(true);
      setRedoStack([]); // Clear redo stack on new stroke
      setCurrentStroke({
        points: [coords],
        color,
        width: brushConfig.strokeWidth,
        brush,
      });
    };

    const draw = (e: React.MouseEvent | React.TouchEvent) => {
      if (!isDrawing || !currentStroke) return;
      e.preventDefault();
      const coords = getCoordinates(e);
      const newStroke = {
        ...currentStroke,
        points: [...currentStroke.points, coords],
      };
      setCurrentStroke(newStroke);

      // Draw current stroke
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.beginPath();
      ctx.strokeStyle = brush === 'eraser' ? backgroundColor : color;
      ctx.lineWidth = brushConfig.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (brush === 'glow') {
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
      } else if (brush === 'crayon') {
        ctx.globalAlpha = 0.85;
      }

      const points = newStroke.points;
      if (points.length >= 2) {
        ctx.moveTo(points[points.length - 2].x, points[points.length - 2].y);
        ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    const endDrawing = () => {
      if (isDrawing && currentStroke && currentStroke.points.length > 1) {
        setStrokes([...strokes, currentStroke]);
        onDrawEnd?.();
      }
      setIsDrawing(false);
      setCurrentStroke(null);
    };

    return (
      <View style={[styles.container, { backgroundColor }]}>
        {overlayImage && (
          <img
            src={`data:image/png;base64,${overlayImage}`}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              opacity: overlayOpacity,
              pointerEvents: 'none',
              zIndex: 1,
            }}
            alt="overlay"
          />
        )}
        <canvas
          ref={canvasRef}
          width={SCREEN_WIDTH - 16}
          height={400}
          style={{
            backgroundColor,
            touchAction: 'none',
            cursor: 'crosshair',
            zIndex: 2,
          }}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={endDrawing}
          onMouseLeave={endDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={endDrawing}
        />
      </View>
    );
  }
);

// Native Canvas Implementation using PanResponder
const NativeCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>(
  ({ color, brush, overlayImage, overlayOpacity = 0.3, backgroundColor = '#FFFFFF', onDrawEnd }, ref) => {
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
    const [redoStack, setRedoStack] = useState<Stroke[]>([]);
    const brushConfig = getBrushConfig(brush);

    useImperativeHandle(ref, () => ({
      clear: () => {
        setStrokes([]);
        setRedoStack([]);
      },
      undo: () => {
        if (strokes.length > 0) {
          const newStrokes = [...strokes];
          const lastStroke = newStrokes.pop()!;
          setRedoStack([...redoStack, lastStroke]);
          setStrokes(newStrokes);
        }
      },
      redo: () => {
        if (redoStack.length > 0) {
          const newRedoStack = [...redoStack];
          const strokeToRedo = newRedoStack.pop()!;
          setStrokes([...strokes, strokeToRedo]);
          setRedoStack(newRedoStack);
        }
      },
      getData: async () => {
        // For native, we'd need to use a different approach
        return '';
      },
    }));

    const panResponder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        const { locationX, locationY } = evt.nativeEvent;
        setRedoStack([]);
        setCurrentStroke({
          points: [{ x: locationX, y: locationY }],
          color,
          width: brushConfig.strokeWidth,
          brush,
        });
      },
      onPanResponderMove: (evt) => {
        if (!currentStroke) return;
        const { locationX, locationY } = evt.nativeEvent;
        setCurrentStroke({
          ...currentStroke,
          points: [...currentStroke.points, { x: locationX, y: locationY }],
        });
      },
      onPanResponderRelease: () => {
        if (currentStroke && currentStroke.points.length > 1) {
          setStrokes([...strokes, currentStroke]);
          onDrawEnd?.();
        }
        setCurrentStroke(null);
      },
    });

    const renderStrokes = () => {
      const allStrokes = currentStroke ? [...strokes, currentStroke] : strokes;
      return allStrokes.map((stroke, strokeIndex) => {
        if (stroke.points.length < 2) return null;
        return stroke.points.slice(1).map((point, index) => {
          const prevPoint = stroke.points[index];
          const strokeColor = stroke.brush === 'eraser' ? backgroundColor : stroke.color;
          return (
            <View
              key={`${strokeIndex}-${index}`}
              style={{
                position: 'absolute',
                left: Math.min(prevPoint.x, point.x),
                top: Math.min(prevPoint.y, point.y),
                width: Math.abs(point.x - prevPoint.x) || stroke.width,
                height: Math.abs(point.y - prevPoint.y) || stroke.width,
                backgroundColor: strokeColor,
                borderRadius: stroke.width / 2,
                opacity: stroke.brush === 'glow' ? 0.6 : stroke.brush === 'crayon' ? 0.85 : 1,
              }}
            />
          );
        });
      });
    };

    return (
      <View style={[styles.container, { backgroundColor }]}>
        {overlayImage && (
          <Image
            source={{ uri: `data:image/png;base64,${overlayImage}` }}
            style={[styles.overlayImage, { opacity: overlayOpacity }]}
            resizeMode="contain"
          />
        )}
        <View
          style={styles.canvasWrapper}
          {...panResponder.panHandlers}
        >
          {renderStrokes()}
        </View>
      </View>
    );
  }
);

// Export the appropriate component based on platform
export const DrawingCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>((props, ref) => {
  if (Platform.OS === 'web') {
    return <WebCanvas ref={ref} {...props} />;
  }
  return <NativeCanvas ref={ref} {...props} />;
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    position: 'relative',
  },
  overlayImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 1,
  },
  canvasWrapper: {
    flex: 1,
    zIndex: 2,
  },
});
