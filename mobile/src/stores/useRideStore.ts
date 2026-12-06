import { create } from 'zustand';
import { CityRideType, LocationPoint, RideResponse, RideStatus } from '../types';
import { cancelRideApi, requestRide as requestRideApi } from '../services/api';

interface RideState {
  pickup: LocationPoint | null;
  dropoff: LocationPoint | null;
  selectedRideType: CityRideType;
  status: RideStatus | 'idle';
  activeRideId: string | null;
  rideCode: string | null;
  ride: RideResponse | null;
  fareEstimate: number | null;
  error: string | null;
  setPickup: (location: LocationPoint | null) => void;
  setDropoff: (location: LocationPoint | null) => void;
  setSelectedRideType: (type: CityRideType) => void;
  setRide: (ride: RideResponse | null) => void;
  requestRide: () => Promise<void>;
  cancelRide: (reason: string) => Promise<void>;
  resetRide: () => void;
}

export const useRideStore = create<RideState>((set, get) => ({
  pickup: null,
  dropoff: null,
  selectedRideType: 'bike',
  status: 'idle',
  activeRideId: null,
  rideCode: null,
  ride: null,
  fareEstimate: null,
  error: null,
  setPickup: (pickup) => set({ pickup }),
  setDropoff: (dropoff) => set({ dropoff }),
  setSelectedRideType: (selectedRideType) => set({ selectedRideType }),
  setRide: (ride) =>
    set({
      ride,
      status: ride?.status ?? 'idle',
      activeRideId: ride?.id ?? null,
      rideCode: ride?.ride_code ?? null,
      error: null,
    }),
  requestRide: async () => {
    const { pickup, dropoff, selectedRideType } = get();
    const pickupLat = pickup?.lat;
    const pickupLng = pickup?.lng;
    const dropoffLat = dropoff?.lat;
    const dropoffLng = dropoff?.lng;
    if (
      !pickup ||
      !dropoff ||
      typeof pickupLat !== 'number' ||
      typeof pickupLng !== 'number' ||
      typeof dropoffLat !== 'number' ||
      typeof dropoffLng !== 'number' ||
      !Number.isFinite(pickupLat) ||
      !Number.isFinite(pickupLng) ||
      !Number.isFinite(dropoffLat) ||
      !Number.isFinite(dropoffLng)
    ) {
      set({ error: 'Pickup and dropoff locations are required' });
      return;
    }
    set({ status: 'searching', error: null });
    try {
      const res: RideResponse = await requestRideApi({
        pickup_address: pickup.address,
        pickup_lat: pickupLat,
        pickup_lng: pickupLng,
        dropoff_address: dropoff.address,
        dropoff_lat: dropoffLat,
        dropoff_lng: dropoffLng,
        vehicle_type: selectedRideType,
      });
      set({
        ride: res,
        status: res.status,
        activeRideId: res.id,
        rideCode: res.ride_code,
      });
    } catch (e: unknown) {
      set({ status: 'idle', error: e instanceof Error ? e.message : 'Failed to request ride' });
    }
  },
  cancelRide: async (reason) => {
    const { activeRideId } = get();
    if (activeRideId) {
      try {
        await cancelRideApi(activeRideId, reason);
      } catch (e: unknown) {
        set({
          error: e instanceof Error ? e.message : 'Failed to cancel ride',
        });
        return;
      }
    }
    set({ status: 'idle', activeRideId: null, rideCode: null, ride: null, error: null });
  },
  resetRide: () =>
    set({
      status: 'idle',
      activeRideId: null,
      rideCode: null,
      ride: null,
      pickup: null,
      dropoff: null,
      error: null,
    }),
}));
