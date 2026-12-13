import axios from 'axios';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import {
  AdminOverviewData,
  AuthSessionResponse,
  OtpSendResponse,
  CarpoolAmenity,
  CarpoolNotification,
  DriverCarpool,
  DriverCarpoolBooking,
  CarpoolRide,
  DirectionsRoute,
  DriverEarningsSummary,
  DriverRideBoard,
  FareEstimate,
  GeocodedLocation,
  HistoryTrip,
  LatLng,
  PayoutResponse,
  PassengerCarpoolBooking,
  RegisterUserRequest,
  RideResponse,
  RideChatMessage,
  UserRole,
  WalletBalance,
} from '../types';

const getExpoDevelopmentHost = (): string | null => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (!hostUri) return null;
  try {
    return new URL(`http://${hostUri}`).hostname;
  } catch {
    return null;
  }
};

const getDefaultBaseUrl = (): string => {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (envUrl) return envUrl;
  const expoHost = getExpoDevelopmentHost();
  if (expoHost && expoHost !== 'localhost' && expoHost !== '127.0.0.1') {
    return `http://${expoHost}:8000/api/v1`;
  }
  if (Platform.OS === 'web' && expoHost) {
    return `http://${expoHost}:8000/api/v1`;
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000/api/v1';
  }
  return 'http://localhost:8000/api/v1';
};

export const api = axios.create({
  baseURL: getDefaultBaseUrl(),
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let tokenProvider: (() => string | null) | null = null;

export const registerTokenProvider = (getter: () => string | null) => {
  tokenProvider = getter;
};

api.interceptors.request.use((config) => {
  const token = tokenProvider?.();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const setAuthToken = (token: string | null) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

export const openAuthenticatedWebSocket = (path: string): WebSocket => {
  const token = tokenProvider?.();
  if (!token) {
    throw new Error('Sign in to receive live ride updates.');
  }
  if (!api.defaults.baseURL) {
    throw new Error('The GOHOP server URL is not configured.');
  }

  const url = new URL(path, api.defaults.baseURL);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  return new WebSocket(url.toString(), ['gohop-auth', token]);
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
    if (!error.response && error.code === 'ERR_NETWORK') {
      return `Cannot reach the GOHOP server at ${api.defaults.baseURL}. Connect your phone and computer to the same Wi-Fi and start the backend with --host 0.0.0.0.`;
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

export const fetchDriverCarpools = async (): Promise<DriverCarpool[]> => {
  const list = await safeCall(() => api.get<unknown[]>('/carpools/mine'));
  if (!Array.isArray(list)) {
    throw new Error('The server returned an invalid driver carpool list.');
  }
  return list.map((item) => {
    if (!isRecord(item) || !Array.isArray(item.bookings)) {
      throw new Error('The server returned an invalid driver carpool.');
    }

    const bookings: DriverCarpoolBooking[] = item.bookings.map((rawBooking) => {
      if (!isRecord(rawBooking)) {
        throw new Error('The server returned an invalid carpool booking.');
      }
      return {
        id: requiredString(rawBooking, 'id'),
        passengerId: requiredString(rawBooking, 'passenger_id'),
        passengerName:
          typeof rawBooking.passenger_name === 'string'
            ? rawBooking.passenger_name
            : 'Passenger',
        passengerPhone:
          typeof rawBooking.passenger_phone === 'string'
            ? rawBooking.passenger_phone
            : null,
        passengerAvatar:
          typeof rawBooking.passenger_avatar === 'string'
            ? rawBooking.passenger_avatar
            : null,
        passengerRating:
          typeof rawBooking.passenger_rating === 'number'
            ? rawBooking.passenger_rating
            : null,
        passengerTotalRides:
          typeof rawBooking.passenger_total_rides === 'number'
            ? rawBooking.passenger_total_rides
            : null,
        seatsBooked: requiredNumber(rawBooking, 'seats_booked'),
        totalPrice: requiredNumber(rawBooking, 'total_price'),
        bookingStatus: requiredString(rawBooking, 'booking_status'),
      };
    });

    return {
      ...normalizeCarpool(item),
      status: requiredString(item, 'status'),
      bookings,
    };
  });
};

export const fetchPassengerCarpoolBookings = async (): Promise<PassengerCarpoolBooking[]> => {
  const list = await safeCall(() => api.get<unknown[]>('/carpools/bookings/mine'));
  if (!Array.isArray(list)) {
    throw new Error('The server returned an invalid passenger carpool booking list.');
  }
  return list.map((item) => {
    if (!isRecord(item) || !isRecord(item.ride)) {
      throw new Error('The server returned an invalid passenger carpool booking.');
    }
    return {
      id: requiredString(item, 'id'),
      carpoolRideId: requiredString(item, 'carpool_ride_id'),
      passengerId: requiredString(item, 'passenger_id'),
      seatsBooked: requiredNumber(item, 'seats_booked'),
      totalPrice: requiredNumber(item, 'total_price'),
      bookingStatus: requiredString(item, 'booking_status'),
      createdAt: requiredString(item, 'created_at'),
      driverPhone: typeof item.driver_phone === 'string' ? item.driver_phone : null,
      ride: {
        ...normalizeCarpool(item.ride),
        status: requiredString(item.ride, 'status'),
      },
    };
  });
};

export const fetchCarpoolNotifications = async (): Promise<CarpoolNotification[]> => {
  const list = await safeCall(() => api.get<unknown[]>('/carpools/notifications'));
  if (!Array.isArray(list)) {
    throw new Error('The server returned an invalid carpool notification list.');
  }
  return list.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.id !== 'string' ||
      typeof item.title !== 'string' ||
      typeof item.message !== 'string' ||
      typeof item.type !== 'string' ||
      typeof item.is_read !== 'boolean' ||
      typeof item.created_at !== 'string'
    ) {
      throw new Error('The server returned an invalid carpool notification.');
    }
    return {
      id: item.id,
      title: item.title,
      message: item.message,
      type: item.type,
      is_read: item.is_read,
      created_at: item.created_at,
    };
  });
};

export const markCarpoolNotificationRead = async (notificationId: string): Promise<void> =>
  safeCall(() =>
    api.post(`/carpools/notifications/${encodeURIComponent(notificationId)}/read`)
  );

export const fetchCarpoolMessages = async (bookingId: string): Promise<RideChatMessage[]> =>
  safeCall(() =>
    api.get<RideChatMessage[]>(
      `/carpools/bookings/${encodeURIComponent(bookingId)}/messages`
    )
  );

export const sendCarpoolMessage = async (
  bookingId: string,
  messageText: string
): Promise<RideChatMessage> =>
  safeCall(() =>
    api.post<RideChatMessage>(
      `/carpools/bookings/${encodeURIComponent(bookingId)}/messages`,
      { message_text: messageText }
    )
  );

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

export const searchLocationSuggestions = async (
  query: string,
  near?: LatLng | null
): Promise<GeocodedLocation[]> => {
  const params: Record<string, string | number> = { q: query, limit: 6 };
  if (near && Number.isFinite(near.lat) && Number.isFinite(near.lng)) {
    params.lat = near.lat;
    params.lng = near.lng;
  }
  const response = await safeCall(() =>
    api.get<unknown[]>('/locations/autocomplete', {
      params,
      timeout: 10000,
    })
  );
  if (!Array.isArray(response)) {
    throw new Error('The server returned an invalid location suggestion list.');
  }
  return response.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.address !== 'string' ||
      typeof item.lat !== 'number' ||
      typeof item.lng !== 'number'
    ) {
      throw new Error('The server returned an invalid location suggestion.');
    }
    return {
      address: item.address,
      lat: item.lat,
      lng: item.lng,
      city: typeof item.city === 'string' ? item.city : null,
      postal_code: typeof item.postal_code === 'string' ? item.postal_code : null,
    };
  });
};

