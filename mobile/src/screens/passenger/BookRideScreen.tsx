import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
  LocateFixed,
  MapPin,
  MessageSquare,
  Navigation,
  PhoneCall,
  Star,
  XCircle,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { Button } from '../../components/ui/Button';
import { estimateFare } from '../../services/api';
import { CITY_RIDE_OPTIONS } from '../../services/mockData';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRideStore } from '../../stores/useRideStore';
import { CityRideType } from '../../types';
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
  const { loginAs } = useAuthStore();
  const {
    pickup,
    dropoff,
    selectedRideType,
    status,
    otpCode,
    setPickup,
    setDropoff,
    setSelectedRideType,
    requestRide,
    cancelRide,
  } = useRideStore();

  const [pickupText, setPickupText] = React.useState(
    pickup?.address || 'Indiranagar, Bengaluru'
  );
  const [dropoffText, setDropoffText] = React.useState(
    dropoff?.address || 'Whitefield Tech Park'
  );

  React.useEffect(() => {
    if (pickup?.address) setPickupText(pickup.address);
    if (dropoff?.address) setDropoffText(dropoff.address);
  }, [pickup?.address, dropoff?.address]);

  const [fareMap, setFareMap] = React.useState<Record<CityRideType, number>>({
    bike: 0,
    auto: 0,
    cab_economy: 0,
    cab_premium: 0,
  });
  const [faresLoading, setFaresLoading] = React.useState(false);

  const loadFares = React.useCallback(
    async (pLat: number, pLng: number, dLat: number, dLng: number) => {
      setFaresLoading(true);
      try {
        const estimates = (await estimateFare({
          pickup: { address: pickupText, lat: pLat, lng: pLng },
          dropoff: { address: dropoffText, lat: dLat, lng: dLng },
        })) as any[];
        if (Array.isArray(estimates) && estimates.length > 0) {
          const map: Record<string, number> = {};
          estimates.forEach((e: any) => {
            map[e.vehicle_type || e.id] = e.estimatedFare ?? e.estimated_fare;
          });
          setFareMap((prev) => ({ ...prev, ...map }));
        }
      } catch {
        // Keep default fares
      } finally {
        setFaresLoading(false);
      }
    },
    [pickupText, dropoffText]
  );

  React.useEffect(() => {
    loadFares(12.9756, 77.6066, 12.9352, 77.6245);
  }, []);

  const selectedOption =
    CITY_RIDE_OPTIONS.find((o) => o.id === selectedRideType) || CITY_RIDE_OPTIONS[0];

  const handleConfirm = () => {
    const pLat = 12.9756;
    const pLng = 77.6066;
    const dLat = 12.9352;
    const dLng = 77.6245;
    setPickup({ address: pickupText, city: 'Bengaluru', lat: pLat, lng: pLng });
    setDropoff({ address: dropoffText, city: 'Bengaluru', lat: dLat, lng: dLng });
    loadFares(pLat, pLng, dLat, dLng);
    requestRide();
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
              <Rect width="400" height="380" fill="#0B132B" />
              {/* City blocks & golden-amber arterial roads */}
              <Line x1="0" y1="55" x2="400" y2="95" stroke="#1E293B" strokeWidth="3" />
              <Line x1="0" y1="125" x2="400" y2="100" stroke="#B45309" strokeWidth="2.2" strokeOpacity="0.6" />
              <Line x1="0" y1="195" x2="400" y2="235" stroke="#1E293B" strokeWidth="3" />
              <Line x1="0" y1="295" x2="400" y2="265" stroke="#B45309" strokeWidth="2.2" strokeOpacity="0.55" />
              <Line x1="65" y1="0" x2="95" y2="380" stroke="#B45309" strokeWidth="2" strokeOpacity="0.55" />
              <Line x1="175" y1="0" x2="155" y2="380" stroke="#1E293B" strokeWidth="3" />
              <Line x1="285" y1="0" x2="315" y2="380" stroke="#B45309" strokeWidth="2" strokeOpacity="0.55" />
              <Line x1="355" y1="0" x2="335" y2="380" stroke="#1E293B" strokeWidth="2.5" />
              {/* Glowing Teal Active Route */}
              <Path
                d="M 190 175 L 190 235 L 255 235 L 255 315"
                fill="none"
                stroke="#14B8A6"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Circle cx="190" cy="175" r="8" fill="#14B8A6" />
              <Circle cx="255" cy="315" r="7" fill="#38BDF8" />
            </Svg>

            {/* Floating Top Overlay Bar */}
            <View style={styles.mapTopBar}>
              <TouchableOpacity
                onPress={() => navigation.navigate('Landing')}
                style={styles.mapFloatBtn}
                activeOpacity={0.85}
              >
                <ArrowLeft size={16} color="#F8FAFC" />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  loginAs('driver');
                  navigation.reset({ index: 0, routes: [{ name: 'DriverTabs' }] });
                }}
                style={styles.mapModePill}
                activeOpacity={0.85}
              >
                <Text style={styles.mapModeText}>Driver Mode</Text>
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
                  {pickupText.split(',')[0]} → {dropoffText.split(',')[0]} • 18 mins
                </Text>
              </View>
              <TouchableOpacity style={styles.locateBtn} activeOpacity={0.8}>
                <LocateFixed size={18} color="#E2E8F0" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Overlapping Verified Captain Card (active ride) */}
          <View style={styles.sheetOverlap}>
            {status !== 'idle' ? (
              <View style={styles.captainCard}>
                <View style={styles.captainHeaderRow}>
                  <View style={styles.captainAvatarWrap}>
                    <View style={styles.captainAvatar}>
                      <Text style={styles.captainInitials}>VS</Text>
                    </View>
                    <View style={styles.verifiedBadgeDot}>
                      <CheckCircle2 size={16} color="#FFFFFF" fill="#10B981" />
                    </View>
                  </View>

                  <View style={styles.captainInfo}>
                    <Text style={styles.captainTitle}>Verified Captain</Text>
                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} size={13} color="#0F172A" fill="#0F172A" />
                      ))}
                      <Text style={styles.captainSubName}> • Vikram Singh</Text>
                    </View>
                    <Text style={styles.plateText}>KA 05 MN 4821</Text>
                    <View style={styles.pinPill}>
                      <MapPin size={12} color="#FFFFFF" />
                      <Text style={styles.pinPillText}>PIN {otpCode}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.captainActions}>
                  <TouchableOpacity
                    style={styles.captainActionBtn}
                    onPress={() => Linking.openURL('tel:+919811122334').catch(() => null)}
                  >
                    <PhoneCall size={18} color={COLORS.brand.navy} />
                    <Text style={styles.captainActionText}>Call Captain</Text>
                  </TouchableOpacity>

                  <View style={styles.actionDivider} />

                  <TouchableOpacity
                    style={styles.captainActionBtn}
                    onPress={() =>
                      Alert.alert('Message Captain', 'Vikram Singh is on the way to your pickup.')
                    }
                  >
                    <MessageSquare size={18} color={COLORS.brand.navy} />
                    <Text style={styles.captainActionText}>Message Captain</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  onPress={cancelRide}
                  style={styles.cancelLinkBtn}
                  activeOpacity={0.8}
                >
                  <XCircle size={15} color={COLORS.semantic.destructive} />
                  <Text style={styles.cancelLinkText}>Cancel Ride Request</Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Idle State: Clean Route & Vehicle Selection Sheet */
              <View style={styles.bookingSheet}>
                <View style={styles.inputsWrap}>
                  <View style={styles.inputPill}>
                    <MapPin size={16} color={COLORS.brand.green} />
                    <TextInput
                      value={pickupText}
                      onChangeText={setPickupText}
                      placeholder="Pickup location"
                      placeholderTextColor={COLORS.slate[400]}
                      style={styles.pillInput}
                    />
                  </View>

                  <View style={styles.inputPill}>
                    <Navigation size={16} color="#2563EB" />
                    <TextInput
                      value={dropoffText}
                      onChangeText={setDropoffText}
                      placeholder="Destination"
                      placeholderTextColor={COLORS.slate[400]}
                      style={styles.pillInput}
                    />
                  </View>
                </View>

                <View style={styles.vehicleList}>
                  {CITY_RIDE_OPTIONS.map((opt) => {
                    const isSelected = opt.id === selectedRideType;
                    const fare = fareMap[opt.id] || opt.basePrice + 35;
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
                            <Text style={styles.vehiclePrice}>{formatCurrency(fare)}</Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Button variant="primary" size="lg" fullWidth onPress={handleConfirm}>
                  Confirm & Request {selectedOption.title}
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
  safeArea: { flex: 1, backgroundColor: '#0B132B' },
  scroll: { flexGrow: 1, backgroundColor: '#0B132B', paddingBottom: 24 },
  innerContainer: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  mapContainer: {
    height: 360,
    overflow: 'hidden',
    backgroundColor: '#0B132B',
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
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapModePill: {
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  mapModeText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  centerPinWrap: {
    alignItems: 'center',
  },
  centerPin: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#1E293B',
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.premium,
  },
  centerPinG: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FBBF24',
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
  locateBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOverlap: {
    marginTop: -24,
    paddingHorizontal: 14,
  },
  captainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 2,
    borderColor: '#14B8A6',
    gap: 14,
    ...SHADOWS.premium,
  },
  captainHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  captainAvatarWrap: {
    position: 'relative',
  },
  captainAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captainInitials: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  verifiedBadgeDot: {
    position: 'absolute',
    right: -2,
    top: -2,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  captainInfo: {
    flex: 1,
    gap: 3,
  },
  captainTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  captainSubName: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate[600],
  },
  plateText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate[700],
  },
  pinPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0D9488',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: 2,
  },
  pinPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  captainActions: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[200],
    paddingTop: 12,
  },
  captainActionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  captainActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.brand.navy,
  },
  actionDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.slate[200],
  },
  cancelLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: '#FEF2F2',
  },
  cancelLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.semantic.destructive,
  },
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
  vehicleEta: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  vehicleDesc: { fontSize: 11, color: COLORS.slate[500], marginTop: 1 },
  vehicleRight: { alignItems: 'flex-end' },
  vehiclePrice: { fontSize: 15, fontWeight: '800', color: COLORS.brand.navy },
});
