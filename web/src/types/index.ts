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
  driverId: string;
  driverName: string;
  driverAvatar: string;
  driverRating: number;
  driverTotalRides: number;
  carModel: string;
  carPlateNumber: string;
  origin: LocationPoint;
  destination: LocationPoint;
  departureTime: string;
  estimatedArrival: string;
  availableSeats: number;
  totalSeats: number;
  pricePerSeat: number;
  amenities: ('ac' | 'music' | 'luggage' | 'pets_allowed' | 'no_smoking')[];
  instantBooking: boolean;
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
