import { create } from 'zustand';
import { User } from '../types';
import { provisionManagedUser } from '../services/api';
import { authClient } from '../services/neonAuth';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  setAuthenticatedUser: (user: User) => void;
  logout: () => Promise<void>;
  clearError: () => void;
}

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Authentication failed';

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
  initialize: async () => {
    set({ isLoading: true, error: null });
    try {
      const { data, error } = await authClient.getSession();
      if (error) {
        throw new Error(error.message);
      }
      if (!data?.user) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return;
      }

      const user = await provisionManagedUser(data.user.name || data.user.email, 'passenger');
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false,
        error: errorMessage(error),
      });
    }
  },
  setAuthenticatedUser: (user) =>
    set({ user, isAuthenticated: true, isLoading: false, error: null }),
  logout: async () => {
    const { error } = await authClient.signOut();
    if (error) {
      set({ error: error.message });
      throw new Error(error.message);
    }
    set({ user: null, isAuthenticated: false, error: null });
  },
  clearError: () => set({ error: null }),
}));
