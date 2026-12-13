import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthSessionResponse, User, UserRole } from '../types';
import { demoLogin, registerTokenProvider, setAuthToken } from '../services/api';
import { useCarpoolStore } from './useCarpoolStore';
import { useRideStore } from './useRideStore';

interface AuthState {
  user: User | null;
  role: UserRole;
  token: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  setHasHydrated: (hydrated: boolean) => void;
  setSession: (session: AuthSessionResponse) => void;
  loginWithBackend: (role: UserRole) => Promise<void>;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      role: 'passenger',
      token: null,
      isAuthenticated: false,
      hasHydrated: false,
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),
      setSession: (session) => {
        const apiUser = session.user;
        useCarpoolStore.getState().clearUserData();
        useRideStore.getState().resetRide();
        const user: User = {
          id: apiUser.id,
          name: apiUser.profile?.full_name || '',
          email: apiUser.email || '',
          phone: apiUser.phone || '',
          role: apiUser.role,
          rating: apiUser.profile?.rating,
          totalRides: apiUser.profile?.total_rides,
          verified: apiUser.is_verified,
        };
        setAuthToken(session.access_token);
        set({
          user,
          role: apiUser.role,
          token: session.access_token,
          isAuthenticated: true,
        });
      },
      loginWithBackend: async (role: UserRole) => {
        const session = await demoLogin(role);
        get().setSession(session);
      },
      logout: () => {
        setAuthToken(null);
        useCarpoolStore.getState().clearUserData();
        useRideStore.getState().resetRide();
        set({ user: null, token: null, role: 'passenger', isAuthenticated: false });
      },
    }),
    {
      name: 'gohop-auth-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        user: state.user,
        role: state.role,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
      onRehydrateStorage: () => (state) => {
        setAuthToken(state?.token ?? null);
        state?.setHasHydrated(true);
      },
    }
  )
);

registerTokenProvider(() => useAuthStore.getState().token);
