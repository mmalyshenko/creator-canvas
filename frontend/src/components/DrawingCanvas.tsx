import React, { useRef, useState, useCallback, forwardRef, useImperativeHandle, useEffect } from 'react';
import { View, StyleSheet, Image, Platform, PanResponder, LayoutChangeEvent } from 'react-native';
import { BrushType, getBrushConfig } from './BrushSelector';

interface DrawingCanvasProps {
  color: string;
  brush: BrushType;
  overlayImage?: string;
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
    const containerRef = useRef<HTMLDivElement>(null);
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
    const [redoStack, setRedoStack] = useState<Stroke[]>([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [canvasSize, setCanvasSize] = useState({ width: 350, height: 400 });
    const brushConfig = getBrushConfig(brush);

    // Update canvas size when container resizes
    useEffect(() => {
      const updateSize = () => {
        if (containerRef.current) {
          const rect = containerRef.current.getBoundingClientRect();
          setCanvasSize({ 
            width: Math.floor(rect.width), 
            height: Math.floor(rect.height) 
          });
        }
      };
      
      updateSize();
      window.addEventListener('resize', updateSize);
      return () => window.removeEventListener('resize', updateSize);
    }, []);

    // Redraw when size changes
    useEffect(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = canvasSize.width;
        canvas.height = canvasSize.height;
        redrawCanvas(strokes);
      }
    }, [canvasSize]);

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

      // Clear canvas with background color
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Draw each stroke
      strokesToDraw.forEach((stroke) => {
        if (stroke.points.length < 2) return;
        
        ctx.save();
        ctx.beginPath();
        ctx.strokeStyle = stroke.brush === 'eraser' ? backgroundColor : stroke.color;
        ctx.lineWidth = stroke.brush === 'eraser' ? stroke.width * 2 : stroke.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (stroke.brush === 'glow') {
          ctx.shadowColor = stroke.color;
          ctx.shadowBlur = 15;
          ctx.globalAlpha = 0.7;
        } else if (stroke.brush === 'crayon') {
          ctx.globalAlpha = 0.85;
        }

        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
        ctx.restore();
      });
    }, [backgroundColor]);

    useEffect(() => {
      redrawCanvas(strokes);
    }, [strokes, redrawCanvas]);

    const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      
      if ('touches' in e && e.touches.length > 0) {
        return {
          x: e.touches[0].clientX - rect.left,
          y: e.touches[0].clientY - rect.top,
        };
      }
      if ('clientX' in e) {
        return {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        };
      }
      return { x: 0, y: 0 };
    };

    const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
      e.preventDefault();
      const coords = getCoordinates(e);
      setIsDrawing(true);
      setRedoStack([]);
      const newStroke: Stroke = {
        points: [coords],
        color,
        width: brushConfig.strokeWidth,
        brush,
      };
      setCurrentStroke(newStroke);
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

      // Live draw
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = brush === 'eraser' ? backgroundColor : color;
      ctx.lineWidth = brush === 'eraser' ? brushConfig.strokeWidth * 2 : brushConfig.strokeWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (brush === 'glow') {
        ctx.shadowColor = color;
        ctx.shadowBlur = 15;
        ctx.globalAlpha = 0.7;
      } else if (brush === 'crayon') {
        ctx.globalAlpha = 0.85;
      }

      const points = newStroke.points;
      if (points.length >= 2) {
        ctx.moveTo(points[points.length - 2].x, points[points.length - 2].y);
        ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
        ctx.stroke();
      }
      ctx.restore();
    };

    const endDrawing = () => {
      if (isDrawing && currentStroke && currentStroke.points.length > 1) {
        setStrokes(prev => [...prev, currentStroke]);
        onDrawEnd?.();
      }
      setIsDrawing(false);
      setCurrentStroke(null);
    };

    return (
      <div 
        ref={containerRef}
        style={{
          flex: 1,
          width: '100%',
          height: '100%',
          position: 'relative',
          backgroundColor,
          overflow: 'hidden',
        }}
      >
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
          width={canvasSize.width}
          height={canvasSize.height}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            backgroundColor: 'transparent',
            touchAction: 'none',
            cursor: brush === 'eraser' ? 'cell' : 'crosshair',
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
      </div>
    );
  }
);

// Native Canvas Implementation using SVG-like approach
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
        setCurrentStroke(null);
      },
      undo: () => {
        if (strokes.length > 0) {
          const newStrokes = [...strokes];
          const lastStroke = newStrokes.pop()!;
          setRedoStack(prev => [...prev, lastStroke]);
          setStrokes(newStrokes);
        }
      },
      redo: () => {
        if (redoStack.length > 0) {
          const newRedoStack = [...redoStack];
          const strokeToRedo = newRedoStack.pop()!;
          setStrokes(prev => [...prev, strokeToRedo]);
          setRedoStack(newRedoStack);
        }
      },
      getData: async () => {
        return '';
      },
    }));

    const panResponder = useRef(
      PanResponder.create({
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
          const { locationX, locationY } = evt.nativeEvent;
          setCurrentStroke(prev => {
            if (!prev) return null;
            return {
              ...prev,
              points: [...prev.points, { x: locationX, y: locationY }],
            };
          });
        },
        onPanResponderRelease: () => {
          setCurrentStroke(prev => {
            if (prev && prev.points.length > 1) {
              setStrokes(strokes => [...strokes, prev]);
              onDrawEnd?.();
            }
            return null;
          });
        },
      })
    ).current;

    const renderPath = (stroke: Stroke, index: number) => {
      if (stroke.points.length < 2) return null;
      
      const strokeColor = stroke.brush === 'eraser' ? backgroundColor : stroke.color;
      const strokeWidth = stroke.brush === 'eraser' ? stroke.width * 2 : stroke.width;
      const opacity = stroke.brush === 'glow' ? 0.7 : stroke.brush === 'crayon' ? 0.85 : 1;

      return stroke.points.slice(1).map((point, i) => {
        const prevPoint = stroke.points[i];
        const angle = Math.atan2(point.y - prevPoint.y, point.x - prevPoint.x);
        const distance = Math.sqrt(
          Math.pow(point.x - prevPoint.x, 2) + Math.pow(point.y - prevPoint.y, 2)
        );

        return (
          <View
            key={`${index}-${i}`}
            style={{
              position: 'absolute',
              left: prevPoint.x - strokeWidth / 2,
              top: prevPoint.y - strokeWidth / 2,
              width: Math.max(distance, strokeWidth),
              height: strokeWidth,
              backgroundColor: strokeColor,
              borderRadius: strokeWidth / 2,
              opacity,
              transform: [
                { rotate: `${angle}rad` },
                { translateX: distance / 2 - strokeWidth / 2 },
              ],
            }}
          />
        );
      });
    };

    const allStrokes = currentStroke ? [...strokes, currentStroke] : strokes;

    return (
      <View style={[styles.container, { backgroundColor }]}>
        {overlayImage && (
          <Image
            source={{ uri: `data:image/png;base64,${overlayImage}` }}
            style={[styles.overlayImage, { opacity: overlayOpacity }]}
            resizeMode="contain"
          />
        )}
        <View style={styles.canvasWrapper} {...panResponder.panHandlers}>
          {allStrokes.map((stroke, index) => renderPath(stroke, index))}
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
    width: '100%',
    height: '100%',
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
    overflow: 'hidden',
  },
});
