import { create } from 'zustand';

interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
}

interface Tutorial {
  tutorial_id: string;
  title: string;
  description?: string;
  is_free: boolean;
  thumbnail_b64?: string;
  step_count?: number;
  steps?: TutorialStep[];
}

interface TutorialStep {
  step_number: number;
  trace_image_b64?: string;
  reference_image_b64?: string;
}

interface AppState {
  // Auth
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  
  // Current state
  currentTutorial: Tutorial | null;
  currentMode: 'free' | 'trace' | 'look' | null;
  currentStep: number;
  
  // Actions
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setCurrentTutorial: (tutorial: Tutorial | null) => void;
  setCurrentMode: (mode: 'free' | 'trace' | 'look' | null) => void;
  setCurrentStep: (step: number) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Initial state
  user: null,
  isAuthenticated: false,
  isLoading: true,
  currentTutorial: null,
  currentMode: null,
  currentStep: 1,
  
  // Actions
  setUser: (user) => set({ 
    user, 
    isAuthenticated: !!user, 
    isLoading: false 
  }),
  
  setLoading: (isLoading) => set({ isLoading }),
  
  setCurrentTutorial: (currentTutorial) => set({ 
    currentTutorial, 
    currentStep: 1 
  }),
  
  setCurrentMode: (currentMode) => set({ currentMode }),
  
  setCurrentStep: (currentStep) => set({ currentStep }),
  
  logout: () => set({ 
    user: null, 
    isAuthenticated: false 
  }),
}));
