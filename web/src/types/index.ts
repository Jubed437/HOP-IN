export type UserRole = 'passenger' | 'driver' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  avatar?: string;
  rating?: number;
  totalRides?: number;
  verified?: boolean;
}

export type CityRideType = 'bike' | 'auto' | 'cab_economy' | 'cab_premium';

export interface LocationPoint {
  address: string;
  city: string;
  lat?: number;
  lng?: number;
}

export type RideStatus =
  | 'searching'
  | 'driver_assigned'
  | 'arriving'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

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

export interface CarpoolRide {
  id: string;
  driver_id: string;
  driver_name: string | null;
  driver_avatar: string | null;
  driver_rating: number | null;
  car_model: string | null;
  car_plate_number: string | null;
  origin_city: string;
  origin_address: string;
  destination_city: string;
  destination_address: string;
  departure_time: string;
  estimated_arrival: string | null;
  available_seats: number;
  total_seats: number;
  price_per_seat: number;
  amenities: string[];
  instant_booking: boolean;
  status: string;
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
