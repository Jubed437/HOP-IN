import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, Clock, LogIn, LogOut, Star, User, Wallet } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useTranslation } from '../../i18n/translations';
import { fetchUserHistory, fetchWalletBalance } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { HistoryTrip, WalletBalance } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute();
  const isStandalone = route.name === 'Profile';
  const { t } = useTranslation();
  const { user, isAuthenticated, logout } = useAuthStore();
  const [history, setHistory] = React.useState<HistoryTrip[]>([]);
  const [wallet, setWallet] = React.useState<WalletBalance | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [historyError, setHistoryError] = React.useState<string | null>(null);
  const [walletError, setWalletError] = React.useState<string | null>(null);

  const loadAccountData = React.useCallback(async () => {
    setHistory([]);
    setWallet(null);
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setHistoryError(null);
    setWalletError(null);
    const [historyResult, walletResult] = await Promise.allSettled([
      fetchUserHistory(),
      fetchWalletBalance(),
    ]);

    if (historyResult.status === 'fulfilled') {
      setHistory(historyResult.value);
    } else {
      setHistoryError(
        historyResult.reason instanceof Error
          ? historyResult.reason.message
          : 'Unable to load ride history.'
      );
    }

    if (walletResult.status === 'fulfilled') {
      setWallet(walletResult.value);
    } else {
      setWalletError(
        walletResult.reason instanceof Error
          ? walletResult.reason.message
          : 'Unable to load wallet balance.'
      );
    }
    setLoading(false);
  }, [isAuthenticated, user?.id]);

  React.useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  const initials = user?.name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const openRideHistory = () =>
    navigation.navigate('PassengerTabs', { screen: 'RideHistory' });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <HeaderBar
        roleLabel={t.footerProfile}
        rightActionLabel={t.footerCityRides}
        onRightAction={() => navigation.navigate('Landing')}
        onLogoPress={() => navigation.navigate('Landing')}
      />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.container}>
          <Text style={styles.pageTitle}>{t.profileTitle}</Text>

          {!isAuthenticated || !user ? (
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View style={styles.iconBadge}>
                  <User size={18} color={COLORS.brand.yellow} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Sign in to view your account</Text>
                  <Text style={styles.sectionSub}>
                    Your profile and account data are available after signing in.
                  </Text>
                </View>
              </View>
              <Button
                variant="primary"
                size="md"
                fullWidth
                leftIcon={<LogIn size={16} color={COLORS.white} />}
                onPress={() => navigation.navigate('Login')}
              >
                {t.signInNow}
              </Button>
            </Card>
          ) : (
            <>
              <Card style={styles.profileCard}>
                <View style={styles.profileTop}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>
                  <View style={styles.profileInfo}>
                    <Text style={styles.userName}>{user.name}</Text>
                    {user.phone ? <Text style={styles.userMeta}>{user.phone}</Text> : null}
                    {user.email ? <Text style={styles.userMeta}>{user.email}</Text> : null}
                    <View style={styles.badgeRow}>
                      <Badge variant={user.verified ? 'success' : 'yellow'}>
                        {user.verified ? 'Verified' : 'Not verified'}
                      </Badge>
                      <Badge variant="yellow">{user.role}</Badge>
                    </View>
                  </View>
                </View>

                <View style={styles.details}>
                  <Text style={styles.detailText}>Account ID: {user.id}</Text>
                  {user.totalRides !== undefined ? (
                    <Text style={styles.detailText}>
                      {t.totalRides}: {user.totalRides}
                    </Text>
                  ) : null}
                  {user.rating !== undefined ? (
                    <View style={styles.ratingRow}>
                      <Star
                        size={14}
                        color={COLORS.semantic.amber500}
                        fill={COLORS.semantic.amber500}
                      />
                      <Text style={styles.detailText}>
                        {t.ratingLabel}: {user.rating}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Card>

              <Card style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconBadge}>
                    <Wallet size={18} color={COLORS.brand.yellow} />
                  </View>
                  <Text style={styles.sectionTitle}>{t.walletBalance}</Text>
                </View>
                {loading && !wallet ? (
                  <ActivityIndicator color={COLORS.brand.navy} />
                ) : wallet ? (
                  <Text style={styles.walletAmount}>{formatCurrency(wallet.balance)}</Text>
                ) : (
                  <Text style={styles.sectionSub}>
                    {walletError || 'Wallet balance is unavailable.'}
                  </Text>
                )}
              </Card>

              <Card style={styles.sectionCard}>
                <View style={styles.sectionHeader}>
                  <View style={styles.iconBadge}>
                    <Clock size={18} color={COLORS.brand.yellow} />
                  </View>
                  <Text style={styles.sectionTitle}>{t.myRidesTitle}</Text>
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={openRideHistory}
                    rightIcon={<ChevronRight size={15} color={COLORS.brand.yellow} />}
                  >
                    {t.viewAllRides}
                  </Button>
                </View>
                {loading && history.length === 0 ? (
                  <ActivityIndicator color={COLORS.brand.navy} />
                ) : historyError ? (
                  <Text style={styles.sectionSub}>{historyError}</Text>
                ) : history.length === 0 ? (
                  <Text style={styles.sectionSub}>No rides found for this account.</Text>
                ) : (
                  <View style={styles.ridesList}>
                    {history.slice(0, 2).map((trip) => (
                      <View key={trip.id} style={styles.rideItem}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rideRoute} numberOfLines={1}>
                            {trip.origin} → {trip.destination}
                          </Text>
                          <Text style={styles.rideMeta}>
                            {trip.date} · {trip.type}
                          </Text>
                        </View>
                        <Text style={styles.rideFare}>{formatCurrency(trip.amount)}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Card>

              {historyError || walletError ? (
                <Button variant="outline" size="sm" onPress={loadAccountData}>
                  Try loading account data again
                </Button>
              ) : null}

              <Button
                variant="destructive"
                size="md"
                fullWidth
                leftIcon={<LogOut size={16} color={COLORS.white} />}
                onPress={() => {
                  logout();
                  navigation.navigate('Landing');
                }}
              >
                {t.signOut}
              </Button>
            </>
          )}
        </View>
      </ScrollView>
      {isStandalone && <BottomFooterBar activeTab="profile" />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.slate[50] },
  scrollContent: { padding: 16, paddingBottom: 40 },
  container: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    gap: 14,
  },
  pageTitle: { fontSize: 22, fontWeight: '800', color: COLORS.brand.navy },
  profileCard: { gap: 14 },
  profileTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.brand.yellowPale,
    borderWidth: 2,
    borderColor: COLORS.brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '800', color: COLORS.brand.yellowDark },
  profileInfo: { flex: 1, gap: 3 },
  userName: { fontSize: 17, fontWeight: '800', color: COLORS.brand.navy },
  userMeta: { fontSize: 12, color: COLORS.slate[500] },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  details: {
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  detailText: { fontSize: 13, color: COLORS.slate[600] },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sectionCard: { gap: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brand.yellowPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: COLORS.brand.navy },
  sectionSub: { fontSize: 12, color: COLORS.slate[500], lineHeight: 18 },
  walletAmount: { fontSize: 22, fontWeight: '800', color: COLORS.brand.navy },
  ridesList: { gap: 8 },
  rideItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.slate[50],
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    gap: 10,
  },
  rideRoute: { fontSize: 13, fontWeight: '700', color: COLORS.brand.navy },
  rideMeta: { fontSize: 11, color: COLORS.slate[500], marginTop: 2 },
  rideFare: { fontSize: 14, fontWeight: '800', color: COLORS.brand.navy },
});
