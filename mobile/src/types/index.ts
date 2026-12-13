export type UserRole = 'passenger' | 'driver' | 'admin';
export type AccountRole = Exclude<UserRole, 'admin'>;

export interface AuthUserResponse {
  id: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  is_verified: boolean;
  profile?: {
    full_name: string;
    rating: number;
    total_rides: number;
  } | null;
}

export interface AuthSessionResponse {
  access_token: string;
  token_type: string;
  user: AuthUserResponse;
}

export interface OtpSendResponse {
  status: string;
  phone: string;
  expires_in: number;
  otp?: string;
}

export interface RegisterUserRequest {
  phone: string;
  email: string;
  role: AccountRole;
  full_name: string;
  password: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatar?: string;
  rating?: number;
  totalRides?: number;
  verified?: boolean;
}

export type CityRideType = 'bike' | 'auto' | 'cab_economy' | 'cab_premium';

export interface LocationPoint {
  address: string;
  city?: string;
  postal_code?: string | null;
  lat?: number;
  lng?: number;
}

export interface CarpoolLocationPoint extends LocationPoint {
  city: string;
}

export interface GeocodedLocation {
  address: string;
  city?: string | null;
  postal_code?: string | null;
  lat: number;
  lng: number;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface DirectionStep {
  instruction: string;
  distance_m: number;
  duration_s: number;
  maneuver_type?: string | null;
}

export interface DirectionsRoute {
  distance_km: number;
  duration_min: number;
  polyline: [number, number][];
  steps: DirectionStep[];
  provider: string;
}

export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'driver_assigned'
  | 'arriving'
  | 'driver_arriving'
  | 'driver_arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface FareEstimate extends CityRideOption {
  estimatedFare: number;
  distanceKm: number;
}

export interface RideResponse {
  id: string;
  ride_code: string;
  passenger_id: string;
  driver_id?: string | null;
  vehicle_type: CityRideType;
  status: RideStatus;
  pickup_address: string;
  pickup_lat?: number | null;
  pickup_lng?: number | null;
  dropoff_address: string;
  dropoff_lat?: number | null;
  dropoff_lng?: number | null;
  distance_km: number;
  duration_mins: number;
  estimated_fare: number;
  final_fare?: number | null;
  payment_status: string;
  created_at: string;
  counterpart?: RideCounterpart | null;
}

export interface RideCounterpart {
  id: string;
  name: string;
  phone: string | null;
  rating: number;
  total_trips: number;
  avatar_url?: string | null;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
}

export interface RideOffer {
  id: string;
  ride_code: string;
  vehicle_type: CityRideType;
  pickup_address: string;
  pickup_lat: number;
  pickup_lng: number;
  pickup_distance_km?: number | null;
  dropoff_address: string;
  distance_km: number;
  duration_mins: number;
  estimated_fare: number;
  created_at: string;
}

export interface DriverRideBoard {
  offers: RideOffer[];
  active_ride: RideResponse | null;
  driver_location?: { lat: number; lng: number } | null;
}

export interface RideChatMessage {
  id: string;
  sender_id: string;
  message_text: string;
  created_at: string;
}

export interface CityRideOption {
  id: CityRideType;
  title: string;
  description: string;
  icon: string;
  capacity: number;
  estimatedTimeMin: number;
  basePrice: number;
  perKmRate: number;
  tag?: string;
}

export type CarpoolAmenity = 'ac' | 'music' | 'luggage' | 'pets_allowed' | 'no_smoking';

export interface CarpoolRide {
  id: string;
  driverId: string;
  driverName?: string | null;
  driverAvatar?: string | null;
  driverRating?: number | null;
  driverTotalRides?: number | null;
  driverVerificationStatus?: string | null;
  carModel?: string | null;
  carPlateNumber?: string | null;
  origin: CarpoolLocationPoint;
  destination: CarpoolLocationPoint;
  departureTime: string;
  estimatedArrival?: string | null;
  availableSeats: number;
  totalSeats: number;
  pricePerSeat: number;
  amenities: CarpoolAmenity[];
  instantBooking: boolean;
}

export interface DriverCarpoolBooking {
  id: string;
  passengerId: string;
  passengerName: string;
  passengerPhone?: string | null;
  passengerAvatar?: string | null;
  passengerRating?: number | null;
  passengerTotalRides?: number | null;
  seatsBooked: number;
  totalPrice: number;
  bookingStatus: string;
}

export interface DriverCarpool extends CarpoolRide {
  status: string;
  bookings: DriverCarpoolBooking[];
}

export interface PassengerCarpoolBooking {
  id: string;
  carpoolRideId: string;
  passengerId: string;
  seatsBooked: number;
  totalPrice: number;
  bookingStatus: string;
  createdAt: string;
  driverPhone?: string | null;
  ride: CarpoolRide & { status: string };
}

export interface CarpoolNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface Booking {
  id: string;
  userId: string;
  type: 'city_mobility' | 'intercity_carpool';
  status: RideStatus;
  origin: LocationPoint;
  destination: LocationPoint;
  price: number;
  createdAt: string;
  vehicleDetails?: {
    type: string;
    model?: string;
    plateNumber?: string;
  };
  driverDetails?: {
    name: string;
    phone: string;
    rating: number;
  };
}

export interface HistoryTrip {
  id: string;
  ride_code?: string;
  type: string;
  origin: string;
  destination: string;
  date: string;
  amount: number;
  driver?: string | null;
  status: string;
}

export interface WeeklyEarningPoint {
  day: string;
  earnings: number;
}

export interface DriverEarningsSummary {
  available_balance: number;
  week_total: number;
  earnings_today?: number;
  completed_today?: number;
  total_trips: number;
  rating: number;
  is_online: boolean;
  verification_status: string;
  chart_data: WeeklyEarningPoint[];
}

export interface WalletBalance {
  balance: number;
  currency: string;
}

export interface PayoutResponse {
  id: string;
  amount: number;
  upi_id: string;
  status: string;
  reference_no: string;
}

export interface AdminLogItem {
  time: string;
  event: string;
  status: string;
}

export interface AdminOverviewData {
  active_rides_now: number;
  completed_today: number;
  active_drivers: number;
  gross_revenue_today: number;
  recent_logs: AdminLogItem[];
}
