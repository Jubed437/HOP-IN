import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Circle } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DriverTabParamList, RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { RideCancellationModal } from '../../components/common/RideCancellationModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { RideInteractionModal } from '../../components/common/RideInteractionModal';
import { DriverRideMap } from '../../components/common/DriverRideMap';
import {
  acceptRide,
  arriveAtPickup,
  collectRidePayment,
  completeDriverRide,
  declineRide,
  fetchDirections,
  fetchDriverEarnings,
  fetchPassengerStartPin,
  fetchDriverRideBoard,
  openAuthenticatedWebSocket,
  rateRidePassenger,
  startRide,
  updateDriverDuty,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  DirectionsRoute,
  DriverEarningsSummary,
  DriverRideBoard,
  RideOffer,
  RideResponse,
} from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { formatStepDistance } from '../../utils/liveLocation';
import { playRideNotificationSound } from '../../utils/rideNotificationSound';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<DriverTabParamList, 'DriverDashboard'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const isRideOffer = (value: unknown): value is RideOffer => {
  if (typeof value !== 'object' || value === null) return false;
  const offer = value as Record<string, unknown>;
  return (
    typeof offer.id === 'string' &&
    typeof offer.ride_code === 'string' &&
    typeof offer.vehicle_type === 'string' &&
    typeof offer.pickup_address === 'string' &&
    typeof offer.pickup_lat === 'number' &&
    typeof offer.pickup_lng === 'number' &&
    typeof offer.dropoff_address === 'string' &&
    typeof offer.distance_km === 'number' &&
    typeof offer.duration_mins === 'number' &&
    typeof offer.estimated_fare === 'number' &&
    typeof offer.created_at === 'string'
  );
};

const formatElapsed = (seconds: number): string =>
  `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60)
    .toString()
    .padStart(2, '0')}`;

const IS_WEB_DEVELOPMENT = __DEV__ && Platform.OS === 'web';
const MOCK_DRIVER_LOCATION = { lat: 12.9591, lng: 77.6974 };

