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
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  MapPin,
  Navigation,
  Search,
  User,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useTranslation } from '../../i18n/translations';
import { bookCarpoolSeat, fetchCarpoolRides } from '../../services/api';
import { useCarpoolStore } from '../../stores/useCarpoolStore';
import { CarpoolRide } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const CarpoolSearchScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { t } = useTranslation();
  const {
    fromCity,
    toCity,
    date,
    seats,
    instantBookingOnly,
    bookedRideIds,
    publishedRides,
    setFilter,
    markBooked,
  } = useCarpoolStore();

  const [rides, setRides] = React.useState<CarpoolRide[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [bookingId, setBookingId] = React.useState<string | null>(null);
  const [showFilters, setShowFilters] = React.useState(false);

  const loadRides = React.useCallback(async () => {
    setLoading(true);
    const data = await fetchCarpoolRides({
      from_city: fromCity || undefined,
      to_city: toCity || undefined,
      seats,
      instant_only: instantBookingOnly,
    });
    setRides(data);
    setLoading(false);
  }, [fromCity, toCity, seats, instantBookingOnly]);

  React.useEffect(() => {
    loadRides();
  }, [loadRides]);

  const combinedRides = React.useMemo(() => {
    const all = [...publishedRides, ...rides];
    return all.filter((ride) => {
      if (instantBookingOnly && !ride.instantBooking) return false;
      if (ride.availableSeats < seats) return false;
      return true;
    });
  }, [publishedRides, rides, instantBookingOnly, seats]);

  const handleBookSeat = async (ride: CarpoolRide) => {
    setBookingId(ride.id);
    try {
      await bookCarpoolSeat(ride.id, seats);
      markBooked(ride.id);
      Alert.alert(
        'Seat Reserved!',
        `${seats} seat(s) confirmed with ${ride.driverName} (${ride.origin.city} → ${ride.destination.city}).`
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
      {/* Violet-Purple -> Royal Blue -> Cyan Gradient Header */}
      <View style={styles.gradientHeader}>
        <Svg style={StyleSheet.absoluteFill} viewBox="0 0 400 130" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="intercityGrad" x1="0%" y1="0%" x2="100%" y2="85%">
              <Stop offset="0%" stopColor="#7C3AED" />
              <Stop offset="48%" stopColor="#3B82F6" />
              <Stop offset="100%" stopColor="#22D3EE" />
            </LinearGradient>
          </Defs>
          <Rect width="400" height="130" fill="url(#intercityGrad)" />
        </Svg>
        <View style={styles.headerInner}>
          <View style={styles.headerTopRow}>
            <Text style={styles.headerTitle}>{t.footerIntercityPool}</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowFilters((v) => !v)}
            style={styles.routeSummaryPill}
          >
            <Text style={styles.routeSummaryText} numberOfLines={1}>
              {fromCity || 'Bengaluru'} → {toCity || 'Mysuru'}  |  {date || 'Tomorrow'} • {seats}{' '}
              {seats === 1 ? 'Seat' : 'Seats'}
            </Text>
            <View style={styles.filterToggleIcon}>
              <Filter size={13} color="#FFFFFF" />
              {showFilters ? (
                <ChevronUp size={14} color="#FFFFFF" />
              ) : (
                <ChevronDown size={14} color="#FFFFFF" />
              )}
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.contentInner}>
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
              <Input
                label="Date"
                value={date}
                onChangeText={(v) => setFilter('date', v)}
                placeholder="YYYY-MM-DD"
              />
              <View style={styles.seatsRow}>
                <Text style={styles.filterLabel}>Seats Needed</Text>
                <View style={styles.seatBtns}>
                  {[1, 2, 3, 4].map((num) => (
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

          {loading ? (
            <View style={styles.loader}>
              <ActivityIndicator size="large" color={COLORS.brand.yellow} />
            </View>
          ) : (
            <View style={styles.list}>
              {combinedRides.map((ride) => {
                const isBooked = bookedRideIds.includes(ride.id);
                const totalSeatIcons = Math.min(Math.max(ride.totalSeats, 4), 6);
                const occupiedCount = Math.max(0, totalSeatIcons - ride.availableSeats);

                return (
                  <View
                    key={ride.id}
                    style={[styles.poolCard, isBooked && styles.poolCardBooked]}
                  >
                    {/* Driver & Car Row */}
                    <View style={styles.cardTopRow}>
                      <View style={styles.driverLeft}>
                        <Image source={{ uri: ride.driverAvatar }} style={styles.avatar} />
                        <View style={{ flex: 1 }}>
                          <View style={styles.verifiedRow}>
                            <Text style={styles.verifiedLabel}>{t.verified}</Text>
                            <CheckCircle2 size={13} color="#2563EB" />
                          </View>
                          <Text style={styles.driverName}>{ride.driverName}</Text>
                          <Text style={styles.carModelText}>{ride.carModel}</Text>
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
                        <Text style={styles.timeBold}>{ride.estimatedArrival}</Text>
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
                              color={isTaken ? '#94A3B8' : '#2563EB'}
                              fill={isTaken ? '#CBD5E1' : '#38BDF8'}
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

      <BottomFooterBar activeTab="intercity" />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#5B21B6',
  },
  gradientHeader: {
    backgroundColor: '#5B21B6',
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
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  filterToggleIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  scroll: {
    flexGrow: 1,
    backgroundColor: '#F1F5F9',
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
    borderColor: '#C4B5FD',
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
    backgroundColor: '#EFF6FF',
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
    backgroundColor: '#1D4ED8',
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
