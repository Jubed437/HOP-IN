import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { LatLng } from '../types';

export interface LiveLocationResult {
  coords: LatLng;
  accuracy?: number | null;
}

export const getCurrentGpsPosition = async (): Promise<LiveLocationResult> => {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 10000,
        });
      });
      return {
        coords: {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        },
        accuracy: position.coords.accuracy,
      };
    } catch {
      // Fall through to expo-location if browser geolocation fails
    }
  }

  let permission = await Location.getForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (permission.status !== 'granted') {
    throw new Error('Location permission is required to detect your current position.');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    coords: {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
    },
    accuracy: position.coords.accuracy,
  };
};

export const formatStepDistance = (meters: number): string => {
  if (!Number.isFinite(meters) || meters <= 0) return '0 m';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
};
