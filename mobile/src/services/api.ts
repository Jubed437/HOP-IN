import axios from 'axios';
import { Platform } from 'react-native';
import {
  AdminOverviewData,
  CarpoolAmenity,
  CarpoolRide,
  DriverEarningsSummary,
  HistoryTrip,
  UserRole,
} from '../types';
import { MOCK_CARPOOL_RIDES } from './mockData';

// Android emulator maps 10.0.2.2 to host machine localhost; iOS simulator uses localhost.
// Override via EXPO_PUBLIC_API_BASE_URL when running on a physical device over LAN.
const getDefaultBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl) return envUrl;
  if (Platform.OS === 'android') {
    // Android emulator: 10.0.2.2 maps to host machine localhost
    // Physical Android device: needs LAN IP — set EXPO_PUBLIC_API_BASE_URL in .env
    return 'http://10.0.2.2:8000/api/v1';
  }
  // iOS simulator uses localhost directly
  return 'http://localhost:8000/api/v1';
};

export const api = axios.create({
  baseURL: getDefaultBaseUrl(),
  timeout: 6000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

const safeCall = async <T>(fn: () => Promise<{ data: T }>, fallback?: T): Promise<T> => {
  try {
    const response = await fn();
    return response.data;
  } catch (e: unknown) {
    if (fallback !== undefined) {
      return fallback;
    }
    const err = e as { response?: { data?: { detail?: string } }; message?: string };
    const msg = err?.response?.data?.detail || err?.message || 'API request failed';
    throw new Error(msg);
  }
};

// Normalize backend carpool schema (snake_case) to mobile UI shape (camelCase)
const normalizeCarpool = (raw: Record<string, any>): CarpoolRide => {
  if (raw.origin && raw.destination) {
    return raw as CarpoolRide;
  }
  const amenitiesRaw = Array.isArray(raw.amenities)
    ? raw.amenities
    : typeof raw.amenities === 'string'
      ? raw.amenities.split(',').map((s: string) => s.trim())
      : ['ac'];

  return {
    id: String(raw.id),
    driverId: String(raw.driver_id || 'drv_01'),
    driverName: raw.driver_name || 'Verified Driver',
    driverAvatar:
      raw.driver_avatar ||
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
    driverRating: Number(raw.driver_rating ?? 4.9),
    driverTotalRides: Number(raw.driver_total_rides ?? 25),
    carModel: raw.car_model || 'Honda City (Silver)',
    carPlateNumber: raw.car_plate_number || 'KA 03 MN 4591',
    origin: {
      address: raw.origin_address || 'City Hub',
      city: raw.origin_city || 'Bengaluru',
    },
    destination: {
      address: raw.destination_address || 'Central Stand',
      city: raw.destination_city || 'Mysuru',
    },
    departureTime: raw.departure_time
      ? new Date(raw.departure_time).toLocaleString('en-IN', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Today, 05:30 PM',
    estimatedArrival: raw.estimated_arrival
      ? new Date(raw.estimated_arrival).toLocaleString('en-IN', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : 'Later Today',
    availableSeats: Number(raw.available_seats ?? 3),
    totalSeats: Number(raw.total_seats ?? 4),
    pricePerSeat: Number(raw.price_per_seat ?? 420),
    amenities: amenitiesRaw as CarpoolAmenity[],
    instantBooking: Boolean(raw.instant_booking ?? true),
  };
};

// Auth endpoints
export const sendOtp = async (phone: string) =>
  safeCall(() => api.post('/auth/otp/send', { phone }));

export const verifyOtp = async (phone: string, otp: string) =>
  safeCall(() => api.post('/auth/otp/verify', { phone, otp }));

export const demoLogin = async (role: UserRole) =>
  safeCall(() => api.post('/auth/demo-login', { role }));

// Admin endpoints
export const fetchAdminOverview = async (): Promise<AdminOverviewData> =>
  safeCall(() => api.get('/admin/overview'));

// User endpoints
export const fetchUserHistory = async (): Promise<HistoryTrip[]> =>
  safeCall(() => api.get('/users/me/history'));

// Wallet endpoints
export const fetchWalletBalance = async () =>
  safeCall(() => api.get('/wallet/balance'), { balance: 500, currency: 'INR' });

export const requestInstantPayout = async (amount: number, upiId: string) =>
  safeCall(
    () => api.post('/wallet/payout', { amount, upi_id: upiId }),
    {
      id: `pay_${Date.now()}`,
      amount,
      upi_id: upiId,
      status: 'processed',
      reference_no: `UPI${Math.floor(10000000 + Math.random() * 89999999)}`,
    }
  );

// Driver endpoints
export const updateDriverDuty = async (isOnline: boolean, lat?: number, lng?: number) =>
  safeCall(() => api.patch('/drivers/duty', { is_online: isOnline, lat, lng }));

export const fetchDriverEarnings = async (): Promise<DriverEarningsSummary> =>
  safeCall(() => api.get('/drivers/earnings'));

// Carpool endpoints
export const fetchCarpoolRides = async (params?: {
  from_city?: string;
  to_city?: string;
  seats?: number;
  instant_only?: boolean;
}): Promise<CarpoolRide[]> => {
  const response = await api.get('/carpools/search', { params });
  const list = Array.isArray(response.data) ? response.data : [];
  return list.map(normalizeCarpool);
};

export const publishCarpoolRide = async (payload: {
  origin_city: string;
  origin_address: string;
  destination_city: string;
  destination_address: string;
  departure_time: string;
  total_seats: number;
  price_per_seat: number;
  instant_booking?: boolean;
}) => {
  const response = await api.post('/carpools/publish', payload);
  return normalizeCarpool(response.data);
};

export const bookCarpoolSeat = async (carpoolId: string, seatsCount = 1) =>
  safeCall(() => api.post(`/carpools/${carpoolId}/book`, { seats_count: seatsCount }));

// Ride endpoints
export const estimateFare = async (payload: {
  pickup: { address: string; lat: number; lng: number; city?: string };
  dropoff: { address: string; lat: number; lng: number; city?: string };
}) => safeCall(() => api.post('/rides/estimate-fare', payload));

export const requestRide = async (payload: {
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_address: string;
  dropoff_lat: number;
  dropoff_lng: number;
  vehicle_type: string;
}) => safeCall(() => api.post('/rides/request', payload));

export const cancelRideApi = async (rideId: string) =>
  safeCall(() => api.post(`/rides/${rideId}/cancel`));
