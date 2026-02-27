import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAppStore } from '../src/store/appStore';
import { authAPI } from '../src/utils/api';

export default function RootLayout() {
  const { setUser, setLoading } = useAppStore();

  useEffect(() => {
    // Check if returning from OAuth callback
    if (typeof window !== 'undefined' && window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }
    
    // Check auth status
    const checkAuth = async () => {
      try {
        const user = await authAPI.getMe();
        setUser(user);
      } catch (error) {
        setUser(null);
      }
    };
    checkAuth();
  }, []);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="auth/login" options={{ headerShown: false, presentation: 'modal' }} />
      </Stack>
    </>
  );
}
