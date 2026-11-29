import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

type ButtonVariant = 'primary' | 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'success';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps {
  children: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'default',
  size = 'md',
  onPress,
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  style,
  textStyle,
  fullWidth = false,
}) => {
  const variantStyles: Record<ButtonVariant, { container: ViewStyle; text: TextStyle }> = {
    primary: {
      container: { backgroundColor: COLORS.brand.yellow, ...SHADOWS.glow },
      text: { color: COLORS.white },
    },
    default: {
      container: { backgroundColor: COLORS.brand.navy },
      text: { color: COLORS.white },
    },
    secondary: {
      container: { backgroundColor: COLORS.slate[100] },
      text: { color: COLORS.brand.navy },
    },
    outline: {
      container: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
        borderColor: COLORS.slate[200],
      },
      text: { color: COLORS.brand.navy },
    },
    ghost: {
      container: { backgroundColor: 'transparent' },
      text: { color: COLORS.slate[600] },
    },
    destructive: {
      container: { backgroundColor: COLORS.semantic.destructive },
      text: { color: COLORS.white },
    },
    success: {
      container: { backgroundColor: COLORS.brand.green },
      text: { color: COLORS.white },
    },
  };

  const sizeStyles: Record<ButtonSize, { container: ViewStyle; text: TextStyle }> = {
    sm: {
      container: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.md },
      text: { fontSize: 12 },
    },
    md: {
      container: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: RADIUS.md },
      text: { fontSize: 14 },
    },
    lg: {
      container: { paddingHorizontal: 20, paddingVertical: 15, borderRadius: RADIUS.lg },
      text: { fontSize: 16 },
    },
  };

  const v = variantStyles[variant];
  const s = sizeStyles[size];

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[
        styles.base,
        s.container,
        v.container,
        fullWidth && styles.fullWidth,
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={v.text.color as string}
        />
      ) : (
        <View style={styles.inner}>
          {leftIcon}
          <Text style={[styles.textBase, s.text, v.text, textStyle]}>{children}</Text>
          {rightIcon}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    width: '100%',
  },
  disabled: {
    opacity: 0.55,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  textBase: {
    fontWeight: '700',
  },
});
