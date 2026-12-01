import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { RideOffer } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';

interface DriverLocation {
  lat: number;
  lng: number;
}

interface DriverRideMapProps {
  destination: 'radar' | 'pickup' | 'waiting' | 'dropoff';
  distanceLabel: string;
  durationLabel: string;
  isLive: boolean;
  offers?: RideOffer[];
  driverLocation?: DriverLocation | null;
  fill?: boolean;
  hideTopBadge?: boolean;
  isMockLocation?: boolean;
}

const projectPickup = (
  offer: RideOffer,
  driverLocation: DriverLocation | null | undefined
): { x: number; y: number } => {
  if (!driverLocation) return { x: 180, y: 129 };
  const longitudeScale = Math.max(0.2, Math.cos((driverLocation.lat * Math.PI) / 180));
  const x = 180 + (offer.pickup_lng - driverLocation.lng) * 111.32 * longitudeScale * 24;
  const y = 129 - (offer.pickup_lat - driverLocation.lat) * 111.32 * 24;
  return {
    x: Math.max(26, Math.min(334, x)),
    y: Math.max(38, Math.min(218, y)),
  };
};

export const DriverRideMap: React.FC<DriverRideMapProps> = ({
  destination,
  distanceLabel,
  durationLabel,
  isLive,
  offers = [],
  driverLocation,
  fill = false,
  hideTopBadge = false,
  isMockLocation = false,
}) => (
  <View style={fill ? styles.fillContainer : styles.container}>
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 250" preserveAspectRatio="xMidYMid slice">
      <Rect width="360" height="250" fill="#111827" />
      <Path d="M-20 47 L370 91 M-10 112 L365 66 M-25 190 L390 142 M38 -10 L115 270 M166 -10 L142 270 M279 -10 L310 270" stroke="#273244" strokeWidth="8" />
      <Path d="M-20 47 L370 91 M-10 112 L365 66 M-25 190 L390 142 M38 -10 L115 270 M166 -10 L142 270 M279 -10 L310 270" stroke="#172033" strokeWidth="3" />
      {destination === 'radar' ? (
        <>
          {offers.map((offer, index) => {
            const point = projectPickup(offer, driverLocation);
            const color = index === 0 ? '#16A34A' : index === 1 ? '#EAB308' : '#E11D48';
            return (
              <React.Fragment key={offer.id}>
                <Circle cx={point.x} cy={point.y} r="17" fill={color} stroke="#FFFFFF" strokeWidth="3" />
                <SvgText
                  x={point.x}
                  y={point.y + 3}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9"
                  fontWeight="bold"
                >
                  #{index + 1}
                </SvgText>
              </React.Fragment>
            );
          })}
          <Circle cx="180" cy="129" r="20" fill="rgba(214,181,109,0.2)" />
        </>
      ) : destination === 'pickup' || destination === 'waiting' ? (
        <>
          <Path d="M73 198 Q116 109 197 141 T290 62" fill="none" stroke="#F8FAFC" strokeWidth="8" strokeLinecap="round" />
          <Path d="M73 198 Q116 109 197 141 T290 62" fill="none" stroke={COLORS.brand.yellow} strokeWidth="4" strokeLinecap="round" />
          <Circle cx="290" cy="62" r="13" fill={COLORS.brand.green} />
          <SvgText x="290" y="67" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">A</SvgText>
          <Circle cx="73" cy="198" r="8" fill="#D6B56D" />
        </>
      ) : (
        <>
          <Path d="M68 67 Q118 145 179 110 T293 197" fill="none" stroke="#F8FAFC" strokeWidth="8" strokeLinecap="round" />
          <Path d="M68 67 Q118 145 179 110 T293 197" fill="none" stroke={COLORS.brand.yellow} strokeWidth="4" strokeLinecap="round" />
          <Circle cx="68" cy="67" r="8" fill={COLORS.brand.green} />
          <Circle cx="293" cy="197" r="14" fill="#EF4444" />
          <SvgText x="293" y="202" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="bold">B</SvgText>
        </>
      )}
      <Circle cx="180" cy="129" r="8" fill="#D6B56D" stroke="#FFFFFF" strokeWidth="3" />
    </Svg>
    {!hideTopBadge ? (
      <View style={styles.topBadge}>
        <View
          style={[
            styles.dot,
            {
              backgroundColor: destination === 'radar'
                ? isLive ? COLORS.brand.green : COLORS.slate[500]
                : destination === 'dropoff' ? '#EF4444' : COLORS.brand.green,
            },
          ]}
        />
        <Text style={styles.badgeText}>
          {destination === 'radar'
            ? isLive ? 'Live duty radar' : 'Duty radar · offline'
            : destination === 'waiting' ? 'Arrived at pickup'
            : destination === 'pickup' ? 'Trip to pickup' : 'Trip to drop-off'}
        </Text>
      </View>
    ) : null}
    <View style={styles.bottomBadge}>
      <Text style={styles.eta}>{distanceLabel} · {durationLabel}</Text>
      <Text style={styles.traffic}>
        {destination === 'radar'
          ? isMockLocation ? 'DEMO GPS' : isLive ? 'GPS BROADCASTING' : 'GO ON DUTY'
          : destination === 'waiting' ? 'WAITING' : 'LIVE ROUTE'}
      </Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    height: 245,
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.slate[900],
  },
  fillContainer: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.slate[900],
  },
  topBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  badgeText: { color: COLORS.slate[900], fontSize: 12, fontWeight: '800' },
  bottomBadge: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  eta: { color: COLORS.slate[900], fontSize: 12, fontWeight: '800' },
  traffic: { color: COLORS.brand.greenDark, fontSize: 9, fontWeight: '900' },
});