export const reverseGeocodeLocation = async (
  lat: number,
  lng: number
): Promise<GeocodedLocation> =>
  safeCall(() =>
    api.get<GeocodedLocation>('/locations/reverse', {
      params: { lat, lng },
      timeout: 10000,
    })
  );

export const fetchDirections = async (
  origin: LatLng,
  destination: LatLng,
  mode: 'driving' | 'bike' | 'auto' = 'driving'
): Promise<DirectionsRoute> =>
  safeCall(() =>
    api.post<DirectionsRoute>(
      '/locations/directions',
      { origin, destination, mode },
      { timeout: 12000 }
    )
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

export const fetchRide = async (rideId: string): Promise<RideResponse> =>
  safeCall(() => api.get<RideResponse>(`/rides/${encodeURIComponent(rideId)}`));

export const fetchDriverRideBoard = async (): Promise<DriverRideBoard> =>
  safeCall(() => api.get<DriverRideBoard>('/rides/driver/board'));

export const acceptRide = async (rideId: string): Promise<RideResponse> =>
  safeCall(() =>
    api.post<RideResponse>(`/rides/${encodeURIComponent(rideId)}/accept`)
  );

export const declineRide = async (rideId: string): Promise<void> =>
  safeCall(() => api.post<void>(`/rides/${encodeURIComponent(rideId)}/decline`));

export const arriveAtPickup = async (rideId: string): Promise<void> =>
  safeCall(() => api.post(`/rides/${encodeURIComponent(rideId)}/arrive`));

export const fetchPassengerStartPin = async (rideId: string): Promise<string> =>
  safeCall(() =>
    api.get<{ pin: string }>(`/rides/${encodeURIComponent(rideId)}/start-pin`)
  ).then((response) => response.pin);

export const startRide = async (rideId: string, otp: string): Promise<void> =>
  safeCall(() =>
    api.post(`/rides/${encodeURIComponent(rideId)}/start`, { otp })
  );

export const completeDriverRide = async (
  rideId: string
): Promise<{ status: string; final_fare: number; payment_status: string }> =>
  safeCall(() =>
    api.post(`/rides/${encodeURIComponent(rideId)}/complete`)
  );

export const collectRidePayment = async (rideId: string): Promise<void> =>
  safeCall(() =>
    api.post(`/rides/${encodeURIComponent(rideId)}/collect-payment`)
  );

export const rateRidePassenger = async (rideId: string, rating: number): Promise<void> =>
  safeCall(() =>
    api.post(`/rides/${encodeURIComponent(rideId)}/review`, { rating })
  );

export const fetchRideMessages = async (rideId: string): Promise<RideChatMessage[]> =>
  safeCall(() =>
    api.get<RideChatMessage[]>(`/rides/${encodeURIComponent(rideId)}/messages`)
  );

export const sendRideMessage = async (
  rideId: string,
  messageText: string
): Promise<RideChatMessage> =>
  safeCall(() =>
    api.post<RideChatMessage>(`/rides/${encodeURIComponent(rideId)}/messages`, {
      message_text: messageText,
    })
  );

export const cancelRideApi = async (rideId: string, reason: string) =>
  safeCall(() =>
    api.post(`/rides/${encodeURIComponent(rideId)}/cancel`, { reason })
  );
