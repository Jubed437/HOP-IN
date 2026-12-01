import axios from 'axios';
import { Platform } from 'react-native';
import {
  AdminOverviewData,
  AuthSessionResponse,
  OtpSendResponse,
  CarpoolAmenity,
  CarpoolRide,
  DriverEarningsSummary,
  FareEstimate,
  GeocodedLocation,
  HistoryTrip,
  PayoutResponse,
  RegisterUserRequest,
  RideResponse,
  UserRole,
  WalletBalance,
} from '../types';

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
  timeout: 20000,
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

interface ApiValidationIssue {
  loc?: Array<string | number>;
  msg?: string;
}

interface ApiErrorBody {
  detail?: string | ApiValidationIssue[];
}

const getApiErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail.map((issue) => issue.msg || 'Invalid request').join('. ');
    }
    return error.message || 'API request failed';
  }
  return error instanceof Error ? error.message : 'API request failed';
};

const safeCall = async <T>(fn: () => Promise<{ data: T }>): Promise<T> => {
  try {
    const response = await fn();
    return response.data;
  } catch (e: unknown) {
    throw new Error(getApiErrorMessage(e));
  }
};

// Normalize backend carpool schema (snake_case) to mobile UI shape (camelCase)
const requiredString = (raw: Record<string, unknown>, key: string): string => {
  const value = raw[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`The server returned a carpool without ${key}.`);
  }
  return value;
};

const requiredNumber = (raw: Record<string, unknown>, key: string): number => {
  const value = raw[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`The server returned a carpool with an invalid ${key}.`);
  }
  return value;
};

const requiredBoolean = (raw: Record<string, unknown>, key: string): boolean => {
  const value = raw[key];
  if (typeof value !== 'boolean') {
    throw new Error(`The server returned a carpool without ${key}.`);
  }
  return value;
};

