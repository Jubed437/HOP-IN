import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

type BadgeVariant = 'yellow' | 'success' | 'navy' | 'outline' | 'destructive' | 'muted';

interface BadgeProps {
  children: React.ReactNode;
  
  variant?: BadgeVariant;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'yellow',
  style,
  textStyle,
}) => {
  const palette: Record<BadgeVariant, { bg: string; border: string; text: string }> = {
    yellow: {
      bg: COLORS.brand.yellowPale,
      border: '#FECACA',
      text: COLORS.brand.yellowDark,
    },
    success: {
      bg: COLORS.brand.greenLight,
      border: '#A7F3D0',
      text: COLORS.brand.greenDark,
    },
    navy: {
      bg: COLORS.brand.navy,
      border: COLORS.brand.navy,
      text: COLORS.white,
    },
    outline: {
      bg: 'transparent',
      border: COLORS.slate[300],
      text: COLORS.slate[700],
    },
    destructive: {
      bg: COLORS.semantic.destructiveLight,
      border: '#FECACA',
      text: COLORS.semantic.destructiveDark,
    },
    muted: {
      bg: COLORS.slate[100],
      border: COLORS.slate[200],
      text: COLORS.slate[700],
    },
  };

  const p = palette[variant];

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: p.bg, borderColor: p.border },
        style,
      ]}
    >
      <Text style={[styles.text, { color: p.text }, textStyle]}>{children}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
