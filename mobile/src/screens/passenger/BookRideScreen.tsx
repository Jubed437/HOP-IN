import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  Navigation,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { Button } from '../../components/ui/Button';
import { estimateFare, geocodeAddress } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRideStore } from '../../stores/useRideStore';
import { FareEstimate } from '../../types';
import { formatCurrency } from '../../utils/formatters';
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
  const { isAuthenticated } = useAuthStore();
  const {
    pickup,
    dropoff,
    selectedRideType,
    status,
    rideCode,
    error: rideError,
    setPickup,
    setDropoff,
    setSelectedRideType,
    requestRide,
    cancelRide,
  } = useRideStore();

  const [pickupText, setPickupText] = React.useState(pickup?.address || '');
  const [dropoffText, setDropoffText] = React.useState(dropoff?.address || '');
  const [fareOptions, setFareOptions] = React.useState<FareEstimate[]>([]);
  const [fareError, setFareError] = React.useState<string | null>(null);
  const [faresLoading, setFaresLoading] = React.useState(false);
  const [geocoding, setGeocoding] = React.useState(false);

  React.useEffect(() => {
    setPickupText(pickup?.address || '');
    setDropoffText(dropoff?.address || '');
  }, [pickup?.address, dropoff?.address]);

  const hasCoordinates =
    !!pickup &&
    !!dropoff &&
    Number.isFinite(pickup.lat) &&
    Number.isFinite(pickup.lng) &&
    Number.isFinite(dropoff.lat) &&
    Number.isFinite(dropoff.lng);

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

  const selectedOption = fareOptions.find((option) => option.id === selectedRideType);

  const handleConfirm = async () => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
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
          lat: resolvedPickup.lat,
          lng: resolvedPickup.lng,
        });
        setDropoff({
          address: resolvedDropoff.address,
          city: resolvedDropoff.city ?? undefined,
          lat: resolvedDropoff.lat,
          lng: resolvedDropoff.lng,
        });
        setPickupText(resolvedPickup.address);
        setDropoffText(resolvedDropoff.address);
      } catch (error: unknown) {
        setFareError(error instanceof Error ? error.message : 'Unable to find these locations.');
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
          {/* Full-bleed Dark Navy & Gold Street Map Canvas */}
          <View style={styles.mapContainer}>
            <Svg
              style={StyleSheet.absoluteFill}
              viewBox="0 0 400 380"
              preserveAspectRatio="xMidYMid slice"
            >
              <Rect width="400" height="380" fill="#12141A" />
              {/* City street grid matching the GOHOP dark map standard */}
              <Line x1="0" y1="55" x2="400" y2="95" stroke="#1E222D" strokeWidth="2.5" />
              <Line x1="0" y1="125" x2="400" y2="100" stroke="#252A36" strokeWidth="2" />
              <Line x1="0" y1="195" x2="400" y2="235" stroke="#1E222D" strokeWidth="2.5" />
              <Line x1="0" y1="295" x2="400" y2="265" stroke="#252A36" strokeWidth="2" />
              <Line x1="65" y1="0" x2="95" y2="380" stroke="#252A36" strokeWidth="2" />
              <Line x1="175" y1="0" x2="155" y2="380" stroke="#1E222D" strokeWidth="2.5" />
              <Line x1="285" y1="0" x2="315" y2="380" stroke="#252A36" strokeWidth="2" />
              <Line x1="355" y1="0" x2="335" y2="380" stroke="#1E222D" strokeWidth="2.5" />
              {/* Highlighted route in the GOHOP crimson accent */}
              <Path
                d="M 190 175 L 190 235 L 255 235 L 255 315"
                fill="none"
                stroke="#DC2626"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Circle cx="190" cy="175" r="8" fill="#16A34A" />
              <Circle cx="255" cy="315" r="7" fill="#DC2626" />
            </Svg>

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
            </View>

            {/* Centered GOHOP Pin Marker */}
            <View style={styles.centerPinWrap}>
              <View style={styles.centerPin}>
                <Text style={styles.centerPinG}>G</Text>
                <Text style={styles.centerPinBrand}>GOHOP</Text>
              </View>
            </View>

            {/* Map Bottom Row: ETA + Locate Button */}
            <View style={styles.mapBottomBar}>
              <View style={styles.etaBadge}>
                <Text style={styles.etaBadgeText}>
                  {pickupText || 'Pickup'} → {dropoffText || 'Destination'}
                  {selectedOption ? ` • ${selectedOption.estimatedTimeMin} mins` : ''}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.sheetOverlap}>
            {status !== 'idle' ? (
              <View style={styles.rideStatusCard}>
                <View style={styles.rideStatusHeading}>
                  <CheckCircle2 size={20} color={COLORS.brand.greenDark} />
                  <Text style={styles.rideStatusTitle}>Ride request</Text>
                </View>
                <Text style={styles.rideStatusText}>
                  Status: {status.replace(/_/g, ' ')}
                </Text>
                {rideCode ? <Text style={styles.rideStatusText}>Ride code: {rideCode}</Text> : null}
                {rideError ? <Text style={styles.errorText}>{rideError}</Text> : null}
                <Button variant="outline" size="sm" onPress={cancelRide}>
                  Cancel request
                </Button>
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
                        setPickupText(value);
                        setFareError(null);
                        if (pickup) {
                          setPickup({ ...pickup, address: value, lat: undefined, lng: undefined });
                        }
                      }}
                      placeholder="Pickup location"
                      placeholderTextColor={COLORS.slate[400]}
                      style={styles.pillInput}
                    />
                  </View>

                  <View style={styles.inputPill}>
                    <Navigation size={16} color={COLORS.brand.yellow} />
                    <TextInput
                      value={dropoffText}
                      editable={!geocoding}
                      onChangeText={(value) => {
                        setDropoffText(value);
                        setFareError(null);
                        if (dropoff) {
                          setDropoff({ ...dropoff, address: value, lat: undefined, lng: undefined });
                        }
                      }}
                      placeholder="Destination"
                      placeholderTextColor={COLORS.slate[400]}
                      style={styles.pillInput}
                    />
                  </View>
                </View>

                {!hasCoordinates ? (
                  <Text style={styles.locationNotice}>
                    Enter pickup and destination addresses, then get a fare estimate. Google Maps
                    will resolve the locations using the configured backend key.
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
  centerPinWrap: {
    alignItems: 'center',
  },
  centerPin: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#181B23',
    borderWidth: 2,
    borderColor: '#D4AF37',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.premium,
  },
  centerPinG: {
    fontSize: 20,
    fontWeight: '900',
    color: '#D4AF37',
    lineHeight: 22,
  },
  centerPinBrand: {
    fontSize: 8,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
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
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  pillInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.brand.navy,
    padding: 0,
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
