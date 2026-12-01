import { Platform, ViewStyle } from 'react-native';

export const COLORS = {
  brand: {
    yellow: '#B91C1C',
    yellowHover: '#991B1B',
    yellowLight: '#FECACA',
    yellowPale: '#FEF2F2',
    yellowDark: '#7F1D1D',

    navy: '#0F172A',
    navyDark: '#080D1A',
    navyLight: '#1E293B',
    navyMuted: '#334155',
    navyAccent: '#D6B56D',

    green: '#10B981',
    greenHover: '#059669',
    greenLight: '#D1FAE5',
    greenDark: '#047857',
  },
  surface: {
    background: '#F8FAFC',
    card: '#FFFFFF',
    subtle: '#F1F5F9',
    border: '#E2E8F0',
  },
  slate: {
    50: '#F8FAFC',
    100: '#F1F5F9',
    200: '#E2E8F0',
    300: '#CBD5E1',
    400: '#94A3B8',
    500: '#64748B',
    600: '#475569',
    700: '#334155',
    800: '#1E293B',
    900: '#0F172A',
    950: '#020617',
  },
  semantic: {
    destructive: '#EF4444',
    destructiveLight: '#FEE2E2',
    destructiveDark: '#B91C1C',
    amber50: '#FFFBEB',
    amber200: '#FDE68A',
    amber500: '#F59E0B',
    amber600: '#D97706',
    amber900: '#78350F',
    blue50: '#FEF2F2',
    blue600: '#B91C1C',
    emerald50: '#ECFDF5',
    emerald400: '#34D399',
    emerald600: '#059669',
    rose400: '#FB7185',
  },
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const SHADOWS: Record<'card' | 'premium' | 'glow', ViewStyle> = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 6,
    },
    android: {
      elevation: 2,
    },
    default: {},
  }) ?? {},
  premium: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
    },
    android: {
      elevation: 6,
    },
    default: {},
  }) ?? {},
  glow: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#B91C1C',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
    },
    android: {
      elevation: 5,
    },
    default: {},
  }) ?? {},
};
