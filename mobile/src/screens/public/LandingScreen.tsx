import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { ArrowRight, ShieldCheck } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { BrandLogo } from '../../components/common/BrandLogo';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { useTranslation } from '../../i18n/translations';
import { useAuthStore } from '../../stores/useAuthStore';
import { useRideStore } from '../../stores/useRideStore';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const LandingScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { role, isAuthenticated, loginWithBackend } = useAuthStore();
  const { setPickup, setDropoff, setSelectedRideType } = useRideStore();
  const { t } = useTranslation();

  const [selectedQuickMode, setSelectedQuickMode] = React.useState<'bike' | 'auto' | 'cab_economy'>('bike');
  const [pickupInput, setPickupInput] = React.useState('');
  const [dropoffInput, setDropoffInput] = React.useState('');
  const [portalError, setPortalError] = React.useState<string | null>(null);
  const [portalLoading, setPortalLoading] = React.useState(false);

  const modes = [
    {
      id: 'bike' as const,
      emoji: '🏍️',
      label: t.modeBike,
      desc: t.rideOptions.bike.tag,
    },
    {
      id: 'auto' as const,
      emoji: '🛺',
      label: t.modeAuto,
      desc: t.rideOptions.auto.tag,
    },
    {
      id: 'cab_economy' as const,
      emoji: '🚗',
      label: t.modeCab,
      desc: t.rideOptions.cab_economy.tag || '',
    },
  ];

  const activeModeObj = modes.find((m) => m.id === selectedQuickMode) || modes[0];

  const handleBookCity = () => {
    if (!isAuthenticated) {
      navigation.navigate('Login');
      return;
    }
    setSelectedRideType(selectedQuickMode);
    setPickup(
      pickupInput.trim()
        ? { address: pickupInput.trim(), city: '', lat: undefined, lng: undefined }
        : null
    );
    setDropoff(
      dropoffInput.trim()
        ? { address: dropoffInput.trim(), city: '', lat: undefined, lng: undefined }
        : null
    );
    navigation.navigate('PassengerTabs', { screen: 'BookRide' });
  };

  const switchRole = async (targetRole: 'passenger' | 'driver' | 'admin') => {
    setPortalLoading(true);
    setPortalError(null);
    try {
      await loginWithBackend(targetRole);
      if (targetRole === 'passenger') {
        navigation.navigate('PassengerTabs', { screen: 'BookRide' });
      } else if (targetRole === 'driver') {
        navigation.navigate('DriverTabs', { screen: 'DriverDashboard' });
      } else {
        navigation.navigate('AdminDashboard');
      }
    } catch (error: unknown) {
      setPortalError(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setPortalLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Sleek Dark Header */}
      <View style={styles.topNav}>
        <View style={styles.topNavInner}>
          <BrandLogo variant="light" size="sm" accentColor="red" />
          <View style={styles.navActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate(isAuthenticated ? 'Profile' : 'Login')}
              style={styles.signInBtn}
            >
              <Text style={styles.signInText}>{isAuthenticated ? t.footerProfile : t.signIn}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.phoneFrame}>
          {/* Dark Map Hero Canvas */}
          <View style={styles.mapContainer}>
            <Svg
              style={StyleSheet.absoluteFill}
              viewBox="0 0 400 280"
              preserveAspectRatio="xMidYMid slice"
            >
              <Rect width="400" height="280" fill="#12141A" />
              {/* Subtle city street grid */}
              <Line x1="0" y1="60" x2="400" y2="95" stroke="#1E222D" strokeWidth="2" />
              <Line x1="0" y1="140" x2="400" y2="120" stroke="#1E222D" strokeWidth="2.5" />
              <Line x1="0" y1="210" x2="400" y2="235" stroke="#1E222D" strokeWidth="2" />
              <Line x1="75" y1="0" x2="95" y2="280" stroke="#1E222D" strokeWidth="2" />
              <Line x1="185" y1="0" x2="165" y2="280" stroke="#1E222D" strokeWidth="2.5" />
              <Line x1="310" y1="0" x2="290" y2="280" stroke="#1E222D" strokeWidth="2" />
              <Path
                d="M 40 30 Q 190 90 360 40"
                fill="none"
                stroke="#1B1F29"
                strokeWidth="3"
              />
              {/* Glowing Route Line */}
              <Path
                d="M 135 168 L 195 152 L 245 162 L 295 142"
                fill="none"
                stroke="#EF4444"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Circle cx="135" cy="168" r="6" fill="#22C55E" />
              <Circle cx="295" cy="142" r="6" fill="#EF4444" />
            </Svg>

            {/* Centered Emblem at Top */}
            <View style={styles.emblemCenter}>
              <View style={styles.emblemShield}>
                <Text style={styles.emblemLetter}>G</Text>
              </View>
            </View>

            {/* Pickup & Dropoff Pin Badges */}
            <View style={[styles.mapPinTag, { left: '24%', top: 112 }]}>
              <View style={[styles.pinDot, { backgroundColor: '#22C55E' }]} />
              <Text style={styles.mapPinText}>{pickupInput || t.pickupPlaceholder}</Text>
            </View>

            <View style={[styles.mapPinTag, { right: '14%', top: 90 }]}>
              <View style={[styles.pinDot, { backgroundColor: '#EF4444' }]} />
              <Text style={styles.mapPinText}>{dropoffInput || t.destinationPlaceholder}</Text>
            </View>

          </View>

          {/* Overlapping Dark Sheet Card */}
          <View style={styles.bottomSheet}>
            {/* White Rounded Input Pills */}
            <View style={styles.inputsWrap}>
              <View style={styles.inputPill}>
                <View style={[styles.pillDot, { backgroundColor: '#64748B' }]} />
                <TextInput
                  value={pickupInput}
                  onChangeText={setPickupInput}
                  placeholder={t.pickupPlaceholder}
                  placeholderTextColor={COLORS.slate[400]}
                  cursorColor={COLORS.brand.navy}
                  selectionColor={COLORS.brand.yellow}
                  style={styles.pillInput}
                />
              </View>

              <View style={styles.inputPill}>
                <View style={[styles.pillDot, { backgroundColor: '#D97706' }]} />
                <TextInput
                  value={dropoffInput}
                  onChangeText={setDropoffInput}
                  placeholder={t.destinationPlaceholder}
                  placeholderTextColor={COLORS.slate[400]}
                  cursorColor={COLORS.brand.navy}
                  selectionColor={COLORS.brand.yellow}
                  style={styles.pillInput}
                />
              </View>
            </View>

            {/* 3-Column Vehicle Cards */}
            <View style={styles.vehicleGrid}>
              {modes.map((m) => {
                const isActive = selectedQuickMode === m.id;
                return (
                  <TouchableOpacity
                    key={m.id}
                    onPress={() => {
                      setSelectedQuickMode(m.id);
                      setSelectedRideType(m.id);
                    }}
                    activeOpacity={0.85}
                    style={[styles.vehicleCard, isActive && styles.vehicleCardActive]}
                  >
                    <Text style={styles.vehicleEmoji}>{m.emoji}</Text>
                    <Text style={styles.vehicleTitle}>{m.label}</Text>
                    <Text style={styles.vehicleSub} numberOfLines={2}>
                      {m.desc}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Primary Pill CTA Button */}
            <TouchableOpacity
              onPress={handleBookCity}
              activeOpacity={0.9}
              style={styles.bookCtaBtn}
            >
              <Text style={styles.bookCtaText}>
                {t.book} {activeModeObj.label}
              </Text>
              <ArrowRight size={18} color="#FFFFFF" />
            </TouchableOpacity>

            {/* Quick Portal Switcher & Intercity Shortcut */}
            <View style={styles.portalStrip}>
              <Text style={styles.portalLabel}>{t.quickPortalPreview}</Text>
              <View style={styles.portalRow}>
                {(['passenger', 'driver', 'admin'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => switchRole(r)}
                    disabled={portalLoading}
                    style={[
                      styles.portalChip,
                      isAuthenticated && role === r && styles.portalChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.portalChipText,
                        isAuthenticated && role === r && styles.portalChipTextActive,
                      ]}
                    >
                      {r === 'passenger'
                        ? t.rolePassenger
                        : r === 'driver'
                        ? t.roleDriver
                        : t.roleAdmin}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {portalLoading ? <Text style={styles.portalError}>Signing in…</Text> : null}
              {portalError ? <Text style={styles.portalError}>{portalError}</Text> : null}
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('IntercityPool')}
              style={styles.intercityHint}
              activeOpacity={0.85}
            >
              <ShieldCheck size={16} color="#FCA5A5" />
              <Text style={styles.intercityHintText}>{t.exploreIntercityPool}</Text>
              <ArrowRight size={14} color="#FCA5A5" />
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom App Footer */}
      <BottomFooterBar activeTab="city" />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0D12',
  },
  topNav: {
    backgroundColor: '#0B0D12',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E222D',
  },
  topNavInner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  signInBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
  },
  signInText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: '#0F1117',
    paddingBottom: 20,
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flex: 1,
  },
  mapContainer: {
    height: 250,
    backgroundColor: '#12141A',
    position: 'relative',
    overflow: 'hidden',
  },
  emblemCenter: {
    alignItems: 'center',
    marginTop: 18,
  },
  emblemShield: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.premium,
  },
  emblemLetter: {
    fontSize: 22,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  mapPinTag: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(17, 19, 24, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: '#2D3342',
  },
  pinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  mapPinText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  bottomSheet: {
    marginTop: -14,
    backgroundColor: '#181B22',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: '#262B38',
  },
  inputsWrap: {
    gap: 10,
  },
  inputPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 8,
  },
  pillDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pillInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.brand.navy,
    padding: 0,
    ...(Platform.OS === 'web'
      ? ({
          outlineStyle: 'none',
          outlineWidth: 0,
          caretColor: COLORS.brand.navy,
        } as unknown as TextStyle)
      : {}),
  },
  vehicleGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  vehicleCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  vehicleCardActive: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  vehicleEmoji: {
    fontSize: 28,
    marginBottom: 2,
  },
  vehicleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.brand.navy,
  },
  vehicleSub: {
    fontSize: 10,
    color: COLORS.slate[500],
    textAlign: 'center',
    minHeight: 26,
  },
  bookCtaBtn: {
    backgroundColor: '#B91C1C',
    borderRadius: RADIUS.full,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...SHADOWS.premium,
  },
  bookCtaText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  portalStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#262B38',
    flexWrap: 'wrap',
    gap: 8,
  },
  portalLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.slate[400],
    letterSpacing: 0.5,
  },
  portalRow: {
    flexDirection: 'row',
    gap: 6,
  },
  portalChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    backgroundColor: '#232836',
  },
  portalChipActive: {
    backgroundColor: '#DC2626',
  },
  portalChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.slate[300],
  },
  portalChipTextActive: {
    color: '#FFFFFF',
  },
  portalError: { color: '#FCA5A5', fontSize: 12, textAlign: 'center' },
  intercityHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(185,28,28,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.28)',
  },
  intercityHintText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '700',
  },
});
