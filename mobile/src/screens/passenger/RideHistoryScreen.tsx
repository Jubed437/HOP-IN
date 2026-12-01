import React from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FileText, LogIn } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { fetchUserHistory } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { HistoryTrip } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const RideHistoryScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { logout, isAuthenticated, user } = useAuthStore();
  const [history, setHistory] = React.useState<HistoryTrip[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadHistory = React.useCallback(async () => {
    setHistory([]);
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchUserHistory();
      setHistory(data);
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load ride history.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.id]);

  React.useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const showInvoice = (trip: HistoryTrip) => {
    Alert.alert(
      `Ride details ${trip.ride_code ? `#${trip.ride_code}` : ''}`,
      `Service: ${trip.type}\nRoute: ${trip.origin} → ${trip.destination}${trip.driver ? `\nDriver: ${trip.driver}` : ''}\nDate: ${trip.date}\nFare: ${formatCurrency(trip.amount)}`
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        roleLabel="My Trips"
        onLogoPress={() => navigation.navigate('Landing')}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>My Trips & Invoices</Text>
          <Text style={styles.subtitle}>City rides recorded for your account</Text>
        </View>

        {!isAuthenticated ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>Sign in to view your ride history.</Text>
            <Button
              variant="primary"
              size="md"
              onPress={() => navigation.navigate('Login')}
              leftIcon={<LogIn size={15} color={COLORS.white} />}
            >
              Sign in
            </Button>
          </Card>
        ) : loading ? (
          <ActivityIndicator size="large" color={COLORS.brand.navy} style={{ marginTop: 24 }} />
        ) : loadError ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{loadError}</Text>
            <Button variant="outline" size="sm" onPress={loadHistory}>
              Try again
            </Button>
          </Card>
        ) : history.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>No rides found for this account.</Text>
          </Card>
        ) : (
          <View style={styles.list}>
            {history.map((trip) => (
              <Card key={trip.id} style={styles.tripCard}>
                <View style={styles.topMeta}>
                  <Badge variant="yellow">{trip.type}</Badge>
                  <Text style={styles.tripId}>#{trip.ride_code || trip.id}</Text>
                  <Text style={styles.tripDate}>• {trip.date}</Text>
                </View>

                <View style={styles.routeList}>
                  <View style={styles.routeLine}>
                    <View style={[styles.dot, { backgroundColor: COLORS.brand.green }]} />
                    <Text style={styles.addr}>{trip.origin}</Text>
                  </View>
                  <View style={styles.routeLine}>
                    <View style={[styles.dot, { backgroundColor: COLORS.semantic.amber500 }]} />
                    <Text style={styles.addr}>{trip.destination}</Text>
                  </View>
                </View>

                <View style={styles.bottomRow}>
                  <View style={styles.priceWrap}>
                    <Text style={styles.amount}>{formatCurrency(trip.amount)}</Text>
                    <Badge variant="success">{trip.status}</Badge>
                  </View>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => showInvoice(trip)}
                    leftIcon={<FileText size={14} color={COLORS.brand.navy} />}
                  >
                    Details
                  </Button>
                </View>
              </Card>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface.background },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.brand.navy },
  subtitle: { fontSize: 12, color: COLORS.slate[500] },
  list: { gap: 12 },
  emptyCard: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  emptyText: { fontSize: 13, color: COLORS.slate[500], textAlign: 'center' },
  tripCard: { gap: 12 },
  topMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  tripId: { fontSize: 12, color: COLORS.slate[400], fontWeight: '600' },
  tripDate: { fontSize: 12, color: COLORS.slate[500] },
  routeList: { gap: 6 },
  routeLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  addr: { fontSize: 13, fontWeight: '600', color: COLORS.slate[700], flex: 1 },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  priceWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  amount: { fontSize: 18, fontWeight: '800', color: COLORS.brand.navy },
});
