import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Globe } from 'lucide-react-native';
import { LANGUAGE_OPTIONS, useTranslation } from '../../i18n/translations';
import { COLORS, RADIUS } from '../../theme/tokens';

interface LanguageSelectorProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'light',
  compact = false,
}) => {
  const { language, setLanguage } = useTranslation();
  const isDark = variant === 'dark';

  return (
    <View
      style={[
        styles.container,
        isDark ? styles.containerDark : styles.containerLight,
      ]}
    >
      <Globe
        size={13}
        color={isDark ? COLORS.brand.yellow : COLORS.brand.navyAccent}
        style={styles.icon}
      />
      {LANGUAGE_OPTIONS.map((opt) => {
        const isActive = language === opt.code;
        return (
          <TouchableOpacity
            key={opt.code}
            onPress={() => setLanguage(opt.code)}
            activeOpacity={0.8}
            style={[
              styles.chip,
              compact && styles.chipCompact,
              isActive && (isDark ? styles.chipActiveDark : styles.chipActiveLight),
            ]}
          >
            <Text
              style={[
                styles.chipText,
                isDark ? styles.chipTextDark : styles.chipTextLight,
                isActive && (isDark ? styles.chipTextActiveDark : styles.chipTextActiveLight),
              ]}
            >
              {compact ? opt.shortLabel : opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.full,
    padding: 3,
    borderWidth: 1,
    gap: 2,
  },
  containerLight: {
    backgroundColor: COLORS.slate[100],
    borderColor: COLORS.slate[200],
  },
  containerDark: {
    backgroundColor: COLORS.slate[900],
    borderColor: COLORS.slate[700],
  },
  icon: {
    marginHorizontal: 5,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  chipCompact: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipActiveLight: {
    backgroundColor: COLORS.brand.navy,
  },
  chipActiveDark: {
    backgroundColor: COLORS.brand.yellow,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipTextLight: {
    color: COLORS.slate[600],
  },
  chipTextDark: {
    color: COLORS.slate[300],
  },
  chipTextActiveLight: {
    color: COLORS.white,
  },
  chipTextActiveDark: {
    color: COLORS.brand.navy,
  },
});
