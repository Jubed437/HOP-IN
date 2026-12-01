import React from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Download } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { EarningsBarChart } from '../../components/common/EarningsBarChart';
import { HeaderBar } from '../../components/common/HeaderBar';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { fetchDriverEarnings, requestInstantPayout } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { DriverEarningsSummary } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const EarningsScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { logout } = useAuthStore();
  const [summary, setSummary] = React.useState<DriverEarningsSummary | null>(null);
  const [payingOut, setPayingOut] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [payoutError, setPayoutError] = React.useState<string | null>(null);
  const [upiId, setUpiId] = React.useState('');

  const loadSummary = React.useCallback(async () => {
    setLoadError(null);
    try {
      setSummary(await fetchDriverEarnings());
    } catch (error: unknown) {
      setLoadError(error instanceof Error ? error.message : 'Unable to load earnings.');
    }
  }, []);

  React.useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handlePayout = async () => {
    if (!summary) return;
    if (!upiId.trim()) {
      setPayoutError('Enter your UPI ID before requesting a payout.');
      return;
    }
    setPayingOut(true);
    setPayoutError(null);
    try {
      const res = await requestInstantPayout(summary.available_balance, upiId.trim());
      Alert.alert(
        'Payout processed',
        `${formatCurrency(res.amount)} transferred to ${res.upi_id}\nReference: ${res.reference_no}`
      );
      await loadSummary();
    } catch (error: unknown) {
      setPayoutError(error instanceof Error ? error.message : 'Unable to process payout.');
    } finally {
      setPayingOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        variant="dark"
        roleLabel="Earnings"
        onLogoPress={() => navigation.navigate('DriverTabs', { screen: 'DriverDashboard' })}
        onLogout={() => {
          logout();
          navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
        }}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Driver Earnings & Direct Payouts</Text>
          <Text style={styles.subtitle}>
            Weekly net revenue and instant UPI bank withdrawal.
          </Text>
        </View>

        {loadError ? (
          <Card variant="dark" style={styles.stateCard}>
            <Text style={styles.stateText}>{loadError}</Text>
            <Button variant="outline" size="sm" onPress={loadSummary}>
              Try again
            </Button>
          </Card>
        ) : !summary ? (
          <ActivityIndicator size="large" color={COLORS.brand.yellow} style={{ marginTop: 32 }} />
        ) : (
          <>
            <TextInput
              value={upiId}
              onChangeText={(value) => {
                setUpiId(value);
                setPayoutError(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="UPI ID"
              placeholderTextColor={COLORS.slate[500]}
              style={styles.upiInput}
            />
            {payoutError ? <Text style={styles.payoutError}>{payoutError}</Text> : null}
            <Button
              variant="primary"
              size="md"
              fullWidth
              loading={payingOut}
              disabled={!upiId.trim() || summary.available_balance <= 0}
              onPress={handlePayout}
              leftIcon={<Download size={16} color={COLORS.brand.navy} />}
            >
              Instant Bank Payout ({formatCurrency(summary.available_balance)})
            </Button>

            <View style={styles.statsRow}>
              <Card variant="dark" style={styles.statCard}>
                <Text style={styles.statLabel}>Available Balance</Text>
                <Text style={[styles.statVal, { color: COLORS.brand.yellow }]}>
                  {formatCurrency(summary.available_balance)}
                </Text>
                <Text style={styles.statGreen}>
                  {summary.available_balance > 0 ? 'Available for payout' : 'No available balance'}
                </Text>
              </Card>

              <Card variant="dark" style={styles.statCard}>
                <Text style={styles.statLabel}>Total This Week</Text>
                <Text style={styles.statVal}>{formatCurrency(summary.week_total)}</Text>
                <Text style={styles.statSub}>{summary.total_trips} trips total</Text>
              </Card>
            </View>

            <Card variant="dark" style={styles.chartCard}>
              <Text style={styles.chartTitle}>Daily Earnings Trend (Tap bar for details)</Text>
              <EarningsBarChart data={summary.chart_data} />
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate[900] },
  scroll: { padding: 16, gap: 14, paddingBottom: 28 },
  header: { gap: 4 },
  title: { fontSize: 21, fontWeight: '800', color: COLORS.white },
  subtitle: { fontSize: 12, color: COLORS.slate[400] },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, gap: 4 },
  statLabel: { fontSize: 11, color: COLORS.slate[400], fontWeight: '600' },
  statVal: { fontSize: 24, fontWeight: '800', color: COLORS.white },
  statGreen: { fontSize: 10, color: COLORS.semantic.emerald400, fontWeight: '700' },
  statSub: { fontSize: 10, color: COLORS.slate[400] },
  chartCard: { gap: 12 },
  chartTitle: { fontSize: 15, fontWeight: '800', color: COLORS.white },
  upiInput: {
    borderWidth: 1,
    borderColor: COLORS.slate[700],
    borderRadius: 10,
    color: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  payoutError: { fontSize: 12, color: COLORS.semantic.rose400 },
  stateCard: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  stateText: { fontSize: 13, color: COLORS.slate[300], textAlign: 'center' },
});
