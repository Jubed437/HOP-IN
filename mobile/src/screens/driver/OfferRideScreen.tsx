import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CheckCircle2 } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { publishCarpoolRide } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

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
  const [seats, setSeats] = React.useState('');
  const [price, setPrice] = React.useState('');
  const [instantBooking, setInstantBooking] = React.useState(true);

  const handlePublish = async () => {
    const totalSeats = Number(seats);
    const pricePerSeat = Number(price);
    const departureTime = new Date(`${date}T${time}:00`);
    if (
      !originCity.trim() ||
      !originAddress.trim() ||
      !destCity.trim() ||
      !destAddress.trim() ||
      !date ||
      !time ||
      !Number.isInteger(totalSeats) ||
      totalSeats < 1 ||
      totalSeats > 6 ||
      !Number.isFinite(pricePerSeat) ||
      pricePerSeat <= 0 ||
      Number.isNaN(departureTime.getTime()) ||
      departureTime <= new Date()
    ) {
      setFormError('Enter valid route details, a future departure time, 1–6 seats, and a positive price.');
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
                    onChangeText={setOriginAddress}
                  />
                </View>
              </View>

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
                    onChangeText={setDestAddress}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Input theme="dark" label="Date" value={date} onChangeText={setDate} />
                </View>
                <View style={{ flex: 1 }}>
                  <Input theme="dark" label="Time (24h)" value={time} onChangeText={setTime} />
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
});