const formatApiDate = (value: unknown, key: string): string => {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error(`The server returned a carpool with an invalid ${key}.`);
  }
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const normalizeCarpool = (raw: Record<string, unknown>): CarpoolRide => {
  const amenitiesRaw = Array.isArray(raw.amenities)
    ? raw.amenities
    : typeof raw.amenities === 'string'
      ? raw.amenities.split(',').map((s: string) => s.trim())
      : [];

  return {
    id: requiredString(raw, 'id'),
    driverId: requiredString(raw, 'driver_id'),
    driverName: typeof raw.driver_name === 'string' ? raw.driver_name : null,
    driverAvatar: typeof raw.driver_avatar === 'string' ? raw.driver_avatar : null,
    driverRating: typeof raw.driver_rating === 'number' ? raw.driver_rating : null,
    driverTotalRides:
      typeof raw.driver_total_rides === 'number' ? raw.driver_total_rides : null,
    driverVerificationStatus:
      typeof raw.driver_verification_status === 'string'
        ? raw.driver_verification_status
        : null,
    carModel: typeof raw.car_model === 'string' ? raw.car_model : null,
    carPlateNumber: typeof raw.car_plate_number === 'string' ? raw.car_plate_number : null,
    origin: {
      address: requiredString(raw, 'origin_address'),
      city: requiredString(raw, 'origin_city'),
    },
    destination: {
      address: requiredString(raw, 'destination_address'),
      city: requiredString(raw, 'destination_city'),
    },
    departureTime: formatApiDate(raw.departure_time, 'departure_time'),
    estimatedArrival:
      typeof raw.estimated_arrival === 'string'
        ? formatApiDate(raw.estimated_arrival, 'estimated_arrival')
      : null,
    availableSeats: requiredNumber(raw, 'available_seats'),
    totalSeats: requiredNumber(raw, 'total_seats'),
    pricePerSeat: requiredNumber(raw, 'price_per_seat'),
    amenities: amenitiesRaw as CarpoolAmenity[],
    instantBooking: requiredBoolean(raw, 'instant_booking'),
  };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Auth endpoints
export const sendOtp = async (phone: string): Promise<OtpSendResponse> =>
  safeCall(() => api.post<OtpSendResponse>('/auth/otp/send', { phone }));

export const verifyOtp = async (phone: string, otp: string): Promise<AuthSessionResponse> =>
  safeCall(() => api.post<AuthSessionResponse>('/auth/otp/verify', { phone, otp }));

export const demoLogin = async (role: UserRole): Promise<AuthSessionResponse> =>
  safeCall(() => api.post<AuthSessionResponse>('/auth/demo-login', { role }));

export const registerUser = async (
  payload: RegisterUserRequest
): Promise<AuthSessionResponse> =>
  safeCall(() => api.post<AuthSessionResponse>('/auth/register', payload));

// Admin endpoints
export const fetchAdminOverview = async (): Promise<AdminOverviewData> =>
  safeCall(() => api.get<AdminOverviewData>('/admin/overview'));

// User endpoints
export const fetchUserHistory = async (): Promise<HistoryTrip[]> =>
  safeCall(() => api.get<HistoryTrip[]>('/users/me/history'));

// Wallet endpoints
export const fetchWalletBalance = async (): Promise<WalletBalance> =>
  safeCall(() => api.get<WalletBalance>('/wallet/balance'));

export const requestInstantPayout = async (
  amount: number,
  upiId: string
): Promise<PayoutResponse> =>
  safeCall(() => api.post<PayoutResponse>('/wallet/payout', { amount, upi_id: upiId }));

// Driver endpoints
export const updateDriverDuty = async (isOnline: boolean, lat?: number, lng?: number) =>
  safeCall(() =>
    api.patch<{ driver_id: string; is_online: boolean }>('/drivers/duty', {
      is_online: isOnline,
      lat,
      lng,
    })
  );

export const fetchDriverEarnings = async (): Promise<DriverEarningsSummary> =>
  safeCall(() => api.get<DriverEarningsSummary>('/drivers/earnings'));

// Carpool endpoints
export const fetchCarpoolRides = async (params?: {
  from_city?: string;
  to_city?: string;
  seats?: number;
  instant_only?: boolean;
}): Promise<CarpoolRide[]> => {
  const list = await safeCall(() => api.get<unknown[]>('/carpools/search', { params }));
  if (!Array.isArray(list)) {
    throw new Error('The server returned an invalid carpool list.');
  }
  return list.map((item) => {
    if (!isRecord(item)) {
      throw new Error('The server returned an invalid carpool item.');
    }
    return normalizeCarpool(item);
  });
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
}): Promise<CarpoolRide> =>
  safeCall(() => api.post<Record<string, unknown>>('/carpools/publish', payload))
    .then(normalizeCarpool);

export const bookCarpoolSeat = async (carpoolId: string, seatsCount = 1) =>
  safeCall(() => api.post(`/carpools/${carpoolId}/book`, { seats_count: seatsCount }));

// Ride endpoints
export const estimateFare = async (payload: {
  pickup: { address: string; lat: number; lng: number; city?: string };
  dropoff: { address: string; lat: number; lng: number; city?: string };
}): Promise<FareEstimate[]> =>
  safeCall(() => api.post<FareEstimate[]>('/rides/estimate-fare', payload));

export const geocodeAddress = async (address: string): Promise<GeocodedLocation> =>
  safeCall(() =>
    api.post<GeocodedLocation>('/locations/geocode', { address }, { timeout: 12000 })
  );

export const requestRide = async (payload: {
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  dropoff_address: string;
  dropoff_lat: number;
  dropoff_lng: number;
  vehicle_type: string;
}): Promise<RideResponse> =>
  safeCall(() => api.post<RideResponse>('/rides/request', payload));

export const cancelRideApi = async (rideId: string) =>
  safeCall(() => api.post(`/rides/${rideId}/cancel`));
