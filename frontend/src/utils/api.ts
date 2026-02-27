import axios from 'axios';
import { Platform } from 'react-native';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

const api = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authAPI = {
  exchangeSession: async (sessionId: string) => {
    const response = await api.post('/auth/session', { session_id: sessionId });
    return response.data;
  },
  
  getMe: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },
  
  logout: async () => {
    const response = await api.post('/auth/logout');
    return response.data;
  },
};

export const tutorialAPI = {
  getAll: async () => {
    const response = await api.get('/tutorials');
    return response.data;
  },
  
  getById: async (id: string) => {
    const response = await api.get(`/tutorials/${id}`);
    return response.data;
  },
  
  create: async (data: { title: string; description?: string; is_free?: boolean; thumbnail_b64?: string }) => {
    const response = await api.post('/tutorials', data);
    return response.data;
  },
  
  addStep: async (tutorialId: string, step: { step_number: number; trace_image_b64?: string; reference_image_b64?: string }) => {
    const response = await api.post(`/tutorials/${tutorialId}/steps`, step);
    return response.data;
  },
  
  delete: async (tutorialId: string) => {
    const response = await api.delete(`/tutorials/${tutorialId}`);
    return response.data;
  },
  
  seedLizard: async () => {
    const response = await api.post('/seed-lizard-tutorial');
    return response.data;
  },
};

export const drawingAPI = {
  save: async (imageB64: string, tutorialId?: string) => {
    const response = await api.post('/drawings', { image_b64: imageB64, tutorial_id: tutorialId });
    return response.data;
  },
  
  getMyDrawings: async () => {
    const response = await api.get('/drawings');
    return response.data;
  },
};

export default api;
