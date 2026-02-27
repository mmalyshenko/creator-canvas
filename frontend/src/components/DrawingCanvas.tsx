import React, { useRef, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, Image, Dimensions, Platform } from 'react-native';
import SignatureCanvas from 'react-native-signature-canvas';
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

export const DrawingCanvas = forwardRef<DrawingCanvasRef, DrawingCanvasProps>((
  { color, brush, overlayImage, overlayOpacity = 0.3, backgroundColor = '#FFFFFF', onDrawEnd },
  ref
) => {
  const signatureRef = useRef<SignatureCanvas>(null);
  const [canvasReady, setCanvasReady] = useState(false);

  const brushConfig = getBrushConfig(brush);
  const isEraser = brush === 'eraser';
  const penColor = isEraser ? backgroundColor : color;
  const strokeWidth = brushConfig.strokeWidth;

  useImperativeHandle(ref, () => ({
    clear: () => {
      signatureRef.current?.clearSignature();
    },
    undo: () => {
      signatureRef.current?.undo();
    },
    redo: () => {
      signatureRef.current?.redo();
    },
    getData: async () => {
      return new Promise((resolve) => {
        signatureRef.current?.readSignature();
        // The data will come through onOK callback
        // For now, return empty - we'll handle via onOK
        resolve('');
      });
    },
  }));

  const handleOK = (signature: string) => {
    // Called when readSignature completes
    console.log('Drawing saved');
  };

  const handleEmpty = () => {
    console.log('Canvas is empty');
  };

  const handleEnd = () => {
    onDrawEnd?.();
  };

  // Custom style for the canvas
  const webStyle = `.m-signature-pad { box-shadow: none; border: none; background-color: ${backgroundColor}; }
    .m-signature-pad--body { border: none; background-color: ${backgroundColor}; }
    .m-signature-pad--footer { display: none; }
    canvas { background-color: ${backgroundColor}; }`;

  return (
    <View style={[styles.container, { backgroundColor }]}>
      {/* Overlay Image for Trace Mode */}
      {overlayImage && (
        <Image
          source={{ uri: `data:image/png;base64,${overlayImage}` }}
          style={[styles.overlayImage, { opacity: overlayOpacity }]}
          resizeMode="contain"
        />
      )}
      
      {/* Drawing Canvas */}
      <View style={styles.canvasWrapper}>
        <SignatureCanvas
          ref={signatureRef}
          onOK={handleOK}
          onEmpty={handleEmpty}
          onEnd={handleEnd}
          penColor={penColor}
          minWidth={strokeWidth * 0.5}
          maxWidth={strokeWidth}
          webStyle={webStyle}
          backgroundColor="transparent"
          dotSize={strokeWidth * 0.8}
          trimWhitespace={false}
          style={styles.canvas}
        />
      </View>
    </View>
  );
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
    pointerEvents: 'none',
  },
  canvasWrapper: {
    flex: 1,
    zIndex: 2,
  },
  canvas: {
    flex: 1,
  },
});
