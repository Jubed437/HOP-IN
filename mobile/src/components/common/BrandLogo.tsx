import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS, RADIUS, SHADOWS } from '../../theme/tokens';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  hideBadge?: boolean;
  accentColor?: 'red' | 'blue';
  onPress?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  size = 'md',
  showTagline = false,
  hideBadge = false,
  accentColor = 'blue',
  onPress,
}) => {
  const isLight = variant === 'light';
  const accentHex = accentColor === 'red' ? '#DC2626' : COLORS.brand.yellow;
  const accentBadgeText = accentColor === 'red' ? '#FCA5A5' : COLORS.brand.navyAccent;

  const sizeConfig = {
    sm: { box: 32, svg: 18, font: 18, badgeFont: 9 },
    md: { box: 38, svg: 22, font: 22, badgeFont: 10 },
    lg: { box: 44, svg: 26, font: 26, badgeFont: 11 },
  }[size];

  const content = (
    <View style={styles.row}>
      <View style={styles.emblemWrap}>
        <View
          style={[
            styles.emblemBox,
            {
              width: sizeConfig.box,
              height: sizeConfig.box,
              borderRadius: RADIUS.md,
              backgroundColor: accentHex,
            },
          ]}
        >
          <Svg width={sizeConfig.svg} height={sizeConfig.svg} viewBox="0 0 24 24" fill="none">
            <Path
              d="M13 3L4 14H12L11 21L20 10H12L13 3Z"
              fill={COLORS.white}
              stroke={COLORS.white}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>
        <View style={styles.liveDot} />
      </View>

      <View>
        <View style={styles.titleRow}>
          <Text style={[styles.wordmark, { fontSize: sizeConfig.font }]}>
            <Text style={{ color: isLight ? COLORS.white : COLORS.brand.navy }}>GO</Text>
            <Text style={{ color: accentHex }}>HOP</Text>
          </Text>
          {!hideBadge && (
            <View
              style={[
                styles.badge,
                isLight ? styles.badgeLight : styles.badgeDark,
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    fontSize: sizeConfig.badgeFont,
                    color: isLight ? accentBadgeText : COLORS.brand.yellowDark,
                  },
                ]}
              >
                MOBILITY
              </Text>
            </View>
          )}
        </View>
        {showTagline && (
          <Text
            style={[
              styles.tagline,
              { color: isLight ? COLORS.slate[300] : COLORS.slate[500] },
            ]}
          >
            City Rides & Intercity Carpooling
          </Text>
        )}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emblemWrap: {
    position: 'relative',
  },
  emblemBox: {
    backgroundColor: COLORS.brand.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glow,
  },
  liveDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.brand.green,
    borderWidth: 1.5,
    borderColor: COLORS.white,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wordmark: {
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  badgeLight: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderColor: 'rgba(255,255,255,0.2)',
  },
  badgeDark: {
    backgroundColor: 'rgba(214,181,109,0.2)',
    borderColor: 'rgba(214,181,109,0.4)',
  },
  badgeText: {
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  tagline: {
    fontSize: 10,
    fontWeight: '500',
    marginTop: 1,
  },
});
