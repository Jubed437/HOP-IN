import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ArrowLeft, HeartHandshake, PhoneCall, ShieldCheck, UserCheck } from 'lucide-react-native';
import { BottomFooterBar } from '../../components/common/BottomFooterBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { COLORS, RADIUS } from '../../theme/tokens';

export const SafetyScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const isStandalone = route.name === 'Safety';

  const triggerSOS = () => {
    Alert.alert(
      '24x7 Emergency SOS',
      'Contacting GOHOP Rapid Safety Response and sharing live GPS telemetry. Call emergency helpline 112?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Call 112',
          style: 'destructive',
          onPress: () => Linking.openURL('tel:112').catch(() => null),
        },
      ]
    );
  };

  const pillars = [
    {
      icon: <UserCheck size={24} color={COLORS.brand.greenDark} />,
      iconBg: COLORS.semantic.emerald50,
      title: '100% Verified Co-passengers',
      body: 'Every driver and carpool traveler must complete strict government identity and mobile authentication before booking.',
    },
    {
      icon: <PhoneCall size={24} color={COLORS.semantic.amber600} />,
      iconBg: COLORS.semantic.amber50,
      title: '24x7 Emergency SOS',
      body: 'One-touch emergency button connects immediately to local law enforcement and our dedicated safety rapid response team.',
    },
    {
      icon: <HeartHandshake size={24} color={COLORS.semantic.blue600} />,
      iconBg: COLORS.semantic.blue50,
      title: 'Women-Only Carpool Option',
      body: 'Female passengers can choose rides offered exclusively by verified female drivers and travel with complete peace of mind.',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {navigation.canGoBack() && (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => navigation.goBack()}
            leftIcon={<ArrowLeft size={16} color={COLORS.brand.navy} />}
            style={styles.backBtn}
          >
            Back
          </Button>
        )}

        <View style={styles.header}>
          <Badge variant="success">Safety First</Badge>
          <Text style={styles.title}>Your Safety is Our Highest Priority</Text>
          <Text style={styles.subtitle}>
            From verified driver partners to 24x7 emergency response and live trip tracking with
            family.
          </Text>
        </View>

        <Card style={styles.sosCard}>
          <View style={styles.sosRow}>
            <View style={styles.sosIcon}>
              <ShieldCheck size={24} color={COLORS.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sosTitle}>In an active ride emergency?</Text>
              <Text style={styles.sosSub}>Instant alert to local police & GOHOP Safety Desk</Text>
            </View>
          </View>
          <Button
            variant="destructive"
            size="lg"
            fullWidth
            onPress={triggerSOS}
            leftIcon={<PhoneCall size={18} color={COLORS.white} />}
          >
            Trigger 24x7 SOS Assist
          </Button>
        </Card>

        <View style={styles.cards}>
          {pillars.map((p) => (
            <Card key={p.title} style={styles.pillarCard}>
              <View style={[styles.iconBox, { backgroundColor: p.iconBg }]}>{p.icon}</View>
              <Text style={styles.pillarTitle}>{p.title}</Text>
              <Text style={styles.pillarBody}>{p.body}</Text>
            </Card>
          ))}
        </View>
      </ScrollView>
      {isStandalone && <BottomFooterBar activeTab="safety" />}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface.background },
  container: { padding: 16, gap: 16, paddingBottom: 32 },
  backBtn: { alignSelf: 'flex-start', paddingHorizontal: 4 },
  header: { alignItems: 'center', gap: 8, paddingVertical: 8 },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.brand.navy,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.slate[600],
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  sosCard: {
    backgroundColor: COLORS.brand.navy,
    borderColor: COLORS.slate[800],
    gap: 14,
  },
  sosRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sosIcon: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.semantic.destructive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sosTitle: { fontSize: 15, fontWeight: '800', color: COLORS.white },
  sosSub: { fontSize: 12, color: COLORS.slate[300], marginTop: 2 },
  cards: { gap: 12 },
  pillarCard: { gap: 10 },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillarTitle: { fontSize: 16, fontWeight: '800', color: COLORS.brand.navy },
  pillarBody: { fontSize: 13, color: COLORS.slate[500], lineHeight: 19 },
});
