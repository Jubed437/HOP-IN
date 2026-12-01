import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { fetchDriverEarnings, updateDriverDuty } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { DriverEarningsSummary } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const DriverDashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { logout } = useAuthStore();
  const [earnings, setEarnings] = React.useState<DriverEarningsSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [dutyError, setDutyError] = React.useState<string | null>(null);
  const [updatingDuty, setUpdatingDuty] = React.useState(false);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setEarnings(await fetchDriverEarnings());
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load driver details.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const toggleDuty = async () => {
    if (!earnings || updatingDuty) return;
    setDutyError(null);
    setUpdatingDuty(true);
    try {
      const result = await updateDriverDuty(!earnings.is_online);
      setEarnings({ ...earnings, is_online: result.is_online });
    } catch (error: unknown) {
      setDutyError(error instanceof Error ? error.message : 'Unable to update duty status.');
    } finally {
      setUpdatingDuty(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Driver"
        rightActionLabel="Profile"
        onRightAction={() => navigation.navigate('Profile')}
        onLogoPress={() => navigation.navigate('Landing')}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.brand.yellow} style={{ marginTop: 32 }} />
        ) : loadError ? (
          <Card variant="dark" style={styles.stateCard}>
            <Text style={styles.stateText}>{loadError}</Text>
            <Button variant="outline" size="sm" onPress={loadDashboard}>
              Try again
            </Button>
          </Card>
        ) : earnings ? (
          <>
            <Button
              variant="outline"
              size="md"
              fullWidth
              loading={updatingDuty}
              onPress={toggleDuty}
              style={earnings.is_online ? styles.onlineButton : styles.offlineButton}
            >
              {earnings.is_online ? 'Online · Accepting rides' : 'Offline'}
            </Button>
            {dutyError ? <Text style={styles.errorText}>{dutyError}</Text> : null}

            <View style={styles.metricsGrid}>
              <Card variant="dark" style={styles.metricCard}>
                <Text style={styles.metricLabel}>EARNINGS THIS WEEK</Text>
                <Text style={[styles.metricValue, { color: COLORS.brand.yellow }]}>
                  {formatCurrency(earnings.week_total)}
                </Text>
              </Card>

              <Card variant="dark" style={styles.metricCard}>
                <Text style={styles.metricLabel}>COMPLETED RIDES</Text>
                <Text style={styles.metricValue}>{earnings.total_trips}</Text>
              </Card>

              <Card variant="dark" style={styles.metricCard}>
                <Text style={styles.metricLabel}>DRIVER RATING</Text>
                <Text style={styles.metricValue}>{earnings.rating}</Text>
              </Card>

              <Card variant="dark" style={styles.metricCard}>
                <Text style={styles.metricLabel}>VERIFICATION</Text>
                <Text style={styles.metricValue}>{earnings.verification_status}</Text>
              </Card>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate[900] },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  onlineButton: {
    borderColor: COLORS.semantic.emerald400,
    backgroundColor: 'rgba(16,185,129,0.12)',
  },
  offlineButton: {
    borderColor: COLORS.semantic.rose400,
    backgroundColor: 'rgba(251,113,133,0.12)',
  },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: { width: '48.3%', gap: 4, padding: 14 },
  metricLabel: { fontSize: 10, fontWeight: '700', color: COLORS.slate[400], letterSpacing: 0.6 },
  metricValue: { fontSize: 20, fontWeight: '800', color: COLORS.white, marginTop: 2 },
  stateCard: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  stateText: { fontSize: 13, color: COLORS.slate[300], textAlign: 'center' },
  errorText: { fontSize: 12, color: COLORS.semantic.rose400, textAlign: 'center' },
});
