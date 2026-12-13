import React from 'react';
import {
  ActivityIndicator,
  Modal,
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
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  MapPin,
  ArrowUpDown,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { LiveRouteMap } from '../../components/common/LiveRouteMap';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import {
  fetchDirections,
  publishCarpoolRide,
  reverseGeocodeLocation,
  searchLocationSuggestions,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { DirectionsRoute, GeocodedLocation, LatLng } from '../../types';
import { getCurrentGpsPosition } from '../../utils/liveLocation';
import { swapRoute as swapRouteValues } from '../../utils/routeSwap';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const getDateKey = (value: Date): string =>
  `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
    value.getDate()
  ).padStart(2, '0')}`;

const formatDateLabel = (value: string): string => {
  if (!value) return 'Choose departure date';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const normalizeDepartureTime = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
};

export const OfferRideScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { logout } = useAuthStore();

  const [published, setPublished] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  const [originCity, setOriginCity] = React.useState('');
  const [originAddress, setOriginAddress] = React.useState('');
  const [destCity, setDestCity] = React.useState('');
  const [destAddress, setDestAddress] = React.useState('');
  const [date, setDate] = React.useState('');
  const [time, setTime] = React.useState('');
  const [calendarVisible, setCalendarVisible] = React.useState(false);
  const [visibleMonth, setVisibleMonth] = React.useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );
  const [seats, setSeats] = React.useState('');
  const [price, setPrice] = React.useState('');
  const [instantBooking, setInstantBooking] = React.useState(true);
  const [originCoords, setOriginCoords] = React.useState<LatLng | null>(null);
  const [destCoords, setDestCoords] = React.useState<LatLng | null>(null);
  const [userLocation, setUserLocation] = React.useState<LatLng | null>(null);
  const [detectingGps, setDetectingGps] = React.useState(false);
  const [directions, setDirections] = React.useState<DirectionsRoute | null>(null);
  const [activeHubField, setActiveHubField] = React.useState<'origin' | 'dest' | null>(null);
  const [hubSuggestions, setHubSuggestions] = React.useState<GeocodedLocation[]>([]);
  const [hubSuggestionsLoading, setHubSuggestionsLoading] = React.useState(false);
  const suggestionReqId = React.useRef(0);

  React.useEffect(() => {
    let active = true;
    void getCurrentGpsPosition()
      .then((res) => {
        if (active) setUserLocation(res.coords);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const activeHubQuery =
    activeHubField === 'origin'
      ? originAddress
      : activeHubField === 'dest'
        ? destAddress
        : '';

  React.useEffect(() => {
    const q = activeHubQuery.trim();
    if (!activeHubField || q.length < 2) {
      setHubSuggestions([]);
      setHubSuggestionsLoading(false);
      return undefined;
    }
    const reqId = ++suggestionReqId.current;
    setHubSuggestionsLoading(true);
    const timer = setTimeout(() => {
      void searchLocationSuggestions(q, userLocation)
        .then((results) => {
          if (suggestionReqId.current === reqId) setHubSuggestions(results);
        })
        .catch(() => {
          if (suggestionReqId.current === reqId) setHubSuggestions([]);
        })
        .finally(() => {
          if (suggestionReqId.current === reqId) setHubSuggestionsLoading(false);
        });
    }, 350);
    return () => clearTimeout(timer);
  }, [activeHubField, activeHubQuery, userLocation]);

  React.useEffect(() => {
    if (!originCoords || !destCoords) {
      setDirections(null);
      return undefined;
    }
    let active = true;
    void fetchDirections(originCoords, destCoords, 'driving')
      .then((route) => {
        if (active) setDirections(route);
      })
      .catch(() => {
        if (active) setDirections(null);
      });
    return () => {
      active = false;
    };
  }, [destCoords, originCoords]);

  const selectHubSuggestion = (field: 'origin' | 'dest', item: GeocodedLocation) => {
    if (field === 'origin') {
      setOriginAddress(item.address);
      if (item.city) setOriginCity(item.city);
      setOriginCoords({ lat: item.lat, lng: item.lng });
    } else {
      setDestAddress(item.address);
      if (item.city) setDestCity(item.city);
      setDestCoords({ lat: item.lat, lng: item.lng });
    }
    setActiveHubField(null);
    setHubSuggestions([]);
    setFormError(null);
  };

  const handleUseCurrentOrigin = async () => {
    setDetectingGps(true);
    setFormError(null);
    try {
      const { coords } = await getCurrentGpsPosition();
      setUserLocation(coords);
      setOriginCoords(coords);
      try {
        const resolved = await reverseGeocodeLocation(coords.lat, coords.lng);
        setOriginAddress(resolved.address);
        if (resolved.city) setOriginCity(resolved.city);
      } catch {
        setOriginAddress(`Current Location (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`);
      }
      setActiveHubField(null);
    } catch (error: unknown) {
      setFormError(error instanceof Error ? error.message : 'Unable to detect your GPS location.');
    } finally {
      setDetectingGps(false);
    }
  };

  const swapRoute = () => {
    const [nextOriginCity, nextDestCity] = swapRouteValues(originCity, destCity);
    const [nextOriginAddress, nextDestAddress] = swapRouteValues(originAddress, destAddress);
    setOriginCity(nextOriginCity);
    setDestCity(nextDestCity);
    setOriginAddress(nextOriginAddress);
    setDestAddress(nextDestAddress);
    setOriginCoords(destCoords);
    setDestCoords(originCoords);
    setFormError(null);
  };

  const todayKey = getDateKey(new Date());
  const calendarDays = React.useMemo(() => {
    const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const daysInMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0
    ).getDate();
    const leadingBlanks = firstDay.getDay();
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - leadingBlanks + 1;
      return day > 0 && day <= daysInMonth
        ? new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day)
        : null;
    });
  }, [visibleMonth]);

  const handlePublish = async () => {
    const totalSeats = Number(seats);
    const pricePerSeat = Number(price);
    const departureTime = new Date(`${date}T${time}:00`);
    if (!originCity.trim() || !originAddress.trim() || !destCity.trim() || !destAddress.trim()) {
      setFormError('Enter the origin city, pickup hub, destination city, and drop-off hub.');
      return;
    }
    if (!date) {
      setFormError('Choose a departure date from the calendar.');
      return;
    }
    const [hours, minutes] = time.split(':').map(Number);
    if (
      !/^\d{2}:\d{2}$/.test(time) ||
      !Number.isInteger(hours) ||
      !Number.isInteger(minutes) ||
      hours > 23 ||
      minutes > 59
    ) {
      setFormError('Enter a departure time in 24-hour format, for example 09:30.');
      return;
    }
    if (Number.isNaN(departureTime.getTime()) || departureTime <= new Date()) {
      setFormError('Choose a departure date and time in the future.');
      return;
    }
    if (!Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 6) {
      setFormError('Available seats must be a whole number from 1 to 6.');
      return;
    }
    if (!Number.isFinite(pricePerSeat) || pricePerSeat <= 0) {
      setFormError('Enter a price per seat greater than ₹0.');
      return;
    }

    setFormError(null);
    setLoading(true);
    try {
      await publishCarpoolRide({
        origin_city: originCity.trim(),
        origin_address: originAddress.trim(),
        destination_city: destCity.trim(),
        destination_address: destAddress.trim(),
        departure_time: departureTime.toISOString(),
        total_seats: totalSeats,
        price_per_seat: pricePerSeat,
        instant_booking: instantBooking,
      });
      setPublished(true);
    } catch (error: unknown) {
      setFormError(error instanceof Error ? error.message : 'Unable to publish this ride.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Publish"
        onLogoPress={() => navigation.navigate('DriverTabs', { screen: 'DriverDashboard' })}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Publish Interstate Carpool</Text>
          <Text style={styles.subtitle}>
            Offer your empty seats, split highway fuel and meet fellow commuters.
          </Text>
        </View>

        <Card variant="dark" style={styles.formCard}>
          {published ? (
            <View style={styles.successBox}>
              <View style={styles.successIcon}>
                <CheckCircle2 size={36} color={COLORS.semantic.emerald400} />
              </View>
              <Text style={styles.successTitle}>Carpool Route Published!</Text>
              <Text style={styles.successSub}>
                Your ride from {originCity} to {destCity} is now live on the GOHOP passenger carpool
                directory.
              </Text>
              <Button variant="primary" size="md" onPress={() => setPublished(false)}>
                Publish Another Route
              </Button>
            </View>
          ) : (
            <View style={styles.form}>
              {formError ? <Text style={styles.formError}>{formError}</Text> : null}
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Origin City"
                    value={originCity}
                    onChangeText={setOriginCity}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Pickup Hub"
                    value={originAddress}
                    onFocus={() => setActiveHubField('origin')}
                    onChangeText={(value) => {
                      setOriginAddress(value);
                      setOriginCoords(null);
                      setActiveHubField('origin');
                    }}
                  />
                </View>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => void handleUseCurrentOrigin()}
                disabled={detectingGps}
                style={styles.gpsOriginButton}
              >
                {detectingGps ? (
                  <ActivityIndicator size="small" color={COLORS.brand.yellow} />
                ) : (
                  <LocateFixed size={14} color={COLORS.brand.yellow} />
                )}
                <Text style={styles.gpsOriginText}>Use current GPS location for pickup</Text>
              </TouchableOpacity>

              {activeHubField === 'origin' && activeHubQuery.trim().length >= 2 ? (
                <View style={styles.suggestionsPanel}>
                  {hubSuggestionsLoading ? (
                    <Text style={styles.suggestionEmpty}>Searching nearby hubs...</Text>
                  ) : hubSuggestions.length ? (
                    hubSuggestions.map((item, idx) => (
                      <TouchableOpacity
                        key={`${item.lat}-${item.lng}-${idx}`}
                        onPress={() => selectHubSuggestion('origin', item)}
                        style={styles.suggestionRow}
                      >
                        <MapPin size={14} color={COLORS.brand.yellow} />
                        <Text numberOfLines={1} style={styles.suggestionText}>
                          {item.address}
                        </Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <Text style={styles.suggestionEmpty}>No matching pickup hubs found.</Text>
                  )}
                </View>
              ) : null}

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Swap origin and destination route"
                onPress={swapRoute}
                style={styles.swapRouteButton}
              >
                <ArrowUpDown size={15} color={COLORS.brand.yellow} />
                <Text style={styles.swapRouteText}>Swap route</Text>
              </TouchableOpacity>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Dest. City"
                    value={destCity}
                    onChangeText={setDestCity}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Drop Hub"
                    value={destAddress}
                    onFocus={() => setActiveHubField('dest')}
                    onChangeText={(value) => {
                      setDestAddress(value);
                      setDestCoords(null);
                      setActiveHubField('dest');
                    }}
                  />
                </View>
              </View>

              {activeHubField === 'dest' && activeHubQuery.trim().length >= 2 ? (
                <View style={styles.suggestionsPanel}>
                  {hubSuggestionsLoading ? (
                    <Text style={styles.suggestionEmpty}>Searching nearby hubs...</Text>
                  ) : hubSuggestions.length ? (
                    hubSuggestions.map((item, idx) => (
                      <TouchableOpacity
                        key={`${item.lat}-${item.lng}-${idx}`}
                        onPress={() => selectHubSuggestion('dest', item)}
                        style={styles.suggestionRow}
                      >
                        <MapPin size={14} color={COLORS.brand.yellow} />
                        <Text numberOfLines={1} style={styles.suggestionText}>
                          {item.address}
                        </Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <Text style={styles.suggestionEmpty}>No matching drop hubs found.</Text>
                  )}
                </View>
              ) : null}

              {(originCoords || destCoords || userLocation) ? (
                <View style={styles.routeMapPreview}>
                  <LiveRouteMap
                    height={190}
                    pickup={originCoords}
                    dropoff={destCoords}
                    userLocation={userLocation}
                    polyline={directions?.polyline ?? null}
                  />
                  {directions ? (
                    <Text style={styles.routePreviewMeta}>
                      Live road route: {directions.distance_km.toFixed(1)} km · ~{directions.duration_min} mins
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Departure Date</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Choose departure date. ${date ? formatDateLabel(date) : ''}`}
                    onPress={() => setCalendarVisible(true)}
                    style={styles.datePickerButton}
                  >
                    <CalendarDays size={18} color={COLORS.brand.yellow} />
                    <Text style={[styles.datePickerText, !date && styles.datePickerPlaceholder]}>
                      {formatDateLabel(date)}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Departure Time (24h)"
                    value={time}
                    onChangeText={(value) => setTime(normalizeDepartureTime(value))}
                    placeholder="e.g. 09:30"
                    maxLength={5}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Available Seats"
                    keyboardType="number-pad"
                    value={seats}
                    onChangeText={setSeats}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    theme="dark"
                    label="Price / Seat (₹)"
                    keyboardType="number-pad"
                    value={price}
                    onChangeText={setPrice}
                  />
                </View>
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Allow Instant Booking</Text>
                <Switch
                  value={instantBooking}
                  onValueChange={setInstantBooking}
                  trackColor={{ false: COLORS.slate[700], true: COLORS.brand.yellow }}
                  thumbColor={COLORS.white}
                />
              </View>

              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                onPress={handlePublish}
              >
                Publish Ride for Verified Passengers
              </Button>
            </View>
          )}
        </Card>
      </ScrollView>
      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarVisible(false)}
      >
        <View style={styles.calendarBackdrop}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                disabled={
                  visibleMonth.getFullYear() === new Date().getFullYear() &&
                  visibleMonth.getMonth() === new Date().getMonth()
                }
                onPress={() =>
                  setVisibleMonth(
                    (month) => new Date(month.getFullYear(), month.getMonth() - 1, 1)
                  )
                }
                style={styles.monthButton}
              >
                <ChevronLeft size={22} color={COLORS.slate[700]} />
              </TouchableOpacity>
              <Text style={styles.calendarTitle}>
                {visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Next month"
                onPress={() =>
                  setVisibleMonth(
                    (month) => new Date(month.getFullYear(), month.getMonth() + 1, 1)
                  )
                }
                style={styles.monthButton}
              >
                <ChevronRight size={22} color={COLORS.slate[700]} />
              </TouchableOpacity>
            </View>

            <View style={styles.weekdayRow}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <Text key={day} style={styles.weekday}>
                  {day}
                </Text>
              ))}
            </View>
            <View style={styles.calendarGrid}>
              {calendarDays.map((day, index) => {
                if (!day) return <View key={`blank-${index}`} style={styles.calendarCell} />;
                const dayKey = getDateKey(day);
                const isPast = dayKey < todayKey;
                const isSelected = date === dayKey;
                return (
                  <TouchableOpacity
                    key={dayKey}
                    accessibilityRole="button"
                    accessibilityLabel={day.toLocaleDateString()}
                    accessibilityState={{ selected: isSelected, disabled: isPast }}
                    disabled={isPast}
                    onPress={() => {
                      setDate(dayKey);
                      setFormError(null);
                      setCalendarVisible(false);
                    }}
                    style={[
                      styles.calendarCell,
                      isSelected && styles.calendarCellSelected,
                      isPast && styles.calendarCellDisabled,
                    ]}
                  >
                    <Text
                      style={[
                        styles.calendarDay,
                        isSelected && styles.calendarDaySelected,
                        isPast && styles.calendarDayDisabled,
                      ]}
                    >
                      {day.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Button
              variant="ghost"
              size="md"
              onPress={() => setCalendarVisible(false)}
            >
              Close calendar
            </Button>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate[900] },
  scroll: { padding: 16, gap: 16, paddingBottom: 28 },
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.white },
  subtitle: { fontSize: 12, color: COLORS.slate[400] },
  formCard: { padding: 18 },
  form: { gap: 12 },
  row: { flexDirection: 'row', gap: 10 },
  swapRouteButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.slate[800],
  },
  swapRouteText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  fieldLabel: {
    color: COLORS.slate[400],
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  datePickerButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate[700],
    backgroundColor: COLORS.slate[900],
    paddingHorizontal: 12,
  },
  datePickerText: { flex: 1, color: COLORS.white, fontSize: 13, fontWeight: '600' },
  datePickerPlaceholder: { color: COLORS.slate[500] },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.slate[200] },
  successBox: { alignItems: 'center', paddingVertical: 20, gap: 12 },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(16,185,129,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: { fontSize: 19, fontWeight: '800', color: COLORS.white },
  successSub: { fontSize: 13, color: COLORS.slate[400], textAlign: 'center', lineHeight: 19 },
  formError: { fontSize: 12, color: COLORS.semantic.rose400 },
  calendarBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(2, 6, 23, 0.68)',
    padding: 18,
  },
  calendarCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    padding: 18,
    gap: 14,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarTitle: { color: COLORS.slate[900], fontSize: 17, fontWeight: '800' },
  weekdayRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    color: COLORS.slate[500],
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  calendarCellSelected: { backgroundColor: COLORS.brand.navy },
  calendarCellDisabled: { opacity: 0.35 },
  calendarDay: { color: COLORS.slate[800], fontSize: 14, fontWeight: '600' },
  calendarDaySelected: { color: COLORS.white, fontWeight: '800' },
  calendarDayDisabled: { color: COLORS.slate[400] },
  gpsOriginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  gpsOriginText: {
    color: COLORS.brand.yellow,
    fontSize: 12,
    fontWeight: '700',
  },
  suggestionsPanel: {
    backgroundColor: COLORS.slate[900],
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate[700],
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate[800],
  },
  suggestionText: {
    flex: 1,
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  suggestionEmpty: {
    color: COLORS.slate[400],
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  routeMapPreview: {
    gap: 6,
  },
  routePreviewMeta: {
    color: COLORS.brand.yellow,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
});
