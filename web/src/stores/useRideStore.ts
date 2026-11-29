import { create } from 'zustand';
import { CityRideType, LocationPoint } from '../types';
import { estimateFare, requestRide } from '../services/api';

interface VehicleTierEstimate {
  id: CityRideType;
  estimatedFare: number;
  estimatedTimeMin: number;
  distanceKm: number;
}

interface RideState {
  pickup: LocationPoint | null;
  dropoff: LocationPoint | null;
  selectedRideType: CityRideType;
  status: 'idle' | 'searching' | 'accepted' | 'driver_arriving' | 'in_progress' | 'completed' | 'cancelled';
  activeRideId: string | null;
  fareEstimates: VehicleTierEstimate[];
  isLoadingFare: boolean;
  error: string | null;
  setPickup: (location: LocationPoint | null) => void;
  setDropoff: (location: LocationPoint | null) => void;
  setSelectedRideType: (type: CityRideType) => void;
  fetchFareEstimates: () => Promise<void>;
  requestRide: () => Promise<void>;
  cancelRide: () => void;
  resetRide: () => void;
}

export const useRideStore = create<RideState>((set, get) => ({
  pickup: null,
  dropoff: null,
  selectedRideType: 'bike',
  status: 'idle',
  activeRideId: null,
  fareEstimates: [],
  isLoadingFare: false,
  error: null,

  setPickup: (pickup) => set({ pickup }),
  setDropoff: (dropoff) => set({ dropoff }),
  setSelectedRideType: (selectedRideType) => set({ selectedRideType }),

  fetchFareEstimates: async () => {
    const { pickup, dropoff } = get();
    if (!pickup?.lat || !dropoff?.lat) return;
    set({ isLoadingFare: true, error: null });
    try {
      const estimates = await estimateFare({
        pickup: { address: pickup.address, lat: pickup.lat, lng: pickup.lng },
        dropoff: { address: dropoff.address, lat: dropoff.lat, lng: dropoff.lng },
      });
      set({ fareEstimates: estimates, isLoadingFare: false });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to fetch fares', isLoadingFare: false });
    }
  },

  requestRide: async () => {
    const { pickup, dropoff, selectedRideType } = get();
    if (!pickup?.lat || !dropoff?.lat) return;
    set({ status: 'searching', error: null });
    try {
      const ride = await requestRide({
        pickup_address: pickup.address,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dropoff_address: dropoff.address,
        dropoff_lat: dropoff.lat,
        dropoff_lng: dropoff.lng,
        vehicle_type: selectedRideType,
      });
      set({ activeRideId: ride.id, status: ride.status });
    } catch (e: unknown) {
      set({ error: e instanceof Error ? e.message : 'Failed to request ride', status: 'idle' });
    }
  },

  cancelRide: () => set({ status: 'idle', activeRideId: null }),
  resetRide: () => set({ status: 'idle', activeRideId: null, pickup: null, dropoff: null, fareEstimates: [] }),
}));
