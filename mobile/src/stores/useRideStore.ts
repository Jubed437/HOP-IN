import { create } from 'zustand';
import { CityRideType, LocationPoint, RideStatus } from '../types';
import { cancelRideApi, requestRide as requestRideApi } from '../services/api';

interface RideState {
  pickup: LocationPoint | null;
  dropoff: LocationPoint | null;
  selectedRideType: CityRideType;
  status: RideStatus | 'idle';
  activeRideId: string | null;
  rideCode: string | null;
  fareEstimate: number | null;
  error: string | null;
  setPickup: (location: LocationPoint | null) => void;
  setDropoff: (location: LocationPoint | null) => void;
  setSelectedRideType: (type: CityRideType) => void;
  requestRide: () => Promise<void>;
  cancelRide: () => Promise<void>;
  resetRide: () => void;
}

export const useRideStore = create<RideState>((set, get) => ({
  pickup: null,
  dropoff: null,
  selectedRideType: 'bike',
  status: 'idle',
  activeRideId: null,
  rideCode: null,
  fareEstimate: null,
  error: null,
  setPickup: (pickup) => set({ pickup }),
  setDropoff: (dropoff) => set({ dropoff }),
  setSelectedRideType: (selectedRideType) => set({ selectedRideType }),
  requestRide: async () => {
    const { pickup, dropoff, selectedRideType } = get();
    if (!pickup?.lat || !pickup?.lng || !dropoff?.lat || !dropoff?.lng) {
      set({ error: 'Pickup and dropoff locations are required' });
      return;
    }
    set({ status: 'searching', error: null });
    try {
      const res: any = await requestRideApi({
        pickup_address: pickup.address,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dropoff_address: dropoff.address,
        dropoff_lat: dropoff.lat,
        dropoff_lng: dropoff.lng,
        vehicle_type: selectedRideType,
      });
      set({
        status: res.status ?? 'searching',
        activeRideId: res.id,
        rideCode: res.ride_code,
      });
    } catch (e: unknown) {
      set({ status: 'idle', error: e instanceof Error ? e.message : 'Failed to request ride' });
    }
  },
  cancelRide: async () => {
    const { activeRideId } = get();
    if (activeRideId) {
      await cancelRideApi(activeRideId).catch(() => null);
    }
    set({ status: 'idle', activeRideId: null, rideCode: null });
  },
  resetRide: () =>
    set({ status: 'idle', activeRideId: null, rideCode: null, pickup: null, dropoff: null }),
}));
