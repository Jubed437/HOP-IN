import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { fetchDriverCarpools } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { DriverCarpool } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const DriverIntercityScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const isFocused = useIsFocused();
  const { logout } = useAuthStore();
  const [rides, setRides] = React.useState<DriverCarpool[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadRides = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setRides(await fetchDriverCarpools());
    } catch (error: unknown) {
      setLoadError(
        error instanceof Error ? error.message : 'Unable to load your intercity trips.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    if (isFocused) void loadRides();
  }, [isFocused, loadRides]);

  const publishRide = () => {
    navigation.navigate('DriverTabs', { screen: 'OfferRide' });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Intercity Pool"
        onLogoPress={() => navigation.navigate('DriverTabs', { screen: 'DriverDashboard' })}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text style={styles.title}>Your Intercity Trips</Text>
            <Text style={styles.subtitle}>
              Published trips and passenger seat bookings.
            </Text>
          </View>
          <Button size="sm" onPress={publishRide}>Publish trip</Button>
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color={COLORS.brand.yellow} />
            <Text style={styles.stateText}>Loading your trips…</Text>
          </View>
        ) : loadError ? (
          <Card variant="dark" style={styles.stateCard}>
            <Text style={styles.stateText}>{loadError}</Text>
            <Button variant="outline" size="sm" onPress={() => void loadRides()}>
              Try again
            </Button>
          </Card>
        ) : rides.length === 0 ? (
          <Card variant="dark" style={styles.stateCard}>
            <Text style={styles.emptyTitle}>No intercity trips yet</Text>
            <Text style={styles.emptyText}>
              Publish a trip to manage it here and see passenger bookings.
            </Text>
            <Button size="sm" onPress={publishRide}>Publish an intercity trip</Button>
          </Card>
        ) : (
          <View style={styles.rideList}>
            {rides.map((ride) => (
              <Card key={ride.id} variant="dark" style={styles.rideCard}>
                <View style={styles.routeRow}>
                  <Text style={styles.route} numberOfLines={1}>
                    {ride.origin.city} → {ride.destination.city}
                  </Text>
                  <Text style={styles.status}>{ride.status.replace(/_/g, ' ')}</Text>
                </View>
                <Text style={styles.address} numberOfLines={2}>
                  {ride.origin.address} → {ride.destination.address}
                </Text>
                <View style={styles.tripDetails}>
                  <Text style={styles.detail}>{ride.departureTime}</Text>
                  <Text style={styles.detail}>
                    {ride.availableSeats}/{ride.totalSeats} seats left
                  </Text>
                  <Text style={styles.price}>{formatCurrency(ride.pricePerSeat)} / seat</Text>
                </View>

                <View style={styles.bookingHeader}>
                  <Text style={styles.bookingTitle}>Passenger bookings</Text>
                  <Text style={styles.bookingCount}>{ride.bookings.length}</Text>
                </View>
                {ride.bookings.length === 0 ? (
                  <Text style={styles.emptyText}>No seat bookings for this trip yet.</Text>
                ) : (
                  ride.bookings.map((booking) => (
                    <View key={booking.id} style={styles.bookingRow}>
                      <View style={styles.bookingCopy}>
                        <Text style={styles.passengerName}>{booking.passengerName}</Text>
                        <Text style={styles.detail}>
                          {booking.seatsBooked} {booking.seatsBooked === 1 ? 'seat' : 'seats'} ·{' '}
                          {booking.bookingStatus}
                        </Text>
                      </View>
                      <Text style={styles.price}>{formatCurrency(booking.totalPrice)}</Text>
                    </View>
                  ))
                )}
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.slate[950],
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 32,
    gap: 18,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingCopy: {
    flex: 1,
    gap: 5,
  },
  title: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: COLORS.slate[300],
    fontSize: 13,
    lineHeight: 19,
  },
  stateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 150,
    gap: 12,
    padding: 20,
  },
  stateText: {
    color: COLORS.slate[200],
    fontSize: 14,
    textAlign: 'center',
  },
  emptyTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyText: {
    color: COLORS.slate[300],
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  rideList: {
    gap: 14,
  },
  rideCard: {
    gap: 12,
    padding: 16,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  route: {
    flex: 1,
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
  },
  status: {
    color: COLORS.brand.yellow,
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  address: {
    color: COLORS.slate[300],
    fontSize: 13,
    lineHeight: 19,
  },
  tripDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  detail: {
    color: COLORS.slate[300],
    fontSize: 12,
  },
  price: {
    color: COLORS.brand.yellow,
    fontSize: 13,
    fontWeight: '800',
  },
  bookingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[700],
    paddingTop: 12,
  },
  bookingTitle: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  bookingCount: {
    color: COLORS.slate[300],
    fontSize: 12,
    fontWeight: '700',
  },
  bookingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[800],
    padding: 12,
  },
  bookingCopy: {
    flex: 1,
    gap: 4,
  },
  passengerName: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
