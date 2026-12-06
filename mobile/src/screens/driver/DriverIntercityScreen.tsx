import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { MessageCircle, X } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { RideInteractionModal } from '../../components/common/RideInteractionModal';
import {
  fetchCarpoolNotifications,
  fetchDriverCarpools,
  markCarpoolNotificationRead,
  openAuthenticatedWebSocket,
} from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { CarpoolNotification, DriverCarpool, RideCounterpart } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const DriverIntercityScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const isFocused = useIsFocused();
  const { logout, token } = useAuthStore();
  const [rides, setRides] = React.useState<DriverCarpool[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [notifications, setNotifications] = React.useState<CarpoolNotification[]>([]);
  const [notificationError, setNotificationError] = React.useState<string | null>(null);
  const [chat, setChat] = React.useState<{
    bookingId: string;
    counterpart: RideCounterpart;
    pickupAddress: string;
    dropoffAddress: string;
  } | null>(null);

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

  const loadNotifications = React.useCallback(async () => {
    try {
      setNotifications(await fetchCarpoolNotifications());
      setNotificationError(null);
    } catch (error: unknown) {
      setNotificationError(
        error instanceof Error ? error.message : 'Unable to load booking notifications.'
      );
    }
  }, []);

  React.useEffect(() => {
    if (!isFocused) return undefined;
    let active = true;
    let retryCount = 0;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let socket: WebSocket | null = null;

    void loadRides();
    void loadNotifications();

    const scheduleReconnect = () => {
      const delay = Math.min(1000 * 2 ** retryCount, 15000);
      retryCount += 1;
      reconnectTimer = setTimeout(connect, delay);
    };

    const connect = () => {
      if (!active) return;
      try {
        socket = openAuthenticatedWebSocket('/ws/carpools/driver');
      } catch (error: unknown) {
        setNotificationError(
          error instanceof Error ? error.message : 'Unable to connect for booking notifications.'
        );
        scheduleReconnect();
        return;
      }
      socket.onopen = () => {
        retryCount = 0;
        setNotificationError(null);
      };
      socket.onmessage = (event) => {
        let message: { type?: unknown; notification?: unknown };
        try {
          message = JSON.parse(String(event.data)) as {
            type?: unknown;
            notification?: unknown;
          };
        } catch {
          setNotificationError('Received an invalid booking notification.');
          return;
        }
        if (
          message.type !== 'carpool_booking' ||
          typeof message.notification !== 'object' ||
          message.notification === null ||
          Array.isArray(message.notification)
        ) {
          return;
        }
        const notification = message.notification as Record<string, unknown>;
        if (
          typeof notification.id !== 'string' ||
          typeof notification.title !== 'string' ||
          typeof notification.message !== 'string' ||
          typeof notification.type !== 'string' ||
          typeof notification.is_read !== 'boolean' ||
          typeof notification.created_at !== 'string'
        ) {
          setNotificationError('Received an invalid booking notification.');
          return;
        }
        const bookingNotice: CarpoolNotification = {
          id: notification.id,
          title: notification.title,
          message: notification.message,
          type: notification.type,
          is_read: notification.is_read,
          created_at: notification.created_at,
        };
        setNotifications((current) =>
          current.some((item) => item.id === bookingNotice.id)
            ? current
            : [bookingNotice, ...current]
        );
        void loadRides();
      };
      socket.onclose = () => {
        if (active) scheduleReconnect();
      };
    };

    connect();
    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [isFocused, loadNotifications, loadRides, token]);

  const publishRide = () => {
    navigation.navigate('DriverTabs', { screen: 'OfferRide' });
  };

  const dismissNotification = async (notificationId: string) => {
    try {
      await markCarpoolNotificationRead(notificationId);
      setNotifications((current) => current.filter((item) => item.id !== notificationId));
      setNotificationError(null);
    } catch (error: unknown) {
      setNotificationError(
        error instanceof Error ? error.message : 'Unable to dismiss this notification.'
      );
    }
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
        {notifications.length ? (
          <View style={styles.notificationList}>
            {notifications.map((notification) => (
              <View key={notification.id} style={styles.notificationBanner}>
                <View style={styles.notificationCopy}>
                  <Text style={styles.notificationTitle}>{notification.title}</Text>
                  <Text style={styles.notificationMessage}>{notification.message}</Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss booking notification"
                  onPress={() => void dismissNotification(notification.id)}
                  style={styles.dismissButton}
                >
                  <X size={18} color={COLORS.brand.navy} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        ) : null}
        {notificationError ? <Text style={styles.notificationError}>{notificationError}</Text> : null}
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
                        {booking.passengerPhone ? (
                          <Text style={styles.detail}>{booking.passengerPhone}</Text>
                        ) : null}
                        {typeof booking.passengerRating === 'number' ? (
                          <Text style={styles.detail}>
                            ★ {booking.passengerRating.toFixed(1)}
                            {typeof booking.passengerTotalRides === 'number'
                              ? ` · ${booking.passengerTotalRides} trips`
                              : ''}
                          </Text>
                        ) : null}
                      </View>
                      <View style={styles.bookingActions}>
                        <Text style={styles.price}>{formatCurrency(booking.totalPrice)}</Text>
                        <Button
                          size="sm"
                          leftIcon={<MessageCircle size={15} color={COLORS.white} />}
                          onPress={() =>
                            setChat({
                              bookingId: booking.id,
                              counterpart: {
                                id: booking.passengerId,
                                name: booking.passengerName,
                                phone: booking.passengerPhone ?? null,
                                rating: booking.passengerRating ?? 5,
                                total_trips: booking.passengerTotalRides ?? 0,
                                avatar_url: booking.passengerAvatar ?? null,
                              },
                              pickupAddress: ride.origin.address,
                              dropoffAddress: ride.destination.address,
                            })
                          }
                        >
                          Message
                        </Button>
                      </View>
                    </View>
                  ))
                )}
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
      {chat ? (
        <RideInteractionModal
          visible
          rideId={chat.bookingId}
          role="driver"
          contextType="carpool"
          counterpart={chat.counterpart}
          pickupAddress={chat.pickupAddress}
          dropoffAddress={chat.dropoffAddress}
          onClose={() => setChat(null)}
        />
      ) : null}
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
  notificationList: { gap: 8 },
  notificationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brand.yellowPale,
    borderWidth: 1,
    borderColor: COLORS.brand.yellow,
    padding: 12,
  },
  notificationCopy: { flex: 1, gap: 3 },
  notificationTitle: { color: COLORS.brand.navy, fontSize: 13, fontWeight: '900' },
  notificationMessage: { color: COLORS.slate[700], fontSize: 12, lineHeight: 17 },
  notificationError: { color: COLORS.semantic.rose400, fontSize: 12 },
  dismissButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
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
  bookingActions: { alignItems: 'flex-end', gap: 8 },
  passengerName: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
