// src/services/api.ts
import axios from 'axios';
import type { SealedLiveQuery } from '@neon/realtime/client';
import { authClient } from './neonAuth';
import { CarpoolRide, User } from '../types';

// Base URL for backend FastAPI server (can be overridden with VITE_API_URL)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Centralised error handling helper
const safeCall = async <T>(fn: () => Promise<any>): Promise<T> => {
  try {
    const response = await fn();
    return response.data as T;
  } catch (e: any) {
    const msg = e?.response?.data?.detail || e.message || 'API request failed';
    throw new Error(msg);
  }
};

const getAuthToken = async (): Promise<string> => {
  const { data, error } = await authClient.token();
  if (error) {
    throw new Error(error.message);
  }
  if (!data?.token) {
    throw new Error('Please sign in to continue');
  }
  return data.token;
};

const authenticatedConfig = async () => ({
  headers: { Authorization: `Bearer ${await getAuthToken()}` },
});

interface ApiUser {
  id: string;
  phone: string | null;
  email: string | null;
  role: User['role'];
  is_verified: boolean;
  profile: { full_name: string; avatar_url?: string | null } | null;
}

const toAppUser = (user: ApiUser): User => ({
  id: user.id,
  name: user.profile?.full_name || user.email || 'GOHOP user',
  email: user.email || '',
  phone: user.phone || undefined,
  role: user.role,
  avatar: user.profile?.avatar_url || undefined,
  verified: user.is_verified,
});

export const provisionManagedUser = async (
  name: string,
  role: 'passenger' | 'driver',
): Promise<User> => {
  const token = await getAuthToken();
  const user = await safeCall<ApiUser>(() =>
    api.post('/auth/neon/session', { name, role }, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  );
  return toAppUser(user);
};

// Admin endpoints
export const fetchAdminOverview = async () =>
  safeCall(async () => api.get('/admin/overview', await authenticatedConfig()));

// User endpoints
export const fetchUserHistory = async () =>
  safeCall(async () => api.get('/users/me/history', await authenticatedConfig()));

// Wallet endpoints
export const fetchWalletBalance = async () =>
  safeCall(async () => api.get('/wallet/balance', await authenticatedConfig()));

// Driver endpoints
export const fetchDriverEarnings = async () =>
  safeCall(async () => api.get('/drivers/earnings', await authenticatedConfig()));

// Carpool rides endpoint – uses the search route on the backend
export const fetchCarpoolRides = async (params?: any): Promise<CarpoolRide[]> =>
  safeCall<CarpoolRide[]>(() => api.get('/carpools/search', { params }));

// Ride estimation
export const estimateFare = async (payload: any) =>
  safeCall(() => api.post('/rides/estimate-fare', payload));

// Create ride request
export const requestRide = async (payload: any) =>
  safeCall(async () => api.post('/rides/request', payload, await authenticatedConfig()));

export interface LiveCarpoolRow {
  id: string;
  available_seats: number;
}

export const fetchCarpoolLiveQuery = async (params: {
  from_city?: string;
  to_city?: string;
}): Promise<SealedLiveQuery<LiveCarpoolRow>> => {
  const token = await getAuthToken();
  const response = await fetch(
    `${import.meta.env.VITE_REALTIME_API_URL}/api/v1/carpools/live`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
    },
  );
  if (!response.ok) {
    let detail: string | undefined;
    try {
      const body: { detail?: string } = await response.json();
      detail = body.detail;
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
    }
    throw new Error(detail || `Realtime query request failed (${response.status})`);
  }
  return response.json() as Promise<SealedLiveQuery<LiveCarpoolRow>>;
};

// Add other API helpers as needed
