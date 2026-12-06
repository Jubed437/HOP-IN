import React from 'react';
import {
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { COLORS, RADIUS } from '../../theme/tokens';

interface InputProps extends TextInputProps {
  label?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
  theme?: 'light' | 'dark';
  containerStyle?: StyleProp<ViewStyle>;
}

export const Input: React.FC<InputProps> = ({
  label,
  icon,
  rightElement,
  theme = 'light',
  containerStyle,
  style,
  editable = true,
  ...props
}) => {
  const isDark = theme === 'dark';

  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label && (
        <Text
          style={[
            styles.label,
            { color: isDark ? COLORS.slate[400] : COLORS.slate[500] },
          ]}
        >
          {label}
        </Text>
      )}
      <View
        style={[
          styles.inputBox,
          isDark ? styles.darkBox : styles.lightBox,
          !editable && styles.disabled,
        ]}
      >
        {icon && <View style={styles.iconLeft}>{icon}</View>}
        <TextInput
          placeholderTextColor={isDark ? COLORS.slate[500] : COLORS.slate[400]}
          cursorColor={isDark ? COLORS.white : COLORS.slate[900]}
          selectionColor={COLORS.brand.yellow}
          editable={editable}
          style={[
            styles.input,
            {
              color: isDark ? COLORS.white : COLORS.slate[900],
              ...(Platform.OS === 'web'
                ? ({
                    outlineStyle: 'none',
                    outlineWidth: 0,
                    caretColor: isDark ? COLORS.white : COLORS.slate[900],
                  } as unknown as TextStyle)
                : {}),
            },
            style,
          ]}
          {...props}
        />
        {rightElement && <View style={styles.right}>{rightElement}</View>}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  lightBox: {
    backgroundColor: COLORS.white,
    borderColor: COLORS.slate[200],
  },
  darkBox: {
    backgroundColor: COLORS.slate[900],
    borderColor: COLORS.slate[700],
  },
  disabled: {
    opacity: 0.6,
  },
  iconLeft: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    paddingVertical: 10,
  },
  right: {
    marginLeft: 8,
  },
});
