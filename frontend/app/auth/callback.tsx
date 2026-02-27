import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { authAPI } from '../../src/utils/api';
import { useAppStore } from '../../src/store/appStore';

export default function AuthCallback() {
  const router = useRouter();
  const { setUser } = useAppStore();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        if (Platform.OS === 'web') {
          // Extract session_id from URL hash
          const hash = window.location.hash;
          const sessionIdMatch = hash.match(/session_id=([^&]+)/);
          
          if (sessionIdMatch) {
            const sessionId = sessionIdMatch[1];
            
            // Exchange session_id for session_token
            const userData = await authAPI.exchangeSession(sessionId);
            setUser(userData);
            
            // Clear the hash and redirect to parent tab
            window.history.replaceState(null, '', window.location.pathname);
            router.replace('/(tabs)/parent');
          } else {
            // No session_id, redirect to home
            router.replace('/(tabs)');
          }
        } else {
          // Mobile - handled differently
          router.replace('/(tabs)');
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        router.replace('/(tabs)');
      }
    };

    processAuth();
  }, []);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color="#4A90D9" />
      <Text style={styles.text}>Signing you in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  text: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
});
