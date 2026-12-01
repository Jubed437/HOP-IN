import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { Bike, Car } from 'lucide-react-native';
import { CityRideType } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';

interface SimulatedMapProps {
  rideType: CityRideType;
  isSearching: boolean;
  distanceLabel?: string;
  durationLabel?: string;
}

export const SimulatedMap: React.FC<SimulatedMapProps> = ({
  rideType,
  isSearching,
  distanceLabel = '6.4 km',
  durationLabel = '18 mins',
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.18,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const VehicleIcon = rideType === 'bike' ? Bike : Car;

  return (
    <View style={styles.container}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 220" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <Pattern id="dotGrid" width="18" height="18" patternUnits="userSpaceOnUse">
            <Circle cx="2" cy="2" r="1.1" fill="rgba(248,113,113,0.2)" />
          </Pattern>
        </Defs>
        <Rect width="360" height="220" fill={COLORS.slate[900]} />
        <Rect width="360" height="220" fill="url(#dotGrid)" />
        <Path
          d="M 58 145 Q 180 42 302 128"
          fill="none"
          stroke={COLORS.brand.yellow}
          strokeWidth={4}
          strokeDasharray="7 6"
          strokeLinecap="round"
        />
      </Svg>

      {/* Pickup Pin */}
      <View style={[styles.pinWrap, { left: 36, top: 118 }]}>
        <Animated.View
          style={[
            styles.pinCircle,
            { backgroundColor: COLORS.brand.green, transform: [{ scale: pulseAnim }] },
          ]}
        >
          <Text style={styles.pinLetter}>A</Text>
        </Animated.View>
        <View style={styles.pinLabel}>
          <Text style={styles.pinLabelText}>Pickup</Text>
        </View>
      </View>

      {/* Dropoff Pin */}
      <View style={[styles.pinWrap, { right: 36, top: 100 }]}>
        <View style={[styles.pinCircle, { backgroundColor: COLORS.brand.yellow }]}>
          <Text style={[styles.pinLetter, { color: COLORS.white }]}>B</Text>
        </View>
        <View style={styles.pinLabel}>
          <Text style={styles.pinLabelText}>Dropoff</Text>
        </View>
      </View>

      {/* Live Vehicle Marker */}
      <Animated.View
        style={[
          styles.vehicleMarker,
          isSearching && { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <VehicleIcon size={18} color={COLORS.brand.yellow} />
      </Animated.View>

      {/* Bottom Traffic Pill */}
      <View style={styles.bottomBar}>
        <Text style={styles.etaText}>
          Est. Travel: <Text style={styles.etaBold}>{durationLabel}</Text> ({distanceLabel})
        </Text>
        <View style={styles.trafficPill}>
          <Text style={styles.trafficText}>Live Traffic Normal</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 220,
    backgroundColor: COLORS.slate[900],
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  pinWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  pinCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinLetter: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  pinLabel: {
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  pinLabelText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.slate[900],
  },
  vehicleMarker: {
    position: 'absolute',
    top: 66,
    alignSelf: 'center',
    padding: 8,
    borderRadius: 999,
    backgroundColor: COLORS.brand.navy,
    borderWidth: 2,
    borderColor: COLORS.brand.yellow,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderRadius: RADIUS.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  etaText: {
    fontSize: 11,
    color: COLORS.slate[600],
    fontWeight: '500',
  },
  etaBold: {
    color: COLORS.slate[900],
    fontWeight: '800',
  },
  trafficPill: {
    backgroundColor: COLORS.semantic.emerald50,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  trafficText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.brand.greenDark,
  },
});
