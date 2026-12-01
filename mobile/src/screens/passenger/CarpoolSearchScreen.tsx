import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MessageCircle } from 'lucide-react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  ArrowLeftRight,
  MapPin,
  Navigation,
  Search,
  User,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { RideInteractionModal } from '../../components/common/RideInteractionModal';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useTranslation } from '../../i18n/translations';
import {
  bookCarpoolSeat,
  fetchCarpoolRides,
  fetchPassengerCarpoolBookings,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCarpoolStore } from '../../stores/useCarpoolStore';
import { CarpoolRide, PassengerCarpoolBooking, RideCounterpart } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { swapRoute } from '../../utils/routeSwap';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const CarpoolSearchScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute();
  const isStandalone = route.name === 'IntercityPool';
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();
  const {
    fromCity,
    toCity,
    seats,
    instantBookingOnly,
    bookedRideIds,
    setFilter,
    markBooked,
  } = useCarpoolStore();

  const [rides, setRides] = React.useState<CarpoolRide[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [bookingId, setBookingId] = React.useState<string | null>(null);
  const [showFilters, setShowFilters] = React.useState(false);
  const [myBookings, setMyBookings] = React.useState<PassengerCarpoolBooking[]>([]);
  const [bookingsError, setBookingsError] = React.useState<string | null>(null);
  const [selectedChat, setSelectedChat] = React.useState<{
    bookingId: string;
    counterpart: RideCounterpart;
    pickupAddress: string;
    dropoffAddress: string;
  } | null>(null);

  const loadRides = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchCarpoolRides({
        from_city: fromCity || undefined,
        to_city: toCity || undefined,
        seats,
        instant_only: instantBookingOnly,
      });
      setRides(data);
    } catch (error: unknown) {
      setLoadError(
        error instanceof Error ? error.message : 'Check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  }, [fromCity, toCity, seats, instantBookingOnly]);

  React.useEffect(() => {
    loadRides();
  }, [loadRides]);

  const loadMyBookings = React.useCallback(async () => {
    if (!isAuthenticated) {
      setMyBookings([]);
      return;
    }
    try {
      const bookings = await fetchPassengerCarpoolBookings();
      setMyBookings(bookings);
      bookings.forEach((booking) => markBooked(booking.carpoolRideId));
      setBookingsError(null);
    } catch (error: unknown) {
      setBookingsError(
        error instanceof Error ? error.message : 'Unable to load your booked intercity trips.'
      );
    }
  }, [isAuthenticated, markBooked]);

  React.useEffect(() => {
    void loadMyBookings();
  }, [loadMyBookings]);

  const combinedRides = React.useMemo(() => {
    return rides.filter((ride) => {
      if (instantBookingOnly && !ride.instantBooking) return false;
      if (ride.availableSeats < seats) return false;
      return true;
    });
  }, [rides, instantBookingOnly, seats]);

  const swapCities = () => {
    const [nextFromCity, nextToCity] = swapRoute(fromCity, toCity);
    setFilter('fromCity', nextFromCity);
    setFilter('toCity', nextToCity);
  };

  const handleBookSeat = async (ride: CarpoolRide) => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
    setBookingId(ride.id);
    try {
      await bookCarpoolSeat(ride.id, seats);
      markBooked(ride.id);
      await Promise.all([loadMyBookings(), loadRides()]);
      Alert.alert(
        'Seat Reserved!',
        `${seats} seat(s) confirmed for ${ride.origin.city} → ${ride.destination.city}.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to book seat';
      Alert.alert('Booking Failed', msg);
    } finally {
      setBookingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Deep crimson gradient matching the premium intercity identity */}
      <View style={styles.gradientHeader}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 400 130" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="intercityGrad" x1="0%" y1="0%" x2="100%" y2="85%">
              <Stop offset="0%" stopColor="#7F1D1D" />
              <Stop offset="55%" stopColor="#B91C1C" />
              <Stop offset="100%" stopColor="#DC2626" />
            </LinearGradient>
          </Defs>
          <Rect width="400" height="130" fill="url(#intercityGrad)" />
        </Svg>
        <View style={styles.headerInner}>
          <View style={styles.headerTopRow}>
            <Text style={styles.headerTitle}>{t.footerIntercityPool}</Text>
          </View>

          <View style={styles.routeSummaryPill}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setShowFilters((v) => !v)}
              style={styles.routeSummaryTextButton}
            >
              <Text style={styles.routeSummaryText} numberOfLines={1}>
                {fromCity || 'Any city'} → {toCity || 'Any city'} • {seats}{' '}
                {seats === 1 ? 'Seat' : 'Seats'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Reverse intercity route"
              accessibilityHint="Swaps the departure and destination cities"
              activeOpacity={0.75}
              onPress={swapCities}
              style={styles.routeSwapIconButton}
            >
              <ArrowLeftRight size={19} color="#7F1D1D" />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={showFilters ? 'Hide ride filters' : 'Edit ride filters'}
              onPress={() => setShowFilters((v) => !v)}
              style={styles.filterToggleIcon}
            >
              <Filter size={13} color="#FFFFFF" />
              {showFilters ? (
                <ChevronUp size={14} color="#FFFFFF" />
              ) : (
                <ChevronDown size={14} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.contentInner}>
          {bookingsError ? (
            <Card style={styles.errorCard}>
              <Text style={styles.errorTitle}>Couldn't load your bookings</Text>
              <Text style={styles.errorMessage}>{bookingsError}</Text>
              <Button variant="outline" size="sm" onPress={() => void loadMyBookings()}>
                Try again
              </Button>
            </Card>
          ) : null}
          {myBookings.length ? (
            <View style={styles.list}>
              <Text style={styles.myBookingsTitle}>Your booked intercity trips</Text>
              {myBookings.map((booking) => {
                const ride = booking.ride;
                const counterpart: RideCounterpart = {
                  id: ride.driverId,
                  name: ride.driverName || 'Driver',
                  phone: booking.driverPhone ?? null,
                  rating: ride.driverRating ?? 5,
                  total_trips: ride.driverTotalRides ?? 0,
                  avatar_url: ride.driverAvatar ?? null,
                  vehicle_model: ride.carModel ?? null,
                  vehicle_plate: ride.carPlateNumber ?? null,
                };
                return (
                  <Card key={booking.id} style={styles.myBookingCard}>
                    <View style={styles.myBookingHeader}>
                      <View style={styles.myBookingDriver}>
                        {ride.driverAvatar ? (
                          <Image source={{ uri: ride.driverAvatar }} style={styles.avatar} />
                        ) : (
                          <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <User size={20} color={COLORS.slate[500]} />
                          </View>
                        )}
                        <View style={styles.myBookingDriverCopy}>
                          <Text style={styles.myBookingDriverName}>
                            {ride.driverName || 'Driver details unavailable'}
                          </Text>
                          <Text style={styles.myBookingDetail}>
                            ★ {(ride.driverRating ?? 5).toFixed(1)}
                            {ride.driverVerificationStatus === 'approved' ? ' · Verified' : ''}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.bookingConfirmed}>CONFIRMED</Text>
                    </View>
                    <Text style={styles.myBookingRoute}>
                      {ride.origin.city} → {ride.destination.city}
                    </Text>
                    <Text style={styles.myBookingDetail}>
                      {ride.origin.address} → {ride.destination.address}
                    </Text>
                    <Text style={styles.myBookingDetail}>
                      {ride.departureTime} · {booking.seatsBooked}{' '}
                      {booking.seatsBooked === 1 ? 'seat' : 'seats'} ·{' '}
                      {formatCurrency(booking.totalPrice)}
                    </Text>
                    {ride.carModel || ride.carPlateNumber ? (
                      <Text style={styles.myBookingDetail}>
                        {[ride.carModel, ride.carPlateNumber].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                    {booking.driverPhone ? (
                      <Text style={styles.myBookingDetail}>{booking.driverPhone}</Text>
                    ) : null}
                    <Button
                      size="md"
                      fullWidth
                      leftIcon={<MessageCircle size={17} color={COLORS.white} />}
                      onPress={() =>
                        setSelectedChat({
                          bookingId: booking.id,
                          counterpart,
                          pickupAddress: ride.origin.address,
                          dropoffAddress: ride.destination.address,
                        })
                      }
                    >
                      Chat with driver
                    </Button>
                  </Card>
                );
              })}
            </View>
          ) : null}
          {/* Expandable Search & Filters */}
          {showFilters && (
            <Card style={styles.searchCard}>
              <Input
                label={t.departureCityLabel}
                icon={<MapPin size={16} color={COLORS.brand.greenDark} />}
                value={fromCity}
                onChangeText={(v) => setFilter('fromCity', v)}
                placeholder={t.departureCityPlaceholder}
              />
              <Input
                label={t.destinationCityLabel}
                icon={<Navigation size={16} color={COLORS.brand.yellow} />}
                value={toCity}
                onChangeText={(v) => setFilter('toCity', v)}
                placeholder={t.destinationCityPlaceholder}
              />
              <View style={styles.seatsRow}>
                <Text style={styles.filterLabel}>Seats Needed</Text>
                <View style={styles.seatBtns}>
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <TouchableOpacity
                      key={num}
                      onPress={() => setFilter('seats', num)}
                      style={[styles.seatBtn, seats === num && styles.seatBtnActive]}
                    >
                      <Text style={[styles.seatBtnText, seats === num && styles.seatBtnTextActive]}>
                        {num}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View style={styles.instantRow}>
                <Text style={styles.instantText}>Instant Booking Only</Text>
                <Switch
                  value={instantBookingOnly}
                  onValueChange={(v) => setFilter('instantBookingOnly', v)}
                  trackColor={{ false: COLORS.slate[300], true: COLORS.brand.yellowLight }}
                  thumbColor={COLORS.brand.yellow}
                />
              </View>

              <Button
                variant="primary"
                size="md"
                fullWidth
                onPress={() => {
                  loadRides();
                  setShowFilters(false);
                }}
                leftIcon={<Search size={16} color={COLORS.white} />}
              >
                {t.searchSharedRides}
              </Button>
            </Card>
          )}

          {loadError && (
            <Card style={styles.errorCard}>
              <Text style={styles.errorTitle}>Couldn't load intercity rides</Text>
              <Text style={styles.errorMessage}>{loadError}</Text>
              <Button variant="outline" size="sm" onPress={loadRides}>
                Try again
              </Button>
            </Card>
          )}

          {loading ? (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={COLORS.brand.yellow} />
            </View>
          ) : (
            <View style={styles.list}>
              {combinedRides.length === 0 && !loadError ? (
                <Card style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No published rides match these filters.</Text>
                </Card>
              ) : null}
              {combinedRides.map((ride) => {
                const isBooked = bookedRideIds.includes(ride.id);
                const totalSeatIcons = ride.totalSeats;
                const occupiedCount = Math.max(0, totalSeatIcons - ride.availableSeats);

                return (
                  <View
                    key={ride.id}
                    style={[styles.poolCard, isBooked && styles.poolCardBooked]}
                  >
                    {/* Driver & Car Row */}
                    <View style={styles.cardTopRow}>
                      <View style={styles.driverLeft}>
                        {ride.driverAvatar ? (
                          <Image source={{ uri: ride.driverAvatar }} style={styles.avatar} />
                        ) : (
                          <View style={[styles.avatar, styles.avatarPlaceholder]}>
                            <User size={20} color={COLORS.slate[500]} />
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <View style={styles.verifiedRow}>
                            {ride.driverVerificationStatus === 'approved' ? (
                              <>
                                <Text style={styles.verifiedLabel}>{t.verified}</Text>
                                <CheckCircle2 size={13} color={COLORS.brand.yellow} />
                              </>
                            ) : null}
                            {typeof ride.driverRating === 'number' ? (
                              <Text style={styles.verifiedLabel}>
                                ★ {ride.driverRating}
                                {typeof ride.driverTotalRides === 'number'
                                  ? ` · ${ride.driverTotalRides} rides`
                                  : ''}
                              </Text>
                            ) : null}
                          </View>
                          <Text style={styles.driverName}>
                            {ride.driverName || 'Driver details unavailable'}
                          </Text>
                          <Text style={styles.carModelText}>
                            {ride.carModel || 'Vehicle details unavailable'}
                          </Text>
                          {ride.carPlateNumber ? (
                            <Text style={styles.carModelText}>{ride.carPlateNumber}</Text>
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.carVisualBox}>
                        <Text style={styles.carVisualEmoji}>🚘</Text>
                      </View>
                    </View>

                    {/* Timeline Row */}
                    <View style={styles.timelineRow}>
                      <View style={styles.timeRangeWrap}>
                        <Text style={styles.timeBold}>{ride.departureTime}</Text>
                        <Text style={styles.timeDash}> — </Text>
                        <Text style={styles.timeBold}>
                          {ride.estimatedArrival || 'Arrival time unavailable'}
                        </Text>
                      </View>
                      <Text style={styles.timelineTag}>
                        {ride.origin.city} → {ride.destination.city}
                      </Text>
                    </View>

                    {/* Seats Row with visual occupancy icons */}
                    <View style={styles.seatsVisualRow}>
                      <Text style={styles.seatsLeftText}>
                        {ride.availableSeats}/{ride.totalSeats} {t.seatsLeft}
                      </Text>
                      <View style={styles.seatIconsRow}>
                        {Array.from({ length: totalSeatIcons }).map((_, idx) => {
                          const isTaken = idx < occupiedCount;
                          return (
                            <User
                              key={idx}
                              size={16}
                              color={isTaken ? '#94A3B8' : COLORS.brand.yellow}
                              fill={isTaken ? '#CBD5E1' : '#FCA5A5'}
                            />
                          );
                        })}
                      </View>
                    </View>

                    {/* Full-width Royal Blue Pill CTA */}
                    <TouchableOpacity
                      disabled={isBooked || bookingId === ride.id}
                      onPress={() => handleBookSeat(ride)}
                      activeOpacity={0.88}
                      style={[
                        styles.bookSeatPill,
                        isBooked && styles.bookSeatPillDone,
                      ]}
                    >
                      {bookingId === ride.id ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.bookSeatPillText}>
                          {isBooked
                            ? '✓ Seat Reserved'
                            : `Book Seat • ${formatCurrency(ride.pricePerSeat)}`}
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {isStandalone && <BottomFooterBar activeTab="intercity" />}
      {selectedChat ? (
        <RideInteractionModal
          visible
          rideId={selectedChat.bookingId}
          role="passenger"
          contextType="carpool"
          counterpart={selectedChat.counterpart}
          pickupAddress={selectedChat.pickupAddress}
          dropoffAddress={selectedChat.dropoffAddress}
          onClose={() => setSelectedChat(null)}
        />
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#7F1D1D',
  },
  gradientHeader: {
    backgroundColor: '#7F1D1D',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
    position: 'relative',
    overflow: 'hidden',
  },
  headerInner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  routeSummaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  routeSummaryText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  routeSummaryTextButton: { flex: 1, justifyContent: 'center', minWidth: 0 },
  routeSwapIconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.full,
    backgroundColor: '#FFFFFF',
  },
  filterToggleIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 36,
    minHeight: 36,
    gap: 3,
  },
  scroll: {
    flexGrow: 1,
    backgroundColor: '#F8FAFC',
    padding: 16,
    paddingBottom: 28,
  },
  contentInner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    gap: 14,
  },
  searchCard: { gap: 10 },
  myBookingsTitle: {
    color: COLORS.brand.navy,
    fontSize: 17,
    fontWeight: '800',
  },
  myBookingCard: { gap: 10, borderColor: COLORS.brand.green, borderWidth: 1.5 },
  myBookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  myBookingDriver: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  myBookingDriverCopy: { flex: 1, gap: 3 },
  myBookingDriverName: { color: COLORS.brand.navy, fontSize: 15, fontWeight: '800' },
  myBookingDetail: { color: COLORS.slate[600], fontSize: 12, lineHeight: 18 },
  myBookingRoute: { color: COLORS.brand.navy, fontSize: 16, fontWeight: '800' },
  bookingConfirmed: {
    color: COLORS.brand.greenDark,
    backgroundColor: COLORS.semantic.emerald50,
    overflow: 'hidden',
    borderRadius: RADIUS.full,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 9,
    fontWeight: '900',
  },
  errorCard: {
    gap: 8,
    borderColor: COLORS.semantic.destructiveLight,
  },
  errorTitle: { fontSize: 14, fontWeight: '800', color: COLORS.semantic.destructiveDark },
  errorMessage: { fontSize: 12, color: COLORS.slate[600] },
  emptyCard: { alignItems: 'center', paddingVertical: 24 },
  emptyText: { fontSize: 13, color: COLORS.slate[500], textAlign: 'center' },
  seatsRow: { gap: 8 },
  filterLabel: { fontSize: 12, fontWeight: '600', color: COLORS.slate[600] },
  seatBtns: { flexDirection: 'row', gap: 8 },
  seatBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  seatBtnActive: { backgroundColor: COLORS.brand.yellow, borderColor: COLORS.brand.yellow },
  seatBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.slate[700] },
  seatBtnTextActive: { color: COLORS.white },
  instantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  instantText: { fontSize: 13, fontWeight: '600', color: COLORS.slate[700] },
  loader: { paddingVertical: 40, alignItems: 'center' },
  list: { gap: 14 },
  poolCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#FECACA',
    gap: 12,
    ...SHADOWS.card,
  },
  poolCardBooked: {
    borderColor: COLORS.brand.green,
    borderWidth: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  driverLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.slate[200],
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.slate[200],
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.slate[500],
  },
  driverName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  carModelText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate[600],
    marginTop: 1,
  },
  carVisualBox: {
    width: 64,
    height: 46,
    borderRadius: RADIUS.md,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carVisualEmoji: {
    fontSize: 28,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
    flexWrap: 'wrap',
    gap: 6,
  },
  timeRangeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timeBold: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  timeDash: {
    color: COLORS.slate[400],
    fontWeight: '700',
  },
  timelineTag: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.slate[500],
  },
  seatsVisualRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  seatsLeftText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.slate[700],
  },
  seatIconsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bookSeatPill: {
    backgroundColor: '#B91C1C',
    borderRadius: RADIUS.full,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookSeatPillDone: {
    backgroundColor: COLORS.brand.green,
  },
  bookSeatPillText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
