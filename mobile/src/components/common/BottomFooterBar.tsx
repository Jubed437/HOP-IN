import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Car, Home, ShieldCheck, User } from 'lucide-react-native';
import { RootStackParamList } from '../../navigation/types';
import { useTranslation } from '../../i18n/translations';
import { COLORS } from '../../theme/tokens';

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export type FooterTabKey = 'city' | 'intercity' | 'safety' | 'profile';

interface BottomFooterBarProps {
  activeTab: FooterTabKey;
}

export const BottomFooterBar: React.FC<BottomFooterBarProps> = ({ activeTab }) => {
  const navigation = useNavigation<NavProp>();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const items: {
    key: FooterTabKey;
    label: string;
    Icon: React.ComponentType<{ size?: number; color?: string }>;
    onPress: () => void;
  }[] = [
    {
      key: 'city',
      label: t.footerCityRides,
      Icon: Home,
      onPress: () => navigation.navigate('Landing'),
    },
    {
      key: 'intercity',
      label: t.footerIntercityPool,
      Icon: Car,
      onPress: () => navigation.navigate('IntercityPool'),
    },
    {
      key: 'safety',
      label: t.footerSafety,
      Icon: ShieldCheck,
      onPress: () => navigation.navigate('Safety'),
    },
    {
      key: 'profile',
      label: t.footerProfile,
      Icon: User,
      onPress: () => navigation.navigate('Profile'),
    },
  ];

  const bottomPad = Math.max(insets.bottom, Platform.OS === 'web' ? 14 : 12);

  return (
    <View style={[styles.bar, { paddingBottom: bottomPad }]}>
      <View style={styles.inner}>
        {items.map(({ key, label, Icon, onPress }) => {
          const isActive = activeTab === key;
          const color = isActive ? '#38BDF8' : COLORS.slate[400];
          return (
            <TouchableOpacity
              key={key}
              onPress={onPress}
              activeOpacity={0.8}
              style={styles.tabBtn}
            >
              <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
                <Icon size={19} color={isActive ? '#FFFFFF' : color} />
              </View>
              <Text style={[styles.label, isActive && styles.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: '#111318',
    borderTopWidth: 1,
    borderTopColor: '#222631',
    paddingHorizontal: 8,
    paddingTop: 10,
    width: '100%',
  },
  inner: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  iconWrap: {
    width: 36,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: '#2563EB',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.slate[400],
    textAlign: 'center',
  },
  labelActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
