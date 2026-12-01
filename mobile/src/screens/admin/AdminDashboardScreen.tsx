import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { fetchAdminOverview } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { AdminOverviewData } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const AdminDashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { logout } = useAuthStore();
  const [data, setData] = React.useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setData(await fetchAdminOverview());
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load platform overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Ops Admin"
        rightActionLabel="Profile"
        onRightAction={() => navigation.navigate('Profile')}
        onLogoPress={() => navigation.navigate('Landing')}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>GOHOP Platform Operations</Text>
          <Text style={styles.subtitle}>
            Overview from recorded rides, revenue, and driver duty status.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.brand.navy} style={{ marginTop: 32 }} />
        ) : loadError ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyText}>{loadError}</Text>
            <Button variant="outline" size="sm" onPress={loadOverview}>
              Try again
            </Button>
          </Card>
        ) : !data ? null : (
          <>
            <View style={styles.kpiGrid}>
              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>ACTIVE RIDES NOW</Text>
                <View style={styles.kpiValRow}>
                  <Text style={styles.kpiVal}>{data.active_rides_now.toLocaleString('en-IN')}</Text>
                  <View style={styles.liveDot} />
                </View>
              </Card>

              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>COMPLETED TODAY</Text>
                <Text style={styles.kpiVal}>{data.completed_today.toLocaleString('en-IN')}</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>ACTIVE DRIVERS</Text>
                <Text style={styles.kpiVal}>{data.active_drivers.toLocaleString('en-IN')}</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <Text style={styles.kpiLabel}>PLATFORM GMV TODAY</Text>
                <Text style={[styles.kpiVal, { color: COLORS.brand.greenDark }]}>
                  {formatCurrency(data.gross_revenue_today)}
                </Text>
              </Card>
            </View>

            <Card style={styles.logsCard}>
              <Text style={styles.logsTitle}>Recent Completed Rides</Text>
              {data.recent_logs.length === 0 ? (
                <Text style={styles.emptyText}>No completed rides have been recorded.</Text>
              ) : (
                <View style={styles.logList}>
                  {data.recent_logs.map((log, index) => (
                    <View key={`${log.time}-${index}`} style={styles.logItem}>
                      <View style={styles.logTop}>
                        <Text style={styles.logTime}>{log.time}</Text>
                        <Text style={styles.logStatus}>{log.status}</Text>
                      </View>
                      <Text style={styles.logEvent}>{log.event}</Text>
                    </View>
                  ))}
                </View>
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface.background },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.slate[900] },
  subtitle: { fontSize: 12, color: COLORS.slate[500] },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48.3%', gap: 6, padding: 14, borderRadius: RADIUS.lg },
  kpiLabel: { fontSize: 10, fontWeight: '800', color: COLORS.slate[500] },
  kpiValRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kpiVal: { fontSize: 21, fontWeight: '800', color: COLORS.brand.navy, marginTop: 2 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.brand.green },
  emptyCard: { alignItems: 'center', gap: 12, paddingVertical: 20 },
  emptyText: { fontSize: 13, color: COLORS.slate[500], textAlign: 'center' },
  logsCard: { gap: 12 },
  logsTitle: { fontSize: 16, fontWeight: '800', color: COLORS.slate[900] },
  logList: { gap: 10 },
  logItem: {
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    gap: 6,
  },
  logTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logTime: { fontSize: 11, color: COLORS.slate[400], fontWeight: '700' },
  logStatus: { fontSize: 11, fontWeight: '700', color: COLORS.brand.greenDark },
  logEvent: { fontSize: 12, fontWeight: '600', color: COLORS.slate[800], lineHeight: 17 },
});
