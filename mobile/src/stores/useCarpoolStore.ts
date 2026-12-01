import { create } from 'zustand';
interface CarpoolFilterState {
  fromCity: string;
  toCity: string;
  seats: number;
  instantBookingOnly: boolean;
  bookedRideIds: string[];
  setFilter: <K extends keyof Omit<CarpoolFilterState, 'setFilter' | 'resetFilters' | 'markBooked' | 'clearUserData'>>(
    key: K,
    value: CarpoolFilterState[K]
  ) => void;
  markBooked: (rideId: string) => void;
  resetFilters: () => void;
  clearUserData: () => void;
}

export const useCarpoolStore = create<CarpoolFilterState>((set) => ({
  fromCity: '',
  toCity: '',
  seats: 1,
  instantBookingOnly: false,
  bookedRideIds: [],
  setFilter: (key, value) => set((state) => ({ ...state, [key]: value })),
  markBooked: (rideId) =>
    set((state) => ({
      bookedRideIds: state.bookedRideIds.includes(rideId)
        ? state.bookedRideIds
        : [...state.bookedRideIds, rideId],
    })),
  resetFilters: () =>
    set({
      fromCity: '',
      toCity: '',
      seats: 1,
      instantBookingOnly: false,
    }),
  clearUserData: () => set({ bookedRideIds: [] }),
}));
