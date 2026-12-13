import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CityRideType, LatLng, RideOffer } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';
import { LiveRouteMap, RadarPin } from './LiveRouteMap';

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
  pickup?: LatLng | null;
  dropoff?: LatLng | null;
  polyline?: [number, number][] | null;
  vehicleType?: CityRideType;
  fill?: boolean;
  hideTopBadge?: boolean;
  isMockLocation?: boolean;
}

export const DriverRideMap: React.FC<DriverRideMapProps> = ({
  destination,
  distanceLabel,
  durationLabel,
  isLive,
  offers = [],
  driverLocation,
  pickup,
  dropoff,
  polyline,
  vehicleType = 'bike',
  fill = false,
  hideTopBadge = false,
  isMockLocation = false,
}) => {
  const radarMarkers: RadarPin[] = React.useMemo(() => {
    if (destination !== 'radar') return [];
    return offers
      .filter(
        (offer) =>
          typeof offer.pickup_lat === 'number' &&
          typeof offer.pickup_lng === 'number' &&
          Number.isFinite(offer.pickup_lat) &&
          Number.isFinite(offer.pickup_lng)
      )
      .map((offer, index) => ({
        id: offer.id,
        lat: offer.pickup_lat,
        lng: offer.pickup_lng,
        label: `#${index + 1}`,
        color: index === 0 ? '#16A34A' : index === 1 ? '#EAB308' : '#E11D48',
      }));
  }, [destination, offers]);

  return (
    <View style={fill ? styles.fillContainer : styles.container}>
      <LiveRouteMap
        fill
        pickup={destination === 'radar' ? null : pickup}
        dropoff={destination === 'dropoff' ? dropoff : null}
        driverLocation={driverLocation}
        vehicleType={vehicleType}
        polyline={destination === 'radar' ? null : polyline}
        radarMarkers={radarMarkers}
      />
      {!hideTopBadge ? (
        <View style={styles.topBadge}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor:
                  destination === 'radar'
                    ? isLive
                      ? COLORS.brand.green
                      : COLORS.slate[500]
                    : destination === 'dropoff'
                      ? '#EF4444'
                      : COLORS.brand.green,
              },
            ]}
          />
          <Text style={styles.badgeText}>
            {destination === 'radar'
              ? isLive
                ? 'Live duty radar'
                : 'Duty radar · offline'
              : destination === 'waiting'
                ? 'Arrived at pickup'
                : destination === 'pickup'
                  ? 'Trip to pickup'
                  : 'Trip to drop-off'}
          </Text>
        </View>
      ) : null}
      <View style={styles.bottomBadge}>
        <Text style={styles.eta}>
          {distanceLabel} · {durationLabel}
        </Text>
        <Text style={styles.traffic}>
          {destination === 'radar'
            ? isMockLocation
              ? 'DEMO GPS'
              : isLive
                ? 'GPS BROADCASTING'
                : 'GO ON DUTY'
            : destination === 'waiting'
              ? 'WAITING'
              : 'LIVE ROUTE'}
        </Text>
      </View>
    </View>
  );
};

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
