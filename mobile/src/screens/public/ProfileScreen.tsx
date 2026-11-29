import React from 'react';
import {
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
  Briefcase,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  Globe,
  Home,
  LogIn,
  LogOut,
  PhoneCall,
  ShieldCheck,
  Star,
  User,
  Wallet,
} from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { HeaderBar } from '../../components/common/HeaderBar';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { LanguageSelector } from '../../components/common/LanguageSelector';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useTranslation } from '../../i18n/translations';
import { MOCK_RIDE_HISTORY } from '../../services/mockData';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils/formatters';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { t } = useTranslation();
  const { user, isAuthenticated, loginAs, logout, updateUser } = useAuthStore();

  const [editing, setEditing] = React.useState(false);
  const [nameInput, setNameInput] = React.useState(user?.name || 'Aarav Sharma');
  const [phoneInput, setPhoneInput] = React.useState(user?.phone || '+91 98765 43210');
  const [emailInput, setEmailInput] = React.useState(user?.email || 'aarav.sharma@example.com');
  const [sosInput, setSosInput] = React.useState('+91 98111 00099');

  const [helmetCheck, setHelmetCheck] = React.useState(true);
  const [preferAc, setPreferAc] = React.useState(true);
  const [autoShareSos, setAutoShareSos] = React.useState(true);

  const displayName = user?.name || nameInput;
  const displayPhone = user?.phone || phoneInput;
  const displayEmail = user?.email || emailInput;
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSaveProfile = () => {
    if (!isAuthenticated) {
      loginAs('passenger', {
        name: nameInput,
        phone: phoneInput,
        email: emailInput,
      });
    } else {
      updateUser({
        name: nameInput,
        phone: phoneInput,
        email: emailInput,
      });
    }
    setEditing(false);
  };

  const handleOpenMyRides = () => {
    if (!isAuthenticated) {
      loginAs('passenger');
    }
    navigation.navigate('PassengerTabs', { screen: 'RideHistory' });
  };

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

          {/* Profile Header Card */}
          <Card style={styles.profileCard}>
            <View style={styles.profileTop}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials || 'GH'}</Text>
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.userName}>{displayName}</Text>
                <Text style={styles.userMeta}>{displayPhone}</Text>
                <Text style={styles.userMeta}>{displayEmail}</Text>
                <View style={styles.badgeRow}>
                  <Badge variant="success">{t.verifiedRider}</Badge>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setEditing(!editing)}
                style={styles.editBtn}
              >
                <Edit3 size={16} color={COLORS.brand.yellow} />
              </TouchableOpacity>
            </View>

            {/* Quick Stats */}
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{user?.totalRides ?? 42}</Text>
                <Text style={styles.statLabel}>{t.totalRides}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <View style={styles.ratingRow}>
                  <Star size={14} color={COLORS.semantic.amber500} fill={COLORS.semantic.amber500} />
                  <Text style={styles.statValue}>{user?.rating ?? 4.9}</Text>
                </View>
                <Text style={styles.statLabel}>{t.ratingLabel}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: COLORS.brand.greenDark }]}>₹450</Text>
                <Text style={styles.statLabel}>{t.walletBalance}</Text>
              </View>
            </View>

            {editing && (
              <View style={styles.editForm}>
                <Input
                  label={t.fullName}
                  value={nameInput}
                  onChangeText={setNameInput}
                  icon={<User size={15} color={COLORS.slate[500]} />}
                />
                <Input
                  label={t.phoneNumber}
                  value={phoneInput}
                  onChangeText={setPhoneInput}
                  icon={<PhoneCall size={15} color={COLORS.slate[500]} />}
                />
                <Input
                  label={t.emailAddress}
                  value={emailInput}
                  onChangeText={setEmailInput}
                />
                <Input
                  label={t.emergencyContact}
                  value={sosInput}
                  onChangeText={setSosInput}
                />
                <View style={styles.editActions}>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => setEditing(false)}
                    style={{ flex: 1 }}
                  >
                    {t.cancel}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onPress={handleSaveProfile}
                    style={{ flex: 1 }}
                  >
                    {t.saveChanges}
                  </Button>
                </View>
              </View>
            )}
          </Card>

          {/* Language Selection Card */}
          <Card style={styles.sectionCard}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.iconBadge}>
                <Globe size={18} color={COLORS.brand.yellow} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>{t.languageSettings}</Text>
                <Text style={styles.sectionSub}>{t.chooseLanguage}</Text>
              </View>
            </View>
            <View style={styles.languageWrap}>
              <LanguageSelector variant="light" />
            </View>
          </Card>

          {/* My Rides & Bookings */}
          <Card style={styles.sectionCard}>
            <View style={styles.rowBetween}>
              <View style={styles.rowLeft}>
                <View style={styles.iconBadge}>
                  <Clock size={18} color={COLORS.brand.yellow} />
                </View>
                <Text style={styles.sectionTitle}>{t.myRidesTitle}</Text>
              </View>
              <TouchableOpacity onPress={handleOpenMyRides} style={styles.linkBtn}>
                <Text style={styles.linkText}>{t.viewAllRides}</Text>
                <ChevronRight size={15} color={COLORS.brand.yellow} />
              </TouchableOpacity>
            </View>

            <View style={styles.ridesList}>
              {MOCK_RIDE_HISTORY.slice(0, 2).map((trip) => (
                <TouchableOpacity
                  key={trip.id}
                  onPress={handleOpenMyRides}
                  style={styles.rideItem}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rideRoute}>
                      {trip.origin} → {trip.destination}
                    </Text>
                    <Text style={styles.rideMeta}>
                      {trip.date} • {trip.type}
                    </Text>
                  </View>
                  <Text style={styles.rideFare}>{formatCurrency(trip.amount)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>

          {/* Saved Places */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{t.savedPlaces}</Text>
            <View style={styles.infoItem}>
              <Home size={16} color={COLORS.brand.yellow} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>{t.homeLabel}</Text>
                <Text style={styles.infoSub}>Indiranagar 100ft Rd, Bengaluru</Text>
              </View>
            </View>
            <View style={styles.infoItem}>
              <Briefcase size={16} color={COLORS.brand.greenDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>{t.workLabel}</Text>
                <Text style={styles.infoSub}>Whitefield ITPL Tech Park, Bengaluru</Text>
              </View>
            </View>
          </Card>

          {/* Payment Methods */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{t.paymentMethods}</Text>
            <View style={styles.infoItem}>
              <CreditCard size={16} color={COLORS.brand.yellow} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>{t.primaryPayment}</Text>
                <Text style={styles.infoSub}>aarav@okicici</Text>
              </View>
            </View>
            <View style={styles.infoItem}>
              <Wallet size={16} color={COLORS.brand.greenDark} />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoTitle}>{t.cashPayment}</Text>
                <Text style={styles.infoSub}>₹450</Text>
              </View>
            </View>
          </Card>

          {/* Ride Preferences */}
          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{t.ridePreferences}</Text>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t.helmetReminder}</Text>
              <Switch
                value={helmetCheck}
                onValueChange={setHelmetCheck}
                trackColor={{ false: COLORS.slate[300], true: COLORS.brand.yellowLight }}
                thumbColor={helmetCheck ? COLORS.brand.yellow : COLORS.slate[100]}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t.acPreference}</Text>
              <Switch
                value={preferAc}
                onValueChange={setPreferAc}
                trackColor={{ false: COLORS.slate[300], true: COLORS.brand.yellowLight }}
                thumbColor={preferAc ? COLORS.brand.yellow : COLORS.slate[100]}
              />
            </View>

            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t.liveTripSharing}</Text>
              <Switch
                value={autoShareSos}
                onValueChange={setAutoShareSos}
                trackColor={{ false: COLORS.slate[300], true: COLORS.brand.yellowLight }}
                thumbColor={autoShareSos ? COLORS.brand.yellow : COLORS.slate[100]}
              />
            </View>
          </Card>

          {/* Safety & Account Actions */}
          <View style={styles.actionStack}>
            <Button
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<ShieldCheck size={16} color={COLORS.brand.greenDark} />}
              onPress={() => navigation.navigate('Safety')}
            >
              {t.openSafetyCenter}
            </Button>

            {isAuthenticated ? (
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
            ) : (
              <Button
                variant="primary"
                size="md"
                fullWidth
                leftIcon={<LogIn size={16} color={COLORS.white} />}
                onPress={() => navigation.navigate('Login')}
              >
                {t.signInNow}
              </Button>
            )}
          </View>
        </View>
      </ScrollView>
      <BottomFooterBar activeTab="profile" />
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
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  profileCard: { gap: 14 },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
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
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.brand.yellowDark,
  },
  profileInfo: { flex: 1, gap: 2 },
  userName: { fontSize: 17, fontWeight: '800', color: COLORS.brand.navy },
  userMeta: { fontSize: 12, color: COLORS.slate[500] },
  badgeRow: { marginTop: 4 },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brand.yellowPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  statBox: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { width: 1, height: 28, backgroundColor: COLORS.slate[200] },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 16, fontWeight: '800', color: COLORS.brand.navy },
  statLabel: { fontSize: 11, color: COLORS.slate[500] },
  editForm: {
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  editActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  sectionCard: { gap: 12 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.brand.yellowPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.brand.navy },
  sectionSub: { fontSize: 12, color: COLORS.slate[500], marginTop: 2 },
  languageWrap: { alignItems: 'flex-start' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  linkText: { fontSize: 12, fontWeight: '700', color: COLORS.brand.yellow },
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
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  infoTitle: { fontSize: 13, fontWeight: '700', color: COLORS.brand.navy },
  infoSub: { fontSize: 12, color: COLORS.slate[500] },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: { fontSize: 13, fontWeight: '600', color: COLORS.slate[700], flex: 1, paddingRight: 10 },
  actionStack: { gap: 10, marginTop: 4 },
});
