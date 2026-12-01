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
import { RootStackParamList } from '../../navigation/types';
import { BrandLogo } from '../../components/common/BrandLogo';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { registerUser } from '../../services/api';
import { useAuthStore } from '../../stores/useAuthStore';
import { AccountRole } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export const RegisterScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { setSession } = useAuthStore();

  const [role, setRole] = React.useState<AccountRole>('passenger');
  const [name, setName] = React.useState('');
  const [phone, setPhone] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleCreate = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const phoneDigits = phone.replace(/\D/g, '');
    if (!name.trim()) {
      setError('Enter your full name.');
      return;
    }
    if (phoneDigits.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter a password.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const session = await registerUser({
        phone: `+91${phoneDigits}`,
        email: normalizedEmail,
        role,
        full_name: name.trim(),
        password,
      });
      setSession(session);
      navigation.reset({
        index: 0,
        routes: [{ name: role === 'passenger' ? 'Landing' : 'DriverTabs' }],
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create your account.');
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
          <View style={styles.brandWrap}>
            <BrandLogo variant="light" size="md" />
          </View>

          <Card style={styles.card}>
            <Badge variant="yellow">New Account</Badge>
            <Text style={styles.title}>Join GOHOP Mobility</Text>
            <Text style={styles.subtitle}>
              Instant sign-up with verified identity for safe commutes.
            </Text>

            <View style={styles.roleToggle}>
              <TouchableOpacity
                disabled={loading}
                onPress={() => setRole('passenger')}
                style={[styles.toggleBtn, role === 'passenger' && styles.toggleBtnActive]}
              >
                <Text style={[styles.toggleText, role === 'passenger' && styles.toggleTextActive]}>
                  I am a Passenger
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={loading}
                onPress={() => setRole('driver')}
                style={[styles.toggleBtn, role === 'driver' && styles.toggleBtnActive]}
              >
                <Text style={[styles.toggleText, role === 'driver' && styles.toggleTextActive]}>
                  I want to Drive / Share
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.form}>
              <Input
                label="Full Legal Name"
                value={name}
                onChangeText={setName}
                placeholder="As on Govt ID"
                editable={!loading}
              />
              <Input
                label="Mobile Number"
                keyboardType="phone-pad"
                maxLength={10}
                value={phone}
                onChangeText={(value) => setPhone(value.replace(/\D/g, ''))}
                placeholder="10-digit mobile"
                editable={!loading}
              />
              <Input
                label="Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                placeholder="Email"
                editable={!loading}
              />
              <Input
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Create a password"
                secureTextEntry
                editable={!loading}
              />
              {error && <Text style={styles.errorText}>{error}</Text>}
              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                onPress={handleCreate}
              >
                Create Account & Continue
              </Button>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>Already registered? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                <Text style={styles.footerLink}>Sign in</Text>
              </TouchableOpacity>
            </View>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.brand.navy },
  scroll: { flexGrow: 1, padding: 16, gap: 20, justifyContent: 'center' },
  brandWrap: { alignItems: 'center' },
  card: { borderRadius: RADIUS.xxl, padding: 20, gap: 12 },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.brand.navy },
  subtitle: { fontSize: 12, color: COLORS.slate[500] },
  roleToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.slate[100],
    padding: 4,
    borderRadius: RADIUS.md,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
  },
  toggleBtnActive: { backgroundColor: COLORS.white },
  toggleText: { fontSize: 12, fontWeight: '700', color: COLORS.slate[600] },
  toggleTextActive: { color: COLORS.brand.navy },
  form: { gap: 12, marginTop: 4 },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate[100],
  },
  footerText: { fontSize: 12, color: COLORS.slate[500] },
  footerLink: { fontSize: 12, fontWeight: '800', color: COLORS.brand.navy },
  errorText: { color: COLORS.semantic.destructiveDark, fontSize: 12, fontWeight: '600' },
});
