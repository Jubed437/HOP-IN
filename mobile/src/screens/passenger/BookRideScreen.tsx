import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  LocateFixed,
  MapPin,
  Navigation,
  Route,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { Button } from '../../components/ui/Button';
import { LiveRouteMap } from '../../components/common/LiveRouteMap';
import { RideCancellationModal } from '../../components/common/RideCancellationModal';
import { RideInteractionModal } from '../../components/common/RideInteractionModal';
import {
  estimateFare,
  fetchDirections,
  fetchRide,
  fetchPassengerStartPin,
  geocodeAddress,
  openAuthenticatedWebSocket,
  reverseGeocodeLocation,
  searchLocationSuggestions,
  setAuthToken,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRideStore } from '../../stores/useRideStore';
import { DirectionsRoute, FareEstimate, GeocodedLocation, LatLng } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { formatStepDistance, getCurrentGpsPosition } from '../../utils/liveLocation';
import { swapRoute } from '../../utils/routeSwap';
import { playRideNotificationSound } from '../../utils/rideNotificationSound';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const VEHICLE_EMOJI: Record<string, string> = {
  bike: '🏍️',
  auto: '🛺',
  cab_economy: '🚗',
  cab_premium: '🚘',
};

export const BookRideScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { isAuthenticated, token, logout } = useAuthStore();
  const {
    pickup,
    dropoff,
    selectedRideType,
    status,
    rideCode,
    ride,
    error: rideError,
    setPickup,
    setDropoff,
    setSelectedRideType,
    requestRide,
    setRide,
  } = useRideStore();

  const [pickupText, setPickupText] = React.useState(pickup?.address || '');
  const [dropoffText, setDropoffText] = React.useState(dropoff?.address || '');
  const [fareOptions, setFareOptions] = React.useState<FareEstimate[]>([]);
  const [fareError, setFareError] = React.useState<string | null>(null);
  const [faresLoading, setFaresLoading] = React.useState(false);
  const [geocoding, setGeocoding] = React.useState(false);
  const [rideRefreshError, setRideRefreshError] = React.useState<string | null>(null);
  const [dismissedRideId, setDismissedRideId] = React.useState<string | null>(null);
  const [startPin, setStartPin] = React.useState<string | null>(null);
  const [cancellationVisible, setCancellationVisible] = React.useState(false);
  const [activeLocationField, setActiveLocationField] =
    React.useState<'pickup' | 'dropoff' | null>(null);
  const [locationSuggestions, setLocationSuggestions] = React.useState<GeocodedLocation[]>([]);
  const [suggestionsLoading, setSuggestionsLoading] = React.useState(false);
  const [suggestionsError, setSuggestionsError] = React.useState<string | null>(null);
  const [userLocation, setUserLocation] = React.useState<LatLng | null>(null);
  const [detectingGps, setDetectingGps] = React.useState(false);
  const [driverLiveLocation, setDriverLiveLocation] = React.useState<LatLng | null>(null);
  const [directions, setDirections] = React.useState<DirectionsRoute | null>(null);
  const [directionsOpen, setDirectionsOpen] = React.useState(false);
  const [tripDetailsOpen, setTripDetailsOpen] = React.useState(false);
  const [progressTrackWidth, setProgressTrackWidth] = React.useState(260);
  const progressAnim = React.useRef(new Animated.Value(0)).current;
  const hasEditedPickupRef = React.useRef(false);
  const suggestionRequestId = React.useRef(0);
  const playedConfirmationRideId = React.useRef<string | null>(null);

  React.useEffect(() => {
    let active = true;
    void getCurrentGpsPosition()
      .then(async (res) => {
        if (!active) return;
        setUserLocation(res.coords);
        if (hasEditedPickupRef.current || useRideStore.getState().pickup) {
          return;
        }
        setDetectingGps(true);
        let resolved: GeocodedLocation;
        try {
          resolved = await reverseGeocodeLocation(res.coords.lat, res.coords.lng);
        } catch {
          resolved = {
            address: `Current Location (${res.coords.lat.toFixed(5)}, ${res.coords.lng.toFixed(5)})`,
            lat: res.coords.lat,
            lng: res.coords.lng,
            city: null,
            postal_code: null,
          };
        }
        if (!active || hasEditedPickupRef.current || useRideStore.getState().pickup) {
          return;
        }
        setPickup({
          address: resolved.address,
          city: resolved.city ?? undefined,
          postal_code: resolved.postal_code,
          lat: resolved.lat,
          lng: resolved.lng,
        });
        setPickupText(resolved.address);
      })
      .catch(() => {
        // Silent background GPS probe; user can still tap GPS button explicitly
      })
      .finally(() => {
        if (active) setDetectingGps(false);
      });
    return () => {
      active = false;
    };
  }, [setPickup]);

  React.useEffect(() => {
    if (status !== 'searching') {
      progressAnim.stopAnimation();
      progressAnim.setValue(0);
      setTripDetailsOpen(false);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1400,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      })
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [progressAnim, status]);

  React.useEffect(() => {
    setPickupText(pickup?.address || '');
    setDropoffText(dropoff?.address || '');
  }, [pickup?.address, dropoff?.address]);

  const locationQuery =
    activeLocationField === 'pickup'
      ? pickupText
      : activeLocationField === 'dropoff'
        ? dropoffText
        : '';

  React.useEffect(() => {
    const query = locationQuery.trim();
    if (!activeLocationField || query.length < 2) {
      setLocationSuggestions([]);
      setSuggestionsLoading(false);
      setSuggestionsError(null);
      return undefined;
    }

    const requestId = ++suggestionRequestId.current;
    setSuggestionsLoading(true);
    setSuggestionsError(null);
    const timer = setTimeout(() => {
      void searchLocationSuggestions(query, userLocation)
        .then((suggestions) => {
          if (suggestionRequestId.current === requestId) {
            setLocationSuggestions(suggestions);
          }
        })
        .catch((error: unknown) => {
          if (suggestionRequestId.current === requestId) {
            setLocationSuggestions([]);
            setSuggestionsError(
              error instanceof Error ? error.message : 'Unable to load address suggestions.'
            );
          }
        })
        .finally(() => {
          if (suggestionRequestId.current === requestId) {
            setSuggestionsLoading(false);
          }
        });
    }, 350);

    return () => {
      clearTimeout(timer);
      if (suggestionRequestId.current === requestId) {
        suggestionRequestId.current += 1;
      }
    };
  }, [activeLocationField, locationQuery]);

  const hasCoordinates =
    !!pickup &&
    !!dropoff &&
    Number.isFinite(pickup.lat) &&
    Number.isFinite(pickup.lng) &&
    Number.isFinite(dropoff.lat) &&
    Number.isFinite(dropoff.lng);

  React.useEffect(() => {
    if (
      !pickup ||
      !dropoff ||
      typeof pickup.lat !== 'number' ||
      typeof pickup.lng !== 'number' ||
      typeof dropoff.lat !== 'number' ||
      typeof dropoff.lng !== 'number' ||
      !Number.isFinite(pickup.lat) ||
      !Number.isFinite(pickup.lng) ||
      !Number.isFinite(dropoff.lat) ||
      !Number.isFinite(dropoff.lng)
    ) {
      setDirections(null);
      return undefined;
    }

    let active = true;
    const mode = selectedRideType === 'bike' ? 'bike' : selectedRideType === 'auto' ? 'auto' : 'driving';
    void fetchDirections(
      { lat: pickup.lat, lng: pickup.lng },
      { lat: dropoff.lat, lng: dropoff.lng },
      mode
    )
      .then((route) => {
        if (active) setDirections(route);
      })
      .catch(() => {
        if (active) setDirections(null);
      });

    return () => {
      active = false;
    };
  }, [dropoff?.lat, dropoff?.lng, pickup?.lat, pickup?.lng, selectedRideType]);

  const handleUseCurrentLocation = async (field: 'pickup' | 'dropoff' = 'pickup') => {
    setDetectingGps(true);
    setFareError(null);
    setSuggestionsError(null);
    try {
      const { coords } = await getCurrentGpsPosition();
      setUserLocation(coords);
      let resolved: GeocodedLocation;
      try {
        resolved = await reverseGeocodeLocation(coords.lat, coords.lng);
      } catch {
        resolved = {
          address: `Current Location (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
          lat: coords.lat,
          lng: coords.lng,
          city: null,
          postal_code: null,
        };
      }
      const nextLoc = {
        address: resolved.address,
        city: resolved.city ?? undefined,
        postal_code: resolved.postal_code,
        lat: resolved.lat,
        lng: resolved.lng,
      };
      if (field === 'pickup') {
        setPickup(nextLoc);
        setPickupText(resolved.address);
      } else {
        setDropoff(nextLoc);
        setDropoffText(resolved.address);
      }
      setActiveLocationField(null);
      setLocationSuggestions([]);
    } catch (error: unknown) {
      setFareError(
        error instanceof Error ? error.message : 'Unable to detect your live GPS location.'
      );
    } finally {
      setDetectingGps(false);
    }
  };

  const loadFares = React.useCallback(async () => {
    if (
      !pickup ||
      !dropoff ||
      typeof pickup.lat !== 'number' ||
      typeof pickup.lng !== 'number' ||
      typeof dropoff.lat !== 'number' ||
      typeof dropoff.lng !== 'number' ||
      !Number.isFinite(pickup.lat) ||
      !Number.isFinite(pickup.lng) ||
      !Number.isFinite(dropoff.lat) ||
      !Number.isFinite(dropoff.lng)
    ) {
      setFareOptions([]);
      setFaresLoading(false);
      return;
    }
    setFaresLoading(true);
    setFareError(null);
    try {
      const estimates = await estimateFare({
        pickup: { address: pickup.address, lat: pickup.lat, lng: pickup.lng, city: pickup.city },
        dropoff: {
          address: dropoff.address,
          lat: dropoff.lat,
          lng: dropoff.lng,
          city: dropoff.city,
        },
      });
      setFareOptions(estimates);
      if (estimates.length) {
        setSelectedRideType(estimates[0].id);
      }
    } catch (error: unknown) {
      setFareError(error instanceof Error ? error.message : 'Unable to estimate fares.');
    } finally {
      setFaresLoading(false);
    }
  }, [dropoff, pickup, setSelectedRideType]);

  React.useEffect(() => {
    loadFares();
  }, [loadFares]);

  React.useEffect(() => {
    if (
      !ride ||
      !['searching', 'accepted', 'driver_arrived', 'in_progress'].includes(ride.status)
    ) return undefined;
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let retryCount = 0;
    let hydrationInFlight = false;
    let socket: WebSocket | null = null;

    const loadAcceptedRide = async () => {
      if (hydrationInFlight) return;
      hydrationInFlight = true;
      try {
        const latestRide = await fetchRide(ride.id);
        if (active) {
          setRide(latestRide);
          setRideRefreshError(null);
        }
      } catch (error: unknown) {
        if (active) {
          setRideRefreshError(error instanceof Error ? error.message : 'Unable to load confirmed ride details.');
        }
      } finally {
        hydrationInFlight = false;
      }
    };

    const scheduleReconnect = () => {
      const delay = Math.min(1000 * 2 ** retryCount, 15000);
      retryCount += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    const connect = () => {
      if (!active) return;
      try {
        socket = openAuthenticatedWebSocket(`/ws/rides/${encodeURIComponent(ride.id)}`);
      } catch (error: unknown) {
        setRideRefreshError(error instanceof Error ? error.message : 'Unable to connect to ride updates.');
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        retryCount = 0;
        setRideRefreshError(null);
      };
      socket.onmessage = (event) => {
        let message: { type?: unknown; status?: unknown; lat?: unknown; lng?: unknown };
        try {
          message = JSON.parse(String(event.data)) as {
            type?: unknown;
            status?: unknown;
            lat?: unknown;
            lng?: unknown;
          };
        } catch {
          setRideRefreshError('Received an invalid ride update.');
          return;
        }

        if (
          message.type === 'driver_location' &&
          typeof message.lat === 'number' &&
          typeof message.lng === 'number' &&
          Number.isFinite(message.lat) &&
          Number.isFinite(message.lng)
        ) {
          setDriverLiveLocation({ lat: message.lat, lng: message.lng });
        } else if (
          message.type === 'ride_accepted' ||
          message.type === 'ride_status' ||
          (message.type === 'ride_state' && message.status !== 'searching')
        ) {
          void loadAcceptedRide();
        } else if (message.type === 'ride_cancelled') {
          setDriverLiveLocation(null);
          setRide(null);
          setFareError('This ride was cancelled. You can request another ride.');
        }
      };
      socket.onclose = () => {
        if (active) {
          setRideRefreshError('Connection lost. Reconnecting for ride updates...');
          scheduleReconnect();
        }
      };
    };

    connect();
    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [ride?.id, ride?.status, setRide]);

  React.useEffect(() => {
    if (!ride || ride.status !== 'driver_arrived') {
      setStartPin(null);
      return undefined;
    }
    let active = true;
    void fetchPassengerStartPin(ride.id)
      .then((pin) => {
        if (active) setStartPin(pin);
      })
      .catch((error: unknown) => {
        if (active) {
          setRideRefreshError(
            error instanceof Error ? error.message : 'Unable to load your ride start PIN.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, [ride?.id, ride?.status]);

  React.useEffect(() => {
    if (
      ride?.status === 'accepted' &&
      ride.counterpart &&
      playedConfirmationRideId.current !== ride.id
    ) {
      playedConfirmationRideId.current = ride.id;
      void playRideNotificationSound().catch((error: unknown) => {
        console.warn('Unable to play ride confirmation sound.', error);
      });
    }
  }, [ride?.counterpart, ride?.id, ride?.status]);

  const selectedOption = fareOptions.find((option) => option.id === selectedRideType);
  const confirmationVisible =
    ride?.status === 'accepted' && dismissedRideId !== ride.id;
  const canCancelRide =
    !!ride && ['searching', 'accepted', 'driver_arriving', 'driver_arrived'].includes(ride.status);

  const requestCancellation = () => {
    if (!ride) return;
    setDismissedRideId(ride.id);
    setCancellationVisible(true);
  };

  const selectLocationSuggestion = (
    field: 'pickup' | 'dropoff',
    suggestion: GeocodedLocation
  ) => {
    const location = {
      address: suggestion.address,
      city: suggestion.city ?? undefined,
      postal_code: suggestion.postal_code,
      lat: suggestion.lat,
      lng: suggestion.lng,
    };
    if (field === 'pickup') {
      setPickup(location);
      setPickupText(suggestion.address);
    } else {
      setDropoff(location);
      setDropoffText(suggestion.address);
    }
    setActiveLocationField(null);
    setLocationSuggestions([]);
    setSuggestionsError(null);
    setFareError(null);
    Keyboard.dismiss();
  };

  const swapLocations = () => {
    const [nextPickup, nextDropoff] = swapRoute(pickup, dropoff);
    const [nextPickupText, nextDropoffText] = swapRoute(pickupText, dropoffText);
    setPickup(nextPickup);
    setDropoff(nextDropoff);
    setPickupText(nextPickupText);
    setDropoffText(nextDropoffText);
    setActiveLocationField(null);
    setLocationSuggestions([]);
    setSuggestionsError(null);
    setFareOptions([]);
    setFareError(null);
    Keyboard.dismiss();
  };

  const renderLocationSuggestions = (field: 'pickup' | 'dropoff') => {
    if (activeLocationField !== field || locationQuery.trim().length < 2) return null;
    return (
      <View style={styles.suggestionsPanel}>
        {suggestionsLoading ? (
          <View style={styles.suggestionState}>
            <ActivityIndicator size="small" color={COLORS.brand.navy} />
            <Text style={styles.suggestionStateText}>Finding nearby places...</Text>
          </View>
        ) : suggestionsError ? (
          <Text style={styles.suggestionStateText}>{suggestionsError}</Text>
        ) : locationSuggestions.length ? (
          locationSuggestions.map((suggestion, index) => (
            <TouchableOpacity
              key={`${suggestion.lat}-${suggestion.lng}-${index}`}
              accessibilityRole="button"
              onPress={() => selectLocationSuggestion(field, suggestion)}
              style={styles.suggestionRow}
            >
              <MapPin size={16} color={COLORS.brand.navy} />
              <View style={styles.suggestionCopy}>
                <Text numberOfLines={1} style={styles.suggestionAddress}>
                  {suggestion.address}
                </Text>
                <Text numberOfLines={1} style={styles.suggestionMeta}>
                  {[
                    suggestion.city,
                    suggestion.postal_code ? `PIN ${suggestion.postal_code}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Address'}
                </Text>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <Text style={styles.suggestionStateText}>No matching locations found.</Text>
        )}
      </View>
    );
  };

  const handleConfirm = async () => {
    setFareError(null);
    if (!isAuthenticated || !token) {
      navigation.navigate('Login');
      return;
    }
    setAuthToken(token);
    if (!pickupText.trim() || !dropoffText.trim()) {
      setFareError('Enter both pickup and destination addresses.');
      return;
    }
    if (!hasCoordinates || !pickup || !dropoff) {
      setGeocoding(true);
      setFareError(null);
      try {
        const [resolvedPickup, resolvedDropoff] = await Promise.all([
          geocodeAddress(pickupText.trim()),
          geocodeAddress(dropoffText.trim()),
        ]);
        setPickup({
          address: resolvedPickup.address,
          city: resolvedPickup.city ?? undefined,
          postal_code: resolvedPickup.postal_code,
          lat: resolvedPickup.lat,
          lng: resolvedPickup.lng,
        });
        setDropoff({
          address: resolvedDropoff.address,
          city: resolvedDropoff.city ?? undefined,
          postal_code: resolvedDropoff.postal_code,
          lat: resolvedDropoff.lat,
          lng: resolvedDropoff.lng,
        });
        setPickupText(resolvedPickup.address);
        setDropoffText(resolvedDropoff.address);
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unable to find these locations.';
        if (/not authenticated|invalid.*token|expired token/i.test(message)) {
          logout();
          navigation.navigate('Login');
          return;
        }
        setFareError(message);
      } finally {
        setGeocoding(false);
      }
      return;
    }
    if (!selectedOption) {
      setFareError('A backend fare estimate is required before requesting a ride.');
      return;
    }
    setPickup({ ...pickup, address: pickupText.trim() });
    setDropoff({ ...dropoff, address: dropoffText.trim() });
    await requestRide();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerContainer}>
          {/* Real Interactive Map Canvas (OSM / Leaflet on Web, Projected Live Map on Native) */}
          <View style={styles.mapContainer}>
            <View style={StyleSheet.absoluteFill}>
              <LiveRouteMap
                fill
                pickup={
                  typeof pickup?.lat === 'number' && typeof pickup?.lng === 'number'
                    ? { lat: pickup.lat, lng: pickup.lng }
                    : null
                }
                dropoff={
                  typeof dropoff?.lat === 'number' && typeof dropoff?.lng === 'number'
                    ? { lat: dropoff.lat, lng: dropoff.lng }
                    : null
                }
                userLocation={userLocation}
                driverLocation={driverLiveLocation}
                vehicleType={selectedRideType}
                polyline={directions?.polyline ?? null}
              />
            </View>

            {/* Floating Top Overlay Bar */}
            <View style={styles.mapTopBar}>
              <TouchableOpacity
                onPress={() =>
                  navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Landing')
                }
                style={styles.mapFloatBtn}
                activeOpacity={0.85}
              >
                <ArrowLeft size={16} color="#F8FAFC" />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityLabel="Detect current GPS location"
                onPress={() => void handleUseCurrentLocation('pickup')}
                style={styles.mapFloatBtn}
                activeOpacity={0.85}
                disabled={detectingGps}
              >
                {detectingGps ? (
                  <ActivityIndicator size="small" color={COLORS.brand.yellow} />
                ) : (
                  <LocateFixed size={16} color={COLORS.brand.yellow} />
                )}
              </TouchableOpacity>
            </View>

            {!hasCoordinates ? (
              <View style={styles.mapEmpty} pointerEvents="none">
                <Text style={styles.mapEmptyText}>
                  Add pickup and destination to preview live route & directions
                </Text>
              </View>
            ) : null}

            {/* Map Bottom Row: route distance, ETA, and directions toggle */}
            <View style={styles.mapBottomBar}>
              <View style={styles.etaBadge}>
                <Text style={styles.etaBadgeText}>
                  {directions
                    ? `${directions.distance_km.toFixed(1)} km • ${directions.duration_min} mins`
                    : selectedOption
                      ? `${selectedOption.distanceKm.toFixed(1)} km • ${selectedOption.estimatedTimeMin} mins`
                      : faresLoading
                        ? 'Calculating route...'
                        : `${pickupText || 'Pickup'} → ${dropoffText || 'Destination'}`}
                </Text>
              </View>
              {directions?.steps?.length ? (
                <TouchableOpacity
                  onPress={() => setDirectionsOpen((open) => !open)}
                  style={styles.directionsPill}
                  activeOpacity={0.85}
                >
                  <Route size={13} color={COLORS.brand.navy} />
                  <Text style={styles.directionsPillText}>Directions</Text>
                  {directionsOpen ? (
                    <ChevronUp size={13} color={COLORS.brand.navy} />
                  ) : (
                    <ChevronDown size={13} color={COLORS.brand.navy} />
                  )}
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {directionsOpen && directions?.steps?.length ? (
            <View style={styles.directionsDrawer}>
              <Text style={styles.directionsHeader}>
                Turn-by-turn directions ({directions.distance_km.toFixed(1)} km ·{' '}
                {directions.duration_min} mins)
              </Text>
              {directions.steps.slice(0, 6).map((step, index) => (
                <View key={`${index}-${step.instruction}`} style={styles.directionStepRow}>
                  <Text style={styles.directionStepIndex}>{index + 1}</Text>
                  <Text style={styles.directionStepText}>{step.instruction}</Text>
                  <Text style={styles.directionStepDist}>
                    {formatStepDistance(step.distance_m)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <View style={styles.sheetOverlap}>
            {status === 'searching' ? (
              <View style={styles.searchingCard}>
                <View style={styles.searchingTopRow}>
                  <View style={styles.searchingTitleGroup}>
                    <View style={styles.searchingBadgeRow}>
                      <View style={styles.searchingPulseDot} />
                      <Text style={styles.searchingEyebrow}>SEARCHING IN PROGRESS</Text>
                    </View>
                    <Text style={styles.searchingTitle}>
                      Finding your {selectedOption?.title ?? 'ride'}...
                    </Text>
                    <Text style={styles.searchingSubtitle}>
                      Connecting with nearby drivers. Waiting for driver approval.
                    </Text>
                  </View>
                  <View style={styles.searchingFareBox}>
                    <Text style={styles.searchingFareLabel}>Total Fare</Text>
                    <Text style={styles.searchingFareValue}>
                      {formatCurrency(
                        ride?.estimated_fare ?? selectedOption?.estimatedFare ?? 0
                      )}
                    </Text>
                  </View>
                </View>

                <View
                  style={styles.progressTrack}
                  onLayout={(event) => {
                    const width = event.nativeEvent.layout.width;
                    if (width > 0) setProgressTrackWidth(width);
                  }}
                >
                  <Animated.View
                    style={[
                      styles.progressFill,
                      {
                        width: Math.max(64, progressTrackWidth * 0.36),
                        transform: [
                          {
                            translateX: progressAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [
                                -Math.max(64, progressTrackWidth * 0.36),
                                progressTrackWidth,
                              ],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                </View>

                <View style={styles.searchingMetaRow}>
                  <Text style={styles.searchingMetaText}>
                    {VEHICLE_EMOJI[ride?.vehicle_type ?? selectedRideType] || '🚗'}{' '}
                    {selectedOption?.title ?? 'City Ride'}
                    {directions
                      ? ` · ${directions.distance_km.toFixed(1)} km · ${directions.duration_min} mins`
                      : selectedOption
                        ? ` · ${selectedOption.distanceKm.toFixed(1)} km`
                        : ''}
                  </Text>
                  {rideCode ? (
                    <Text style={styles.searchingCodeText}>#{rideCode}</Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Toggle trip details"
                  onPress={() => setTripDetailsOpen((open) => !open)}
                  activeOpacity={0.85}
                  style={styles.tripDetailsBtn}
                >
                  <View style={styles.tripDetailsBtnLeft}>
                    <Route size={16} color={COLORS.brand.navy} />
                    <Text style={styles.tripDetailsBtnText}>Trip Details</Text>
                  </View>
                  {tripDetailsOpen ? (
                    <ChevronUp size={18} color={COLORS.brand.navy} />
                  ) : (
                    <ChevronDown size={18} color={COLORS.brand.navy} />
                  )}
                </TouchableOpacity>

                {tripDetailsOpen ? (
                  <View style={styles.tripDetailsCard}>
                    <View style={styles.tripDetailRow}>
                      <View style={[styles.tripDetailDot, { backgroundColor: COLORS.brand.green }]} />
                      <View style={styles.tripDetailCopy}>
                        <Text style={styles.tripDetailLabel}>PICK-UP</Text>
                        <Text style={styles.tripDetailValue}>
                          {ride?.pickup_address || pickup?.address || pickupText || 'Current location'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.tripDetailDivider} />
                    <View style={styles.tripDetailRow}>
                      <View style={[styles.tripDetailDot, { backgroundColor: COLORS.brand.yellow }]} />
                      <View style={styles.tripDetailCopy}>
                        <Text style={styles.tripDetailLabel}>DROP-OFF</Text>
                        <Text style={styles.tripDetailValue}>
                          {ride?.dropoff_address || dropoff?.address || dropoffText || 'Selected destination'}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.tripDetailTotalRow}>
                      <Text style={styles.tripDetailTotalLabel}>Total Amount</Text>
                      <Text style={styles.tripDetailTotalValue}>
                        {formatCurrency(
                          ride?.estimated_fare ?? selectedOption?.estimatedFare ?? 0
                        )}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {rideRefreshError ? <Text style={styles.errorText}>{rideRefreshError}</Text> : null}
                {rideError ? <Text style={styles.errorText}>{rideError}</Text> : null}

                {canCancelRide ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    fullWidth
                    onPress={requestCancellation}
                  >
                    Cancel ride
                  </Button>
                ) : null}
              </View>
            ) : status !== 'idle' ? (
              <View style={styles.rideStatusCard}>
                <View style={styles.rideStatusHeading}>
                  <CheckCircle2 size={20} color={COLORS.brand.greenDark} />
                  <Text style={styles.rideStatusTitle}>Ride confirmed</Text>
                </View>
                <Text style={styles.rideStatusText}>
                  {`Status: ${status.replace(/_/g, ' ')}`}
                </Text>
                {rideCode ? <Text style={styles.rideStatusText}>Ride code: {rideCode}</Text> : null}
                {ride?.counterpart && status === 'accepted' ? (
                  <Text style={styles.rideStatusText}>
                    Driver confirmed: {ride.counterpart.name}
                    {ride.counterpart.rating ? ` · ★ ${ride.counterpart.rating.toFixed(1)}` : ''}
                  </Text>
                ) : null}
                {status === 'driver_arrived' && startPin ? (
                  <View style={styles.pinCard}>
                    <Text style={styles.pinTitle}>Share this start PIN with your driver</Text>
                    <Text style={styles.pinValue}>{startPin.split('').join('  ')}</Text>
                  </View>
                ) : null}
                {rideRefreshError ? <Text style={styles.errorText}>{rideRefreshError}</Text> : null}
                {rideError ? <Text style={styles.errorText}>{rideError}</Text> : null}
                {status === 'accepted' ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onPress={() => setDismissedRideId(null)}
                  >
                    Driver profile & chat
                  </Button>
                ) : null}
                {canCancelRide ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    fullWidth
                    onPress={requestCancellation}
                  >
                    Cancel ride
                  </Button>
                ) : null}
              </View>
            ) : (
              <View style={styles.bookingSheet}>
                <View style={styles.inputsWrap}>
                  <View style={styles.inputPill}>
                    <MapPin size={16} color={COLORS.brand.green} />
                    <TextInput
                      value={pickupText}
                      editable={!geocoding}
                      onChangeText={(value) => {
                        hasEditedPickupRef.current = true;
                        setPickupText(value);
                        setActiveLocationField('pickup');
                        setLocationSuggestions([]);
                        setSuggestionsError(null);
                        setFareError(null);
                        if (pickup) {
                          setPickup({
                            ...pickup,
                            address: value,
                            postal_code: null,
                            lat: undefined,
                            lng: undefined,
                          });
                        }
                      }}
                      onFocus={() => setActiveLocationField('pickup')}
                      placeholder="Pickup location"
                      placeholderTextColor={COLORS.slate[400]}
                      cursorColor={COLORS.brand.navy}
                      selectionColor={COLORS.brand.yellow}
                      style={styles.pillInput}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Use current GPS location for pickup"
                      onPress={() => void handleUseCurrentLocation('pickup')}
                      disabled={detectingGps || geocoding}
                      style={styles.gpsInlineBtn}
                    >
                      {detectingGps ? (
                        <ActivityIndicator size="small" color={COLORS.brand.navy} />
                      ) : (
                        <LocateFixed size={16} color={COLORS.brand.navy} />
                      )}
                    </TouchableOpacity>
                  </View>
                  {renderLocationSuggestions('pickup')}

                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Swap pickup and destination"
                    disabled={geocoding}
                    onPress={swapLocations}
                    style={styles.swapLocationsButton}
                  >
                    <ArrowLeftRight size={17} color={COLORS.brand.yellow} />
                    <Text style={styles.swapLocationsText}>Reverse route</Text>
                  </TouchableOpacity>

                  <View style={styles.inputPill}>
                    <Navigation size={16} color={COLORS.brand.yellow} />
                    <TextInput
                      value={dropoffText}
                      editable={!geocoding}
                      onChangeText={(value) => {
                        setDropoffText(value);
                        setActiveLocationField('dropoff');
                        setLocationSuggestions([]);
                        setSuggestionsError(null);
                        setFareError(null);
                        if (dropoff) {
                          setDropoff({
                            ...dropoff,
                            address: value,
                            postal_code: null,
                            lat: undefined,
                            lng: undefined,
                          });
                        }
                      }}
                      onFocus={() => setActiveLocationField('dropoff')}
                      placeholder="Destination"
                      placeholderTextColor={COLORS.slate[400]}
                      cursorColor={COLORS.brand.navy}
                      selectionColor={COLORS.brand.yellow}
                      style={styles.pillInput}
                    />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Use current GPS location for pickup"
                      onPress={() => void handleUseCurrentLocation('pickup')}
                      disabled={detectingGps || geocoding}
                      style={styles.gpsInlineBtn}
                    >
                      {detectingGps ? (
                        <ActivityIndicator size="small" color={COLORS.brand.navy} />
                      ) : (
                        <LocateFixed size={16} color={COLORS.brand.navy} />
                      )}
                    </TouchableOpacity>
                  </View>
                  {renderLocationSuggestions('dropoff')}
                </View>

                {!hasCoordinates ? (
                  <Text style={styles.locationNotice}>
                    Enter pickup and destination addresses, then get a fare estimate. Locations
                    are resolved automatically using OpenStreetMap (or Google Maps if configured).
                  </Text>
                ) : null}
                {fareError ? <Text style={styles.errorText}>{fareError}</Text> : null}
                {rideError ? <Text style={styles.errorText}>{rideError}</Text> : null}

                <View style={styles.vehicleList}>
                  {!faresLoading && fareOptions.length === 0 ? (
                    <Text style={styles.locationNotice}>
                      {hasCoordinates
                        ? 'No vehicle estimates are available for this route.'
                        : 'Resolve the entered addresses to load vehicle estimates.'}
                    </Text>
                  ) : null}
                  {fareOptions.map((opt) => {
                    const isSelected = opt.id === selectedRideType;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        activeOpacity={0.85}
                        onPress={() => setSelectedRideType(opt.id)}
                        style={[styles.vehicleItem, isSelected && styles.vehicleItemSelected]}
                      >
                        <View style={styles.vehicleLeft}>
                          <View style={styles.vehicleIconBox}>
                            <Text style={styles.vehicleEmoji}>{VEHICLE_EMOJI[opt.id] || '🚗'}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.vehicleTitleRow}>
                              <Text style={styles.vehicleTitle}>{opt.title}</Text>
                              <Text style={styles.vehicleEta}>{opt.estimatedTimeMin}m</Text>
                            </View>
                            <Text style={styles.vehicleDesc} numberOfLines={1}>
                              {opt.description}
                            </Text>
                          </View>
                        </View>
                        <View style={styles.vehicleRight}>
                          {faresLoading ? (
                            <ActivityIndicator size="small" color={COLORS.brand.navy} />
                          ) : (
                            <Text style={styles.vehiclePrice}>
                              {formatCurrency(opt.estimatedFare)}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onPress={handleConfirm}
                  disabled={faresLoading || geocoding}
                >
                  {geocoding
                    ? 'Finding locations...'
                    : selectedOption
                      ? `Confirm & Request ${selectedOption.title}`
                      : 'Get fare estimate'}
                </Button>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
      {ride ? (
        <RideInteractionModal
          visible={confirmationVisible}
          rideId={ride.id}
          role="passenger"
          counterpart={ride.counterpart}
          pickupAddress={ride.pickup_address}
          dropoffAddress={ride.dropoff_address}
          onClose={() => setDismissedRideId(ride.id)}
          onRequestCancel={requestCancellation}
        />
      ) : null}
      {ride && canCancelRide ? (
        <RideCancellationModal
          visible={cancellationVisible}
          rideId={ride.id}
          onClose={() => setCancellationVisible(false)}
          onCancelled={() => {
            setCancellationVisible(false);
            setDismissedRideId(null);
            setRide(null);
            setFareError('Ride cancelled. You can request another ride.');
          }}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#12141A' },
  scroll: { flexGrow: 1, backgroundColor: '#12141A', paddingBottom: 24 },
  innerContainer: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  mapContainer: {
    height: 360,
    overflow: 'hidden',
    backgroundColor: '#12141A',
    position: 'relative',
    justifyContent: 'space-between',
    padding: 16,
  },
  mapTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mapFloatBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(18, 20, 26, 0.88)',
    borderWidth: 1,
    borderColor: '#252A36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapEmpty: {
    position: 'absolute',
    top: '45%',
    left: 40,
    right: 40,
    alignItems: 'center',
  },
  mapEmptyText: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(18, 20, 26, 0.82)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  mapBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  etaBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    maxWidth: '80%',
  },
  etaBadgeText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  sheetOverlap: {
    marginTop: -24,
    paddingHorizontal: 14,
  },
  rideStatusCard: {
    backgroundColor: COLORS.white,
    borderRadius: 22,
    padding: 18,
    gap: 12,
    ...SHADOWS.premium,
  },
  rideStatusHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rideStatusTitle: { fontSize: 17, fontWeight: '800', color: COLORS.brand.navy },
  rideStatusText: { fontSize: 13, color: COLORS.slate[600] },
  searchingCard: {
    backgroundColor: '#1E293B',
    borderRadius: 22,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#334155',
    ...SHADOWS.premium,
  },
  searchingTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  searchingTitleGroup: { flex: 1, gap: 4 },
  searchingBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  searchingPulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.brand.yellow,
  },
  searchingEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.brand.yellow,
  },
  searchingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.white,
  },
  searchingSubtitle: {
    fontSize: 12,
    color: COLORS.slate[300],
    lineHeight: 17,
  },
  searchingFareBox: {
    backgroundColor: '#0F172A',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'flex-end',
  },
  searchingFareLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.slate[400],
    textTransform: 'uppercase',
  },
  searchingFareValue: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.brand.yellow,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#0F172A',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: COLORS.brand.yellow,
  },
  searchingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchingMetaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  searchingCodeText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.slate[400],
  },
  tripDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.brand.yellow,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  tripDetailsBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripDetailsBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  tripDetailsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  tripDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  tripDetailDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  tripDetailCopy: { flex: 1, gap: 2 },
  tripDetailLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate[400],
    letterSpacing: 0.6,
  },
  tripDetailValue: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brand.navy,
    lineHeight: 18,
  },
  tripDetailDivider: {
    height: 1,
    backgroundColor: COLORS.slate[100],
    marginLeft: 20,
  },
  tripDetailTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[200],
  },
  tripDetailTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate[600],
  },
  tripDetailTotalValue: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.brand.navy,
  },
  pinCard: {
    alignItems: 'center',
    gap: 6,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
  },
  pinTitle: { fontSize: 11, fontWeight: '700', color: COLORS.semantic.amber900 },
  pinValue: { fontSize: 22, fontWeight: '900', letterSpacing: 4, color: COLORS.brand.navy },
  locationNotice: { fontSize: 12, color: COLORS.slate[300], lineHeight: 18 },
  errorText: { fontSize: 12, color: COLORS.semantic.destructiveDark, lineHeight: 18 },
  bookingSheet: {
    backgroundColor: '#1E293B',
    borderRadius: 22,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  inputsWrap: { gap: 8 },
  suggestionsPanel: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    overflow: 'hidden',
    marginTop: -4,
  },
  suggestionRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[100],
  },
  suggestionCopy: { flex: 1, gap: 3 },
  suggestionAddress: { color: COLORS.slate[900], fontSize: 13, fontWeight: '700' },
  suggestionMeta: { color: COLORS.slate[500], fontSize: 11 },
  suggestionState: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  suggestionStateText: {
    color: COLORS.slate[500],
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  gpsInlineBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.slate[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  directionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.brand.yellow,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  directionsPillText: {
    color: COLORS.brand.navy,
    fontSize: 11,
    fontWeight: '800',
  },
  directionsDrawer: {
    marginHorizontal: 14,
    marginBottom: 18,
    backgroundColor: '#1E293B',
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  directionsHeader: {
    color: COLORS.brand.yellow,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 2,
  },
  directionStepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.14)',
  },
  directionStepIndex: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#334155',
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 20,
  },
  directionStepText: {
    flex: 1,
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  directionStepDist: {
    color: COLORS.slate[400],
    fontSize: 11,
    fontWeight: '700',
  },
  swapLocationsButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.full,
    backgroundColor: '#334155',
  },
  swapLocationsText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  pillInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brand.navy,
    padding: 0,
    ...(Platform.OS === 'web'
      ? ({
          outlineStyle: 'none',
          outlineWidth: 0,
          caretColor: COLORS.brand.navy,
        } as unknown as TextStyle)
      : {}),
  },
  vehicleList: { gap: 8 },
  vehicleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 11,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.slate[200],
    backgroundColor: COLORS.white,
    gap: 8,
  },
  vehicleItemSelected: {
    borderWidth: 2,
    borderColor: COLORS.brand.yellow,
    backgroundColor: COLORS.brand.yellowPale,
  },
  vehicleLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  vehicleIconBox: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleEmoji: { fontSize: 19 },
  vehicleTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vehicleTitle: { fontSize: 14, fontWeight: '800', color: COLORS.slate[900] },
  vehicleEta: { fontSize: 11, fontWeight: '700', color: COLORS.brand.yellow },
  vehicleDesc: { fontSize: 11, color: COLORS.slate[500], marginTop: 1 },
  vehicleRight: { alignItems: 'flex-end' },
  vehiclePrice: { fontSize: 15, fontWeight: '800', color: COLORS.brand.navy },
});
