import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowRight, ShieldCheck, Sparkles } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { sendOtp, verifyOtp } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { UserRole } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

const ROLE_DEMO_ACCOUNTS: Record<
  UserRole,
  { label: string; name: string; phone: string; portalLabel: string }
> = {
  passenger: {
    label: 'Passenger',
    name: 'Aarav Sharma',
    phone: '9876543210',
    portalLabel: 'City Rides & Carpool',
  },
  driver: {
    label: 'Driver',
    name: 'Afrid',
    phone: '8688501270',
    portalLabel: 'Driver Cockpit & Radar',
  },
  admin: {
    label: 'Admin',
    name: 'GOHOP Operations Admin',
    phone: '9000000001',
    portalLabel: 'Admin Operations',
  },
};

export const LoginScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { loginWithBackend, setSession } = useAuthStore();

  const [selectedRole, setSelectedRole] = React.useState<UserRole>('passenger');
  const [phoneNumber, setPhoneNumber] = React.useState(ROLE_DEMO_ACCOUNTS.passenger.phone);
  const [step, setStep] = React.useState<'phone' | 'otp'>('phone');
  const [otp, setOtp] = React.useState('');
  const [otpHint, setOtpHint] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const navigateByRole = (role: UserRole) => {
    if (role === 'passenger') {
      navigation.reset({ index: 0, routes: [{ name: 'Landing' }] });
    } else if (role === 'driver') {
      navigation.reset({ index: 0, routes: [{ name: 'DriverTabs' }] });
    } else {
      navigation.reset({ index: 0, routes: [{ name: 'AdminDashboard' }] });
    }
  };

  const handleSelectCategory = (role: UserRole) => {
    setSelectedRole(role);
    setPhoneNumber(ROLE_DEMO_ACCOUNTS[role].phone);
    setStep('phone');
    setOtp('');
    setError(null);
  };

  const handleRoleSelect = async (role: UserRole) => {
    setSelectedRole(role);
    setLoading(true);
    setError(null);
    try {
      await loginWithBackend(role);
      navigateByRole(role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (phoneNumber.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await sendOtp(`+91${phoneNumber}`);
      if (response.otp) {
        setOtp(response.otp);
        setOtpHint(`TEST OTP: ${response.otp} (development only; SMS is not configured)`);
      } else {
        setOtp('');
        setOtpHint(`OTP sent to +91 ${phoneNumber}`);
      }
      setStep('otp');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send the OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length !== 4) {
      setError('Enter the 4-digit OTP.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await verifyOtp(`+91${phoneNumber}`, otp.trim());
      setSession(session);
      navigateByRole(session.user.role);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Please check the OTP and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Brand Header */}
          <View style={styles.heroHeader}>
            <BrandLogo variant="light" size="md" showTagline />
            <Text style={styles.heroTitle}>
              Hop into city bikes, autos or shared highway rides in seconds.
            </Text>
            <View style={styles.securityRow}>
              <ShieldCheck size={14} color={COLORS.brand.green} />
              <Text style={styles.securityText}>100% Govt ID & Aadhaar verified mobility</Text>
            </View>
          </View>

          <Card style={styles.formCard}>
            <Badge variant="yellow">Unified Mobility Access</Badge>
            <Text style={styles.cardTitle}>Welcome to GOHOP</Text>
            <Text style={styles.cardSub}>
              Sign in to access your city rides, carpools, or driver portal.
            </Text>

            {/* Role Category & Demo Logins */}
            <View style={styles.demoBox}>
              <View style={styles.demoTitleRow}>
                <Sparkles size={14} color={COLORS.semantic.amber600} />
                <Text style={styles.demoTitle}>Select Login Category:</Text>
              </View>
              <View style={styles.demoBtnRow}>
                {(['passenger', 'driver', 'admin'] as const).map((r) => {
                  const isActive = selectedRole === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      disabled={loading}
                      onPress={() => handleSelectCategory(r)}
                      style={[styles.demoBtn, isActive && styles.demoBtnActive]}
                    >
                      <Text style={[styles.demoBtnText, isActive && styles.demoBtnTextActive]}>
                        {ROLE_DEMO_ACCOUNTS[r].label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={styles.roleCredBox}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.roleCredName}>
                    {ROLE_DEMO_ACCOUNTS[selectedRole].name}
                  </Text>
                  <Text style={styles.roleCredMeta}>
                    +91 {ROLE_DEMO_ACCOUNTS[selectedRole].phone} ·{' '}
                    {ROLE_DEMO_ACCOUNTS[selectedRole].portalLabel}
                  </Text>
                </View>
                <Button
                  variant="primary"
                  size="sm"
                  loading={loading}
                  onPress={() => handleRoleSelect(selectedRole)}
                >
                  Login as {ROLE_DEMO_ACCOUNTS[selectedRole].label}
                </Button>
              </View>
            </View>

            {step === 'phone' ? (
              <View style={styles.form}>
                <View style={styles.phoneRow}>
                  <View style={styles.countryCode}>
                    <Text style={styles.countryText}>+91</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Input
                      label="Mobile Number"
                      keyboardType="phone-pad"
                      maxLength={10}
                      value={phoneNumber}
                      onChangeText={(value) =>
                        setPhoneNumber(value.replace(/\D/g, '').slice(0, 10))
                      }
                      placeholder="10-digit mobile"
                      editable={!loading}
                    />
                  </View>
                </View>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={loading}
                  onPress={handleSendOtp}
                  rightIcon={<ArrowRight size={16} color={COLORS.brand.navy} />}
                >
                  Send OTP Verification Code
                </Button>
              </View>
            ) : (
              <View style={styles.form}>
                <View style={styles.otpHeader}>
                  <Text style={styles.otpLabel}>Enter 4-Digit OTP</Text>
                  <TouchableOpacity
                    disabled={loading}
                    onPress={() => {
                      setError(null);
                      setStep('phone');
                    }}
                  >
                    <Text style={styles.changeNum}>Change Number</Text>
                  </TouchableOpacity>
                </View>
                <Input
                  keyboardType="number-pad"
                  maxLength={4}
                  value={otp}
                  onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 4))}
                  style={styles.otpInput}
                  editable={!loading}
                />
                <Text style={styles.otpHint}>{otpHint || 'Check your phone for the OTP'}</Text>
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  loading={loading}
                  onPress={handleVerifyOtp}
                >
                  Verify & Enter GOHOP
                </Button>
              </View>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <View style={styles.footer}>
              <Text style={styles.footerText}>Don't have an account yet? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.footerLink}>Register here</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('Landing')}
              style={styles.backHome}
            >
              <Text style={styles.backHomeText}>← Explore Public Home</Text>
            </TouchableOpacity>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.brand.navy },
  scroll: { flexGrow: 1, padding: 16, gap: 20, justifyContent: 'center' },
  heroHeader: { gap: 10, paddingHorizontal: 4 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: COLORS.white, lineHeight: 28 },
  securityRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  securityText: { fontSize: 12, color: COLORS.slate[300], fontWeight: '600' },
  formCard: { borderRadius: RADIUS.xxl, padding: 20, gap: 12 },
  cardTitle: { fontSize: 22, fontWeight: '800', color: COLORS.brand.navy },
  cardSub: { fontSize: 12, color: COLORS.slate[500] },
  demoBox: {
    backgroundColor: COLORS.semantic.amber50,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    borderRadius: RADIUS.lg,
    padding: 12,
    gap: 8,
  },
  demoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  demoTitle: { fontSize: 12, fontWeight: '700', color: COLORS.semantic.amber900 },
  demoBtnRow: { flexDirection: 'row', gap: 8 },
  demoBtn: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    borderRadius: RADIUS.md,
    paddingVertical: 8,
    alignItems: 'center',
  },
  demoBtnActive: {
    backgroundColor: COLORS.brand.yellow,
    borderColor: COLORS.brand.yellow,
  },
  demoBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.brand.navy },
  demoBtnTextActive: { color: COLORS.white },
  roleCredBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.semantic.amber200,
    borderRadius: RADIUS.md,
    padding: 10,
  },
  roleCredName: { fontSize: 13, fontWeight: '800', color: COLORS.brand.navy },
  roleCredMeta: { fontSize: 11, fontWeight: '600', color: COLORS.slate[500], marginTop: 2 },
  form: { gap: 12, marginTop: 4 },
  phoneRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  countryCode: {
    height: 46,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.slate[200],
    backgroundColor: COLORS.slate[50],
    justifyContent: 'center',
  },
  countryText: { fontSize: 13, fontWeight: '700', color: COLORS.slate[700] },
  otpHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  otpLabel: { fontSize: 11, fontWeight: '700', color: COLORS.slate[600], textTransform: 'uppercase' },
  changeNum: { fontSize: 12, fontWeight: '700', color: COLORS.brand.navy },
  otpInput: { textAlign: 'center', fontSize: 20, fontWeight: '800', letterSpacing: 8 },
  otpHint: {
    backgroundColor: COLORS.semantic.amber50,
    borderColor: COLORS.semantic.amber200,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    color: COLORS.semantic.amber900,
    fontSize: 12,
    fontWeight: '800',
    padding: 10,
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  footerText: { fontSize: 12, color: COLORS.slate[500] },
  footerLink: { fontSize: 12, fontWeight: '800', color: COLORS.brand.navy },
  backHome: { alignItems: 'center', paddingTop: 4 },
  backHomeText: { fontSize: 12, fontWeight: '700', color: COLORS.slate[500] },
  errorText: { color: COLORS.semantic.destructiveDark, fontSize: 12, fontWeight: '600' },
});
