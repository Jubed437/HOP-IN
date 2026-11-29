import { create } from 'zustand';
import { User, UserRole } from '../types';
import { demoLogin, setAuthToken } from '../services/api';

interface AuthState {
  user: User | null;
  role: UserRole;
  token: string | null;
  isAuthenticated: boolean;
  loginWithBackend: (role: UserRole) => Promise<void>;
  logout: () => void;
  updateUser: (data: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  role: 'passenger',
  token: null,
  isAuthenticated: false,
  loginWithBackend: async (role: UserRole) => {
    const res: any = await demoLogin(role);
    if (!res?.access_token) throw new Error('Login failed: no token returned');
    setAuthToken(res.access_token);
    set({
      role,
      token: res.access_token,
      user: {
        id: res.user?.id,
        name: res.user?.profile?.full_name || role,
        email: res.user?.email || '',
        phone: res.user?.phone || '',
        role,
        verified: res.user?.is_verified ?? false,
      },
      isAuthenticated: true,
    });
  },
  logout: () => {
    setAuthToken(null);
    set({ user: null, token: null, role: 'passenger', isAuthenticated: false });
  },
  updateUser: (data) => {
    set((state) => ({ user: state.user ? { ...state.user, ...data } : null }));
  },
}));