const getPickupDistanceKm = (
  offer: RideOffer,
  driverLocation: DriverRideBoard['driver_location']
): number | null => {
  if (!driverLocation) return offer.pickup_distance_km ?? null;
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const latDelta = radians(offer.pickup_lat - driverLocation.lat);
  const lngDelta = radians(offer.pickup_lng - driverLocation.lng);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(radians(driverLocation.lat)) *
      Math.cos(radians(offer.pickup_lat)) *
      Math.sin(lngDelta / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

export const DriverDashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const rootNavigation = navigation.getParent<NativeStackNavigationProp<RootStackParamList>>();
  const { logout, token, user } = useAuthStore();
  const isDemoDriver =
    __DEV__ &&
    user?.role === 'driver' &&
    (user.phone ?? '').replace(/\D/g, '').endsWith('8688501270');
  const [earnings, setEarnings] = React.useState<DriverEarningsSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [dutyError, setDutyError] = React.useState<string | null>(null);
  const [updatingDuty, setUpdatingDuty] = React.useState(false);
  const [rideBoard, setRideBoard] = React.useState<DriverRideBoard>({
    offers: [],
    active_ride: null,
  });
  const [rideBoardError, setRideBoardError] = React.useState<string | null>(null);
  const [rideActionError, setRideActionError] = React.useState<string | null>(null);
  const [rideActionLoading, setRideActionLoading] = React.useState(false);
  const [radarConnected, setRadarConnected] = React.useState(false);
  const [usingMockGps, setUsingMockGps] = React.useState(false);
  const [contactModalVisible, setContactModalVisible] = React.useState(false);
  const [cancellationVisible, setCancellationVisible] = React.useState(false);
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const [pinEntry, setPinEntry] = React.useState('');
  const [waitingSeconds, setWaitingSeconds] = React.useState(0);
  const [offerCountdowns, setOfferCountdowns] = React.useState<Record<string, number>>({});
  const [completedRide, setCompletedRide] = React.useState<RideResponse | null>(null);
  const [completedFare, setCompletedFare] = React.useState(0);
  const [paymentMethod, setPaymentMethod] = React.useState<'cash' | 'upi'>('cash');
  const [paymentCollected, setPaymentCollected] = React.useState(false);
  const [selectedRating, setSelectedRating] = React.useState(5);
  const [completionError, setCompletionError] = React.useState<string | null>(null);
  const [activeDirections, setActiveDirections] = React.useState<DirectionsRoute | null>(null);
  const soundedOfferIds = React.useRef(new Set<string>());
  const offerDeadlines = React.useRef(new Map<string, number>());
  const expiringOfferIds = React.useRef(new Set<string>());
  const mockLocationRef = React.useRef(MOCK_DRIVER_LOCATION);
  const hasActiveRide = React.useRef(false);
  const activeRideIdRef = React.useRef<string | null>(null);
  const realtimeEventVersion = React.useRef(0);
  const latestOfferEvents = React.useRef(
    new Map<string, { version: number; offer: RideOffer | null }>()
  );
  const driverOnline = earnings?.is_online;
  const driverLocation = rideBoard.driver_location ?? null;
  const activeRide = rideBoard.active_ride;

  React.useEffect(() => {
    if (!activeRide) {
      setActiveDirections(null);
      return undefined;
    }

    const pickupCoords =
      typeof activeRide.pickup_lat === 'number' && typeof activeRide.pickup_lng === 'number'
        ? { lat: activeRide.pickup_lat, lng: activeRide.pickup_lng }
        : null;
    const dropoffCoords =
      typeof activeRide.dropoff_lat === 'number' && typeof activeRide.dropoff_lng === 'number'
        ? { lat: activeRide.dropoff_lat, lng: activeRide.dropoff_lng }
        : null;

    const origin =
      activeRide.status === 'in_progress'
        ? driverLocation ?? pickupCoords
        : driverLocation;
    const destination =
      activeRide.status === 'in_progress' ? dropoffCoords : pickupCoords;

    if (!origin || !destination) {
      setActiveDirections(null);
      return undefined;
    }

    let active = true;
    const mode =
      activeRide.vehicle_type === 'bike'
        ? 'bike'
        : activeRide.vehicle_type === 'auto'
          ? 'auto'
          : 'driving';

    void fetchDirections(origin, destination, mode)
      .then((route) => {
        if (active) setActiveDirections(route);
      })
      .catch(() => {
        if (active) setActiveDirections(null);
      });

    return () => {
      active = false;
    };
  }, [
    activeRide?.dropoff_lat,
    activeRide?.dropoff_lng,
    activeRide?.id,
    activeRide?.pickup_lat,
    activeRide?.pickup_lng,
    activeRide?.status,
    activeRide?.vehicle_type,
    driverLocation?.lat,
    driverLocation?.lng,
  ]);
  const dutyStatusError = locationError ?? dutyError;
  const sortedOffers = React.useMemo(
    () =>
      rideBoard.offers
        .map((offer) => ({
          offer,
          pickupDistance: getPickupDistanceKm(offer, driverLocation),
        }))
        .filter(
          (item) => item.pickupDistance === null || item.pickupDistance <= 10
        )
        .sort(
          (left, right) =>
            (left.pickupDistance ?? Number.POSITIVE_INFINITY) -
            (right.pickupDistance ?? Number.POSITIVE_INFINITY)
        )
        .map((item) => item.offer),
    [driverLocation, rideBoard.offers]
  );

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setEarnings(await fetchDriverEarnings());
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load driver details.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  React.useEffect(() => {
    if (driverOnline === undefined) return undefined;
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let retryCount = 0;
    let socket: WebSocket | null = null;
    let locationSubscription: Location.LocationSubscription | null = null;

    const loadRideBoard = async () => {
      try {
        const requestVersion = realtimeEventVersion.current;
        const nextBoard = await fetchDriverRideBoard();
        if (active) {
          if (hasActiveRide.current && !nextBoard.active_ride) return;
          const offers = new Map(nextBoard.offers.map((offer) => [offer.id, offer]));
          for (const [rideId, update] of latestOfferEvents.current) {
            if (update.version <= requestVersion) continue;
            if (update.offer) offers.set(rideId, update.offer);
            else offers.delete(rideId);
          }
          setRideBoard({
            ...nextBoard,
            offers: nextBoard.active_ride ? [] : Array.from(offers.values()),
          });
          hasActiveRide.current = Boolean(nextBoard.active_ride);
          setRideBoardError(null);
        }
      } catch (error: unknown) {
        if (active) {
          setRideBoardError(error instanceof Error ? error.message : 'Unable to load ride requests.');
        }
      }
    };

    if (!driverOnline) {
      setRadarConnected(false);
      void loadRideBoard();
      return () => {
        active = false;
      };
    }
    const scheduleReconnect = () => {
      const delay = Math.min(1000 * 2 ** retryCount, 15000);
      retryCount += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    const connect = () => {
      if (!active) return;
      try {
        socket = openAuthenticatedWebSocket('/ws/driver/radar');
      } catch (error: unknown) {
        setRideBoardError(error instanceof Error ? error.message : 'Unable to connect to ride requests.');
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        retryCount = 0;
        setRadarConnected(true);
        void loadRideBoard();
        void (async () => {
          try {
            if (isDemoDriver) {
              const location = MOCK_DRIVER_LOCATION;
              mockLocationRef.current = location;
              setUsingMockGps(true);
              setRideBoard((current) => ({ ...current, driver_location: location }));
              if (socket?.readyState === WebSocket.OPEN) {
                socket.send(
                  JSON.stringify({
                    type: 'driver_location',
                    lat: location.lat,
                    lng: location.lng,
                  })
                );
              }
              return;
            }
            let permission = await Location.getForegroundPermissionsAsync();
            if (!permission.granted) {
              permission = await Location.requestForegroundPermissionsAsync();
            }
            if (!active) return;
            if (!permission.granted) {
              if (IS_WEB_DEVELOPMENT) {
                const location = mockLocationRef.current;
                setUsingMockGps(true);
                setLocationError(null);
                setRideBoard((current) => ({
                  ...current,
                  driver_location: location,
                }));
                if (socket?.readyState === WebSocket.OPEN) {
                  socket.send(
                    JSON.stringify({
                      type: 'driver_location',
                      lat: location.lat,
                      lng: location.lng,
                    })
                  );
                }
                return;
              }
              setLocationError('Location access is required to stay on duty.');
              await updateDriverDuty(false);
              setRadarConnected(false);
              setEarnings((current) => current && { ...current, is_online: false });
              return;
            }
            setLocationError(null);
            setUsingMockGps(false);
            locationSubscription = await Location.watchPositionAsync(
              {
                accuracy: Location.Accuracy.Balanced,
                distanceInterval: 20,
                timeInterval: 5000,
              },
              (location) => {
                if (!active) return;
                setRideBoard((current) => ({
                  ...current,
                  driver_location: {
                    lat: location.coords.latitude,
                    lng: location.coords.longitude,
                  },
                }));
                if (active && socket?.readyState === WebSocket.OPEN) {
                  socket.send(
                    JSON.stringify({
                      type: 'driver_location',
                      lat: location.coords.latitude,
                      lng: location.coords.longitude,
                    })
                  );
                }
              }
            );
            if (!active) locationSubscription.remove();
          } catch (error: unknown) {
            if (active) {
              if (IS_WEB_DEVELOPMENT) {
                const location = mockLocationRef.current;
                setUsingMockGps(true);
                setLocationError(null);
                setRideBoard((current) => ({
                  ...current,
                  driver_location: location,
                }));
                if (socket?.readyState === WebSocket.OPEN) {
                  socket.send(
                    JSON.stringify({
                      type: 'driver_location',
                      lat: location.lat,
                      lng: location.lng,
                    })
                  );
                }
                return;
              }
              setLocationError(
                error instanceof Error ? error.message : 'Unable to start live GPS updates.'
              );
              try {
                await updateDriverDuty(false);
                setEarnings((current) => current && { ...current, is_online: false });
              } catch (dutyUpdateError: unknown) {
                setRideBoardError(
                  dutyUpdateError instanceof Error
                    ? dutyUpdateError.message
                    : 'Unable to turn off duty after GPS stopped.'
                );
              }
            }
          }
        })();
      };
      socket.onmessage = (event) => {
        let message: { type?: unknown; offer?: unknown; ride_id?: unknown };
        try {
          message = JSON.parse(String(event.data)) as {
            type?: unknown;
            offer?: unknown;
            ride_id?: unknown;
          };
        } catch {
          setRideBoardError('Received an invalid ride update.');
          return;
        }

        if (
          message.type === 'new_ride_request' &&
          isRideOffer(message.offer) &&
          !hasActiveRide.current
        ) {
          const offer = message.offer;
          realtimeEventVersion.current += 1;
          latestOfferEvents.current.set(offer.id, {
            version: realtimeEventVersion.current,
            offer,
          });
          setRideBoard((current) => ({
            ...current,
            offers: current.offers.some((item) => item.id === offer.id)
              ? current.offers
              : [...current.offers, offer],
          }));
          if (!soundedOfferIds.current.has(offer.id)) {
            soundedOfferIds.current.add(offer.id);
            void playRideNotificationSound().catch((error: unknown) => {
              console.warn('Unable to play new ride request sound.', error);
            });
          }
        } else if (message.type === 'ride_taken' && typeof message.ride_id === 'string') {
          realtimeEventVersion.current += 1;
          latestOfferEvents.current.set(message.ride_id, {
            version: realtimeEventVersion.current,
            offer: null,
          });
          setRideBoard((current) => ({
            ...current,
            offers: current.offers.filter((offer) => offer.id !== message.ride_id),
          }));
        } else if (message.type === 'ride_cancelled' && typeof message.ride_id === 'string') {
          realtimeEventVersion.current += 1;
          latestOfferEvents.current.set(message.ride_id, {
            version: realtimeEventVersion.current,
            offer: null,
          });
          if (activeRideIdRef.current === message.ride_id) {
            hasActiveRide.current = false;
            setRideBoard((current) => ({ ...current, active_ride: null }));
            void loadRideBoard();
          } else {
            setRideBoard((current) => ({
              ...current,
              offers: current.offers.filter((offer) => offer.id !== message.ride_id),
            }));
          }
        }
      };
      socket.onclose = () => {
        setRadarConnected(false);
        locationSubscription?.remove();
        locationSubscription = null;
        if (active) {
          setRideBoardError('Connection lost. Reconnecting for ride requests...');
          scheduleReconnect();
        }
      };
    };

    connect();
    return () => {
      active = false;
      setRadarConnected(false);
      clearTimeout(reconnectTimer);
      locationSubscription?.remove();
      socket?.close();
    };
  }, [driverOnline, isDemoDriver, token]);

  const toggleDuty = async () => {
    if (!earnings || updatingDuty) return;
    setDutyError(null);
    setLocationError(null);
    setUpdatingDuty(true);
    try {
      let coordinates: { latitude: number; longitude: number } | null = null;
      let useMockLocation = false;
      if (!earnings.is_online) {
        if (isDemoDriver) {
          coordinates = {
            latitude: MOCK_DRIVER_LOCATION.lat,
            longitude: MOCK_DRIVER_LOCATION.lng,
          };
          mockLocationRef.current = MOCK_DRIVER_LOCATION;
          useMockLocation = true;
        } else {
          const permission = await Location.requestForegroundPermissionsAsync();
          if (!permission.granted) {
            if (!IS_WEB_DEVELOPMENT) {
              throw new Error('Allow location access to go on duty and share live GPS.');
            }
            const location = rideBoard.driver_location ?? MOCK_DRIVER_LOCATION;
            coordinates = { latitude: location.lat, longitude: location.lng };
            mockLocationRef.current = location;
            useMockLocation = true;
          } else {
            coordinates = (await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            })).coords;
            mockLocationRef.current = {
              lat: coordinates.latitude,
              lng: coordinates.longitude,
            };
          }
        }
      }
      const result = await updateDriverDuty(
        !earnings.is_online,
        coordinates?.latitude,
        coordinates?.longitude
      );
      setEarnings({ ...earnings, is_online: result.is_online });
      setUsingMockGps(result.is_online && useMockLocation);
      if (coordinates) {
        const location = {
          lat: coordinates.latitude,
          lng: coordinates.longitude,
        };
        mockLocationRef.current = location;
        setRideBoard((current) => ({
          ...current,
          driver_location: location,
        }));
      }
      if (result.is_online) setRideBoardError(null);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unable to update duty status.';
      setDutyError(message);
      if (!earnings.is_online && /location|permission|position/i.test(message)) {
        setLocationError(message);
      }
    } finally {
      setUpdatingDuty(false);
    }
  };

  const handleAcceptRide = async (rideId: string) => {
    const offer = rideBoard.offers.find((item) => item.id === rideId);
    if (!offer || rideActionLoading) return;
    setRideActionLoading(true);
    setRideActionError(null);
    try {
      const activeRide = await acceptRide(offer.id);
      hasActiveRide.current = true;
      latestOfferEvents.current.clear();
      setRideBoard((current) => ({ ...current, offers: [], active_ride: activeRide }));
      setContactModalVisible(false);
      setPinEntry('');
      setCompletionError(null);
    } catch (error: unknown) {
      setRideActionError(error instanceof Error ? error.message : 'Unable to accept this ride.');
      try {
        const nextBoard = await fetchDriverRideBoard();
        setRideBoard(nextBoard);
        hasActiveRide.current = Boolean(nextBoard.active_ride);
      } catch (refreshError: unknown) {
        setRideBoardError(
          refreshError instanceof Error ? refreshError.message : 'Unable to refresh ride requests.'
        );
      }
    } finally {
      setRideActionLoading(false);
    }
  };

  const handleDeclineRide = React.useCallback(async (rideId: string) => {
    const offer = rideBoard.offers.find((item) => item.id === rideId);
    if (!offer || rideActionLoading) return;
    setRideActionLoading(true);
    setRideActionError(null);
    try {
      await declineRide(offer.id);
      setRideBoard((current) => ({
        ...current,
        offers: current.offers.filter((item) => item.id !== offer.id),
      }));
    } catch (error: unknown) {
      setRideActionError(error instanceof Error ? error.message : 'Unable to decline this ride.');
    } finally {
      setRideActionLoading(false);
    }
  }, [rideActionLoading, rideBoard.offers]);

  hasActiveRide.current = Boolean(activeRide);
  activeRideIdRef.current = activeRide?.id ?? null;
  const canCancelActiveRide =
    !!activeRide && ['accepted', 'driver_arriving', 'driver_arrived'].includes(activeRide.status);

  const handleDriverRideCancelled = () => {
    setCancellationVisible(false);
    setRideActionError(null);
    hasActiveRide.current = false;
    setRideBoard((current) => ({ ...current, active_ride: null }));
    void fetchDriverRideBoard()
      .then((board) => {
        setRideBoard(board);
        hasActiveRide.current = Boolean(board.active_ride);
      })
      .catch((error: unknown) => {
        setRideBoardError(
          error instanceof Error ? error.message : 'Unable to refresh ride requests.'
        );
      });
  };

  React.useEffect(() => {
    navigation.setOptions({
      tabBarStyle:
        activeRide || completedRide
          ? { display: 'none' }
          : undefined,
    });
  }, [activeRide?.id, completedRide?.id, navigation]);

  React.useEffect(() => {
    const visibleIds = new Set(sortedOffers.map((offer) => offer.id));
    for (const offerId of offerDeadlines.current.keys()) {
      if (!visibleIds.has(offerId)) {
        offerDeadlines.current.delete(offerId);
        expiringOfferIds.current.delete(offerId);
      }
    }
    const deadline = Date.now() + 15000;
    for (const offer of sortedOffers) {
      if (!offerDeadlines.current.has(offer.id)) {
        offerDeadlines.current.set(offer.id, deadline);
      }
    }
    const updateCountdowns = () => {
      const now = Date.now();
      const nextCountdowns: Record<string, number> = {};
      for (const offer of sortedOffers) {
        const offerDeadline = offerDeadlines.current.get(offer.id) ?? now;
        nextCountdowns[offer.id] = Math.max(0, Math.ceil((offerDeadline - now) / 1000));
      }
      setOfferCountdowns(nextCountdowns);
    };
    updateCountdowns();
    const timer = setInterval(updateCountdowns, 250);
    return () => clearInterval(timer);
  }, [sortedOffers]);

  React.useEffect(() => {
    if (!driverOnline || activeRide || rideActionLoading) return;
    const expiredOffer = sortedOffers.find(
      (offer) =>
        offerCountdowns[offer.id] === 0 &&
        !expiringOfferIds.current.has(offer.id)
    );
    if (!expiredOffer) return;
    expiringOfferIds.current.add(expiredOffer.id);
    void handleDeclineRide(expiredOffer.id);
  }, [
    activeRide,
    driverOnline,
    handleDeclineRide,
    offerCountdowns,
    rideActionLoading,
    sortedOffers,
  ]);

  React.useEffect(() => {
    if (activeRide?.status !== 'driver_arrived') {
      setWaitingSeconds(0);
      return undefined;
    }
    const timer = setInterval(() => setWaitingSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(timer);
  }, [activeRide?.id, activeRide?.status]);

  const performRideAction = async (action: () => Promise<void>, fallback: string) => {
    if (!activeRide || rideActionLoading) return;
    setRideActionLoading(true);
    setRideActionError(null);
    try {
      await action();
    } catch (error: unknown) {
      setRideActionError(error instanceof Error ? error.message : fallback);
    } finally {
      setRideActionLoading(false);
    }
  };

  const handleArriveAtPickup = () =>
    performRideAction(async () => {
      if (!activeRide) return;
      await arriveAtPickup(activeRide.id);
      setRideBoard((current) => ({
        ...current,
        active_ride: current.active_ride
          ? { ...current.active_ride, status: 'driver_arrived' }
          : null,
      }));
    }, 'Unable to notify the passenger that you have arrived.');

  const handleStartRide = () => {
    if (pinEntry.length !== 4) {
      setRideActionError('Enter the passenger’s 4-digit start PIN.');
      return;
    }
    void performRideAction(async () => {
      if (!activeRide) return;
      await startRide(activeRide.id, pinEntry);
      setPinEntry('');
      setRideBoard((current) => ({
        ...current,
        active_ride: current.active_ride
          ? { ...current.active_ride, status: 'in_progress' }
          : null,
      }));
    }, 'Unable to verify the start PIN.');
  };

  const handleCompleteRide = () => {
    void performRideAction(async () => {
      if (!activeRide) return;
      const result = await completeDriverRide(activeRide.id);
      setCompletedRide({ ...activeRide, status: 'completed', final_fare: result.final_fare });
      setCompletedFare(result.final_fare);
      setPaymentCollected(false);
      setPaymentMethod('cash');
      setCompletionError(null);
      setRideBoard((current) => ({ ...current, active_ride: null }));
    }, 'Unable to complete this ride.');
  };

  const handleCollectPayment = async () => {
    if (!completedRide || rideActionLoading) return;
    setRideActionLoading(true);
    setCompletionError(null);
    try {
      await collectRidePayment(completedRide.id);
      setPaymentCollected(true);
    } catch (error: unknown) {
      setCompletionError(error instanceof Error ? error.message : 'Unable to confirm payment.');
    } finally {
      setRideActionLoading(false);
    }
  };

  const handleBackToRadar = async () => {
    if (!completedRide || !paymentCollected || rideActionLoading) return;
    setRideActionLoading(true);
    setCompletionError(null);
    try {
      await rateRidePassenger(completedRide.id, selectedRating);
      setCompletedRide(null);
      setPaymentCollected(false);
      setSelectedRating(5);
      setRideBoard(await fetchDriverRideBoard());
      await loadDashboard();
    } catch (error: unknown) {
      setCompletionError(error instanceof Error ? error.message : 'Unable to save the rider rating.');
    } finally {
      setRideActionLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Driver"
        rightAccessory={
          earnings ? (
            <View style={styles.headerDutyControl}>
              {updatingDuty ? (
                <ActivityIndicator size="small" color={COLORS.brand.yellow} />
              ) : null}
              <Text style={styles.headerDutyText}>
                {updatingDuty ? 'UPDATING' : earnings.is_online ? 'ON DUTY' : 'OFF DUTY'}
              </Text>
              <Switch
                accessibilityLabel="Driver duty status"
                value={earnings.is_online}
                onValueChange={() => void toggleDuty()}
                disabled={updatingDuty || !!activeRide || !!completedRide}
                trackColor={{ false: COLORS.slate[700], true: '#16A34A' }}
                thumbColor={COLORS.white}
              />
            </View>
          ) : null
        }
        rightActionLabel="Profile"
        onRightAction={() => navigation.navigate('Profile')}
        onLogoPress={() => navigation.navigate('DriverTabs', { screen: 'DriverDashboard' })}
        onLogout={() => {
          logout();
          rootNavigation?.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      {loading ? (
        <ActivityIndicator size="large" color={COLORS.brand.yellow} style={{ marginTop: 32 }} />
      ) : loadError ? (
        <Card variant="dark" style={styles.stateCard}>
          <Text style={styles.stateText}>{loadError}</Text>
          <Button variant="outline" size="sm" onPress={loadDashboard}>
            Try again
          </Button>
        </Card>
      ) : earnings && driverOnline && !activeRide && !completedRide ? (
        <View style={styles.radarScreen}>
          <View style={styles.radarMapPane}>
            <DriverRideMap
              destination="radar"
              distanceLabel={usingMockGps ? 'Demo GPS location' : 'Live GPS connected'}
              durationLabel={usingMockGps ? 'Development-only testing' : 'Pickup pins ranked by distance'}
              isLive={radarConnected && !usingMockGps}
              offers={sortedOffers}
              driverLocation={driverLocation}
              fill
              hideTopBadge
              isMockLocation={usingMockGps}
            />
            <View style={styles.radarCounter}>
              <Text style={styles.radarCounterText}>
                {sortedOffers.length} Nearby Ride Requests
              </Text>
              <View style={styles.liveRefresh}>
                <ActivityIndicator size="small" color={radarConnected ? '#16A34A' : '#EAB308'} />
                <Text style={styles.liveRefreshText}>
                  {radarConnected ? 'LIVE' : 'CONNECTING'}
                </Text>
              </View>
            </View>
          </View>
          <View style={styles.offerQueue}>
            <View style={styles.offerQueueHeading}>
              <Text style={styles.offerQueueTitle}>Ride requests</Text>
              <Text style={styles.offerQueueSubtitle}>Closest pickup first</Text>
            </View>
            {usingMockGps ? (
              <Text style={styles.mockGpsNotice}>DEMO GPS · development-only location</Text>
            ) : null}
            {rideBoardError ? <Text style={styles.errorText}>{rideBoardError}</Text> : null}
            {rideActionError ? <Text style={styles.errorText}>{rideActionError}</Text> : null}
            {dutyStatusError ? <Text style={styles.errorText}>{dutyStatusError}</Text> : null}
            <ScrollView
              style={styles.offerList}
              contentContainerStyle={styles.offerListContent}
              showsVerticalScrollIndicator={false}
            >
              {sortedOffers.length === 0 ? (
                <View style={styles.emptyOffers}>
                  <Text style={styles.emptyOffersTitle}>No nearby requests yet</Text>
                  <Text style={styles.emptyOffersText}>
                    We’ll show new rides here as soon as they arrive.
                  </Text>
                </View>
              ) : (
                sortedOffers.map((offer) => {
                  const secondsLeft = offerCountdowns[offer.id] ?? 15;
                  const pickupDistance = getPickupDistanceKm(offer, driverLocation);
                  const circumference = 2 * Math.PI * 17;
                  return (
                    <Card key={offer.id} variant="dark" style={styles.rideOfferCard}>
                      <View style={styles.rideOfferTop}>
                        <View style={styles.offerFareBadge}>
                          <Text style={styles.offerFareText}>
                            {formatCurrency(offer.estimated_fare)}
                          </Text>
                          <Text style={styles.offerPaymentText}>Cash / UPI</Text>
                        </View>
                        <View style={styles.countdownRing}>
                          <Svg width={42} height={42} viewBox="0 0 42 42">
                            <Circle
                              cx={21}
                              cy={21}
                              r={17}
                              fill="none"
                              stroke={COLORS.slate[700]}
                              strokeWidth={3}
                            />
                            <Circle
                              cx={21}
                              cy={21}
                              r={17}
                              fill="none"
                              stroke="#E11D48"
                              strokeWidth={3}
                              strokeDasharray={circumference}
                              strokeDashoffset={circumference * (1 - secondsLeft / 15)}
                              strokeLinecap="round"
                              transform="rotate(-90 21 21)"
                            />
                          </Svg>
                          <Text style={styles.countdownNumber}>{secondsLeft}</Text>
                        </View>
                      </View>
                      <View style={styles.offerRouteSummary}>
                        <Text style={styles.offerPickupDot}>●</Text>
                        <View style={styles.offerRouteCopy}>
                          <Text numberOfLines={1} style={styles.offerRouteAddress}>
                            {offer.pickup_address}
                          </Text>
                          <Text style={styles.offerDistance}>
                            {pickupDistance === null
                              ? 'Pickup distance unavailable'
                              : `${pickupDistance.toFixed(1)} km away`}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.offerRouteSummary}>
                        <Text style={styles.offerDropDot}>●</Text>
                        <View style={styles.offerRouteCopy}>
                          <Text numberOfLines={1} style={styles.offerRouteAddress}>
                            {offer.dropoff_address}
                          </Text>
                          <Text style={styles.offerDistance}>
                            {offer.distance_km.toFixed(1)} km trip · {offer.ride_code}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.offerActions}>
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={rideActionLoading}
                          onPress={() => void handleDeclineRide(offer.id)}
                          style={styles.skipButton}
                        >
                          <Text style={styles.skipButtonText}>Skip</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          accessibilityRole="button"
                          disabled={rideActionLoading}
                          onPress={() => void handleAcceptRide(offer.id)}
                          style={styles.acceptButton}
                        >
                          {rideActionLoading ? (
                            <ActivityIndicator size="small" color={COLORS.white} />
                          ) : (
                            <Text style={styles.acceptButtonText}>Accept</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                    </Card>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      ) : earnings ? (
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <>
          {!activeRide && !completedRide ? (
            <>
              <View style={styles.metricsGrid}>
                <Card variant="dark" style={styles.metricCard}>
                  <Text style={styles.metricLabel}>TODAY’S EARNINGS</Text>
                  <Text style={[styles.metricValue, { color: COLORS.brand.yellow }]}>
                    {formatCurrency(earnings.earnings_today ?? 0)}
                  </Text>
                </Card>

                <Card variant="dark" style={styles.metricCard}>
                  <Text style={styles.metricLabel}>COMPLETED RIDES</Text>
                  <Text style={styles.metricValue}>{earnings.total_trips}</Text>
                </Card>
              </View>

              {dutyStatusError ? <Text style={styles.errorText}>{dutyStatusError}</Text> : null}
              {rideBoardError ? <Text style={styles.errorText}>{rideBoardError}</Text> : null}

              <Card variant="dark" style={styles.radarCard}>
                <Text style={styles.activeRideTitle}>1 / 6 · GOHOP Captain Duty Radar</Text>
                <DriverRideMap
                  destination="radar"
                  distanceLabel="GPS paused"
                  durationLabel="Turn duty on from the header"
                  isLive={false}
                />
                <Text style={styles.radarHint}>
                  Go on duty from the header to broadcast your location and view nearby requests.
                </Text>
              </Card>
            </>
          ) : null}

          {activeRide ? (
            <Card variant="dark" style={styles.activeRideCard}>
              <Text style={styles.activeRideTitle}>
                {activeRide.status === 'accepted'
                  ? '3 / 6 · Heading to pickup'
                  : activeRide.status === 'driver_arrived'
                    ? '4 / 6 · Waiting for passenger'
                    : '5 / 6 · Ride in progress'} · {activeRide.ride_code}
              </Text>
              <DriverRideMap
                destination={activeRide.status === 'in_progress'
                  ? 'dropoff'
                  : activeRide.status === 'driver_arrived' ? 'waiting' : 'pickup'}
                distanceLabel={
                  activeDirections
                    ? `${activeDirections.distance_km.toFixed(1)} km`
                    : activeRide.status === 'in_progress'
                      ? `${activeRide.distance_km.toFixed(1)} km`
                      : activeRide.status === 'driver_arrived' ? 'At pickup' : 'En route'
                }
                durationLabel={
                  activeRide.status === 'driver_arrived'
                    ? `Waiting ${formatElapsed(waitingSeconds)}`
                    : activeDirections
                      ? `${activeDirections.duration_min} mins`
                      : `${activeRide.duration_mins} mins`
                }
                isLive={driverOnline === true}
                driverLocation={driverLocation}
                pickup={
                  typeof activeRide.pickup_lat === 'number' && typeof activeRide.pickup_lng === 'number'
                    ? { lat: activeRide.pickup_lat, lng: activeRide.pickup_lng }
                    : null
                }
                dropoff={
                  typeof activeRide.dropoff_lat === 'number' && typeof activeRide.dropoff_lng === 'number'
                    ? { lat: activeRide.dropoff_lat, lng: activeRide.dropoff_lng }
                    : null
                }
                polyline={activeDirections?.polyline ?? null}
                vehicleType={activeRide.vehicle_type}
              />
              {activeDirections?.steps?.length ? (
                <View style={styles.navBanner}>
                  <Text style={styles.navBannerLabel}>NEXT TURN</Text>
                  <Text style={styles.navBannerText} numberOfLines={1}>
                    {activeDirections.steps[0].instruction} ·{' '}
                    {formatStepDistance(activeDirections.steps[0].distance_m)}
                  </Text>
                </View>
              ) : null}
              {activeRide.status === 'accepted' && activeRide.counterpart ? (
                <View style={styles.riderSummary}>
                  <Text style={styles.riderName}>{activeRide.counterpart.name}</Text>
                  <Text style={styles.riderRating}>
                    ★ {activeRide.counterpart.rating.toFixed(1)} · {activeRide.counterpart.total_trips} rides
                  </Text>
                </View>
              ) : null}
              {rideActionError ? <Text style={styles.errorText}>{rideActionError}</Text> : null}
              <Text style={styles.metricLabel}>
                {activeRide.status === 'in_progress' ? 'DROP-OFF' : 'PICKUP'}
              </Text>
              <Text style={styles.routeText}>
                {activeRide.status === 'in_progress'
                  ? activeRide.dropoff_address
                  : activeRide.pickup_address}
              </Text>
              {activeRide.status !== 'in_progress' ? (
                <Text style={[styles.metricLabel, styles.dropoffLabel]}>DROP-OFF</Text>
              ) : null}
              {activeRide.status !== 'in_progress' ? (
                <Text style={styles.routeText}>{activeRide.dropoff_address}</Text>
              ) : null}

              {activeRide.status === 'accepted' ? (
                <>
                  <View style={styles.contactActions}>
                    <Button
                      variant="secondary"
                      size="md"
                      onPress={() => setContactModalVisible(true)}
                      style={styles.contactButton}
                    >
                      Call
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      onPress={() => setContactModalVisible(true)}
                      style={styles.contactButton}
                    >
                      Chat
                    </Button>
                  </View>
                  <Button
                    variant="primary"
                    size="md"
                    loading={rideActionLoading}
                    onPress={handleArriveAtPickup}
                  >
                    Arrived at Pickup
                  </Button>
                </>
              ) : null}

              {activeRide.status === 'driver_arrived' ? (
                <View style={styles.pinPanel}>
                  <Text style={styles.waitingLabel}>WAITING · {formatElapsed(waitingSeconds)}</Text>
                  <Text style={styles.pinPrompt}>Enter the passenger’s 4-digit PIN</Text>
                  <View style={styles.pinEntryWrap}>
                    <View style={styles.pinBoxes}>
                      {[0, 1, 2, 3].map((index) => (
                        <View key={index} style={styles.pinDigitBox}>
                          <Text style={styles.pinDigit}>{pinEntry[index] ?? ''}</Text>
                        </View>
                      ))}
                    </View>
                    <TextInput
                      accessibilityLabel="Passenger ride start PIN"
                      value={pinEntry}
                      onChangeText={(value) => {
                        setPinEntry(value.replace(/\D/g, '').slice(0, 4));
                        setRideActionError(null);
                      }}
                      keyboardType="number-pad"
                      maxLength={4}
                      style={styles.pinInputOverlay}
                    />
                  </View>
                  <Button
                    variant="primary"
                    size="md"
                    loading={rideActionLoading}
                    onPress={handleStartRide}
                  >
                    Verify PIN & Start Trip
                  </Button>
                </View>
              ) : null}

              {canCancelActiveRide ? (
                <Button
                  variant="destructive"
                  size="md"
                  loading={rideActionLoading}
                  onPress={() => setCancellationVisible(true)}
                >
                  Cancel ride
                </Button>
              ) : null}

              {activeRide.status === 'in_progress' ? (
                <View style={styles.tripActions}>
                  <View style={styles.lockedFare}>
                    <Text style={styles.metricLabel}>FARE LOCKED</Text>
                    <Text style={styles.lockedFareValue}>
                      {formatCurrency(activeRide.estimated_fare)}
                    </Text>
                  </View>
                  <Button
                    variant="destructive"
                    size="sm"
                    onPress={() => {
                      void Linking.openURL('tel:112').catch(() =>
                        Alert.alert('SOS', 'Calling emergency services is not available on this device.')
                      );
                    }}
                  >
                    SOS · Emergency
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    loading={rideActionLoading}
                    onPress={handleCompleteRide}
                  >
                    Complete Trip & Collect {formatCurrency(activeRide.estimated_fare)}
                  </Button>
                </View>
              ) : null}
            </Card>
          ) : null}

          {completedRide ? (
            <>
              <DriverRideMap
                destination="dropoff"
                distanceLabel={`${completedRide.distance_km.toFixed(1)} km`}
                durationLabel="Trip complete"
                isLive={false}
              />
              <Card variant="dark" style={styles.completionCard}>
                <Text style={styles.activeRideTitle}>
                  6 / 6 · Ride completed · {completedRide.ride_code}
                </Text>
                <View style={styles.receipt}>
                  <Text style={styles.receiptLabel}>FINAL FARE</Text>
                  <Text style={styles.receiptFare}>{formatCurrency(completedFare)}</Text>
                  <Text style={styles.receiptStatus}>
                    {paymentCollected
                      ? `${paymentMethod === 'cash' ? 'Cash' : 'UPI'} payment collected`
                      : 'Payment due'}
                  </Text>
                </View>

                {!paymentCollected ? (
                  <>
                    <Text style={styles.metricLabel}>COLLECT PAYMENT</Text>
                    <View style={styles.contactActions}>
                      <Button
                        variant={paymentMethod === 'cash' ? 'primary' : 'secondary'}
                        size="sm"
                        onPress={() => setPaymentMethod('cash')}
                        style={styles.contactButton}
                      >
                        Cash
                      </Button>
                      <Button
                        variant={paymentMethod === 'upi' ? 'primary' : 'secondary'}
                        size="sm"
                        onPress={() => setPaymentMethod('upi')}
                        style={styles.contactButton}
                      >
                        UPI
                      </Button>
                    </View>
                    {paymentMethod === 'upi' ? (
                      process.env.EXPO_PUBLIC_UPI_ID ? (
                        <View style={styles.qrPanel}>
                          <QRCode
                            value={`upi://pay?pa=${encodeURIComponent(process.env.EXPO_PUBLIC_UPI_ID)}&pn=GOHOP&am=${completedFare.toFixed(2)}&cu=INR&tn=${encodeURIComponent(completedRide.ride_code)}`}
                            size={156}
                          />
                          <Text style={styles.qrHint}>Scan to pay {formatCurrency(completedFare)}</Text>
                        </View>
                      ) : (
                        <Text style={styles.paymentHint}>
                          UPI QR is not configured. Set EXPO_PUBLIC_UPI_ID or collect cash.
                        </Text>
                      )
                    ) : null}
                    {completionError ? <Text style={styles.errorText}>{completionError}</Text> : null}
                    <Button
                      variant="success"
                      size="md"
                      loading={rideActionLoading}
                      disabled={paymentMethod === 'upi' && !process.env.EXPO_PUBLIC_UPI_ID}
                      onPress={handleCollectPayment}
                    >
                      {paymentMethod === 'cash' ? 'Confirm Cash Collected' : 'Confirm UPI Received'}
                    </Button>
                  </>
                ) : (
                  <>
                    <Text style={styles.metricLabel}>RATE YOUR RIDER</Text>
                    <View style={styles.ratingRow}>
                      {[1, 2, 3, 4, 5].map((rating) => (
                        <TouchableOpacity
                          key={rating}
                          accessibilityRole="button"
                          accessibilityLabel={`Rate rider ${rating} stars`}
                          onPress={() => setSelectedRating(rating)}
                        >
                          <Text style={[styles.ratingStar, rating <= selectedRating && styles.ratingStarSelected]}>
                            ★
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    {completionError ? <Text style={styles.errorText}>{completionError}</Text> : null}
                    <Button
                      variant="primary"
                      size="md"
                      loading={rideActionLoading}
                      onPress={handleBackToRadar}
                    >
                      Back to Duty Radar
                    </Button>
                  </>
                )}
              </Card>
            </>
          ) : null}
        </>
      </ScrollView>
      ) : null}

      {activeRide ? (
        <RideInteractionModal
          visible={contactModalVisible}
          rideId={activeRide.id}
          role="driver"
          counterpart={activeRide.counterpart}
          pickupAddress={activeRide.pickup_address}
          dropoffAddress={activeRide.dropoff_address}
          onClose={() => setContactModalVisible(false)}
        />
      ) : null}
      {activeRide && canCancelActiveRide ? (
        <RideCancellationModal
          visible={cancellationVisible}
          rideId={activeRide.id}
          onClose={() => setCancellationVisible(false)}
          onCancelled={handleDriverRideCancelled}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate[900] },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  headerDutyControl: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  headerDutyText: { color: COLORS.white, fontSize: 10, fontWeight: '900' },
  radarScreen: { flex: 1, padding: 10, gap: 10 },
  radarMapPane: { flex: 1, minHeight: 0, position: 'relative' },
  radarCounter: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.white,
  },
  radarCounterText: { color: COLORS.slate[900], fontSize: 11, fontWeight: '900' },
  liveRefresh: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  liveRefreshText: { color: '#15803D', fontSize: 9, fontWeight: '900' },
  offerQueue: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    padding: 10,
    backgroundColor: COLORS.slate[950],
    borderWidth: 1,
    borderColor: COLORS.slate[800],
  },
  offerQueueHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  offerQueueTitle: { color: COLORS.white, fontSize: 13, fontWeight: '900' },
  offerQueueSubtitle: { color: COLORS.slate[400], fontSize: 10, fontWeight: '700' },
  mockGpsNotice: { color: '#FBBF24', fontSize: 9, fontWeight: '900', marginBottom: 5 },
  offerList: { flex: 1 },
  offerListContent: { gap: 8, paddingBottom: 4 },
  emptyOffers: { flex: 1, minHeight: 90, alignItems: 'center', justifyContent: 'center', gap: 5 },
  emptyOffersTitle: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  emptyOffersText: { color: COLORS.slate[400], fontSize: 11, textAlign: 'center' },
  rideOfferCard: { gap: 8, padding: 11 },
  rideOfferTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  offerFareBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(22,163,74,0.14)',
  },
  offerFareText: { color: COLORS.white, fontSize: 16, fontWeight: '900' },
  offerPaymentText: { color: '#86EFAC', fontSize: 10, fontWeight: '800' },
  countdownRing: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  countdownNumber: { position: 'absolute', color: COLORS.white, fontSize: 12, fontWeight: '900' },
  offerRouteSummary: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  offerPickupDot: { color: '#22C55E', fontSize: 13, lineHeight: 17 },
  offerDropDot: { color: '#E11D48', fontSize: 13, lineHeight: 17 },
  offerRouteCopy: { flex: 1, gap: 1 },
  offerRouteAddress: { color: COLORS.slate[100], fontSize: 11, fontWeight: '700' },
  offerDistance: { color: COLORS.slate[400], fontSize: 10, fontWeight: '600' },
  offerActions: { flexDirection: 'row', gap: 8, marginTop: 1 },
  skipButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[800],
  },
  skipButtonText: { color: COLORS.slate[200], fontSize: 12, fontWeight: '800' },
  acceptButton: {
    flex: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: '#E11D48',
  },
  acceptButtonText: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: { width: '48.3%', gap: 4, padding: 14 },
  metricLabel: { fontSize: 10, fontWeight: '700', color: COLORS.slate[400], letterSpacing: 0.6 },
  metricValue: { fontSize: 20, fontWeight: '800', color: COLORS.white, marginTop: 2 },
  stateCard: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  stateText: { fontSize: 13, color: COLORS.slate[300], textAlign: 'center' },
  errorText: { fontSize: 12, color: COLORS.semantic.rose400, textAlign: 'center' },
  activeRideCard: { gap: 8, padding: 16 },
  radarCard: { gap: 10, padding: 14 },
  radarHint: { fontSize: 12, color: COLORS.slate[300], lineHeight: 18 },
  riderSummary: {
    padding: 12,
    gap: 4,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[900],
  },
  riderName: { color: COLORS.white, fontSize: 15, fontWeight: '800' },
  riderRating: { color: COLORS.brand.yellow, fontSize: 11, fontWeight: '700' },
  activeRideTitle: { fontSize: 15, color: COLORS.white, fontWeight: '800', marginBottom: 3 },
  routeText: { color: COLORS.slate[200], fontSize: 13, fontWeight: '600' },
  dropoffLabel: { marginTop: 6 },
  contactActions: { flexDirection: 'row', gap: 10 },
  contactButton: { flex: 1 },
  pinPanel: {
    gap: 10,
    padding: 14,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.slate[900],
    borderWidth: 1,
    borderColor: COLORS.slate[800],
  },
  waitingLabel: { color: COLORS.brand.yellow, fontSize: 11, fontWeight: '900' },
  pinPrompt: { color: COLORS.slate[200], fontSize: 12, fontWeight: '700' },
  pinEntryWrap: { width: 220, height: 54, alignSelf: 'center', justifyContent: 'center' },
  pinBoxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  pinDigitBox: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
  },
  pinDigit: { color: COLORS.slate[900], fontSize: 23, fontWeight: '900' },
  pinInputOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    opacity: 0.02,
  },
  tripActions: { gap: 10 },
  lockedFare: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    padding: 12,
    backgroundColor: COLORS.slate[900],
  },
  lockedFareValue: { color: COLORS.brand.yellow, fontSize: 19, fontWeight: '900' },
  completionCard: { gap: 12, padding: 16 },
  receipt: {
    alignItems: 'center',
    gap: 4,
    padding: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.slate[900],
  },
  receiptLabel: { color: COLORS.slate[400], fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  receiptFare: { color: COLORS.white, fontSize: 30, fontWeight: '900' },
  receiptStatus: { color: COLORS.brand.green, fontSize: 12, fontWeight: '800' },
  qrPanel: {
    alignItems: 'center',
    gap: 9,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
  },
  qrHint: { color: COLORS.slate[700], fontSize: 12, fontWeight: '700' },
  paymentHint: { color: COLORS.slate[300], fontSize: 12, lineHeight: 18 },
  ratingRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingVertical: 5 },
  ratingStar: { color: COLORS.slate[600], fontSize: 34 },
  ratingStarSelected: { color: COLORS.brand.yellow },
  navBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.slate[900],
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  navBannerLabel: {
    color: COLORS.brand.yellow,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  navBannerText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
});
