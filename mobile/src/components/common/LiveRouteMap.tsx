import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { CityRideType, LatLng } from '../../types';
import { COLORS, RADIUS } from '../../theme/tokens';

export interface RadarPin {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color: string;
}

interface LiveRouteMapProps {
  pickup?: LatLng | null;
  dropoff?: LatLng | null;
  userLocation?: LatLng | null;
  driverLocation?: LatLng | null;
  vehicleType?: CityRideType;
  polyline?: [number, number][] | null;
  radarMarkers?: RadarPin[];
  fill?: boolean;
  height?: number;
  onMapSelect?: (coords: LatLng) => void;
}

const DEFAULT_CENTER: LatLng = { lat: 12.9716, lng: 77.5946 };

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #0f172a; }
    .pin-badge {
      display: flex; align-items: center; justify-content: center;
      width: 28px; height: 28px; border-radius: 50%;
      color: #fff; font-weight: 800; font-family: system-ui, sans-serif; font-size: 12px;
      border: 2.5px solid #fff; box-shadow: 0 3px 10px rgba(0,0,0,0.45);
    }
    .driver-badge {
      display: flex; align-items: center; justify-content: center;
      width: 34px; height: 34px; border-radius: 50%;
      background: #0F172A; border: 2.5px solid #FACC15;
      font-size: 17px; box-shadow: 0 4px 12px rgba(0,0,0,0.5);
      transition: transform 0.35s ease;
    }
    .gps-dot {
      width: 16px; height: 16px; border-radius: 50%;
      background: #2563EB; border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 6px rgba(37, 99, 235, 0.28);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false, attributionControl: false }).setView([12.9716, 77.5946], 13);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 19
    }).addTo(map);

    let pickupMarker = null;
    let dropoffMarker = null;
    let userMarker = null;
    let driverMarker = null;
    let routeLine = null;
    let routeOutline = null;
    let radarLayer = L.layerGroup().addTo(map);
    let lastBoundsKey = '';

    const vehicleEmoji = {
      bike: '🏍️',
      auto: '🛺',
      cab_economy: '🚗',
      cab_premium: '🚘',
    };

    function makePin(label, bg) {
      return L.divIcon({
        className: '',
        html: '<div class="pin-badge" style="background:' + bg + '">' + label + '</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });
    }

    function makePickupPin() {
      return L.divIcon({
        className: '',
        html: '<div style="width:22px;height:22px;border-radius:50%;background:#16A34A;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:7px;height:7px;border-radius:50%;background:#FFFFFF;"></div></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });
    }

    function makeDropoffPin() {
      return L.divIcon({
        className: '',
        html: '<svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45))"><path d="M15 0C6.716 0 0 6.716 0 15C0 25.5 15 38 15 38C15 38 30 25.5 30 15C30 6.716 23.284 0 15 0Z" fill="#DC2626"/><path d="M15 1.5C22.456 1.5 28.5 7.544 28.5 15C28.5 20.06 25.02 26.15 20.99 30.86C18.99 33.2 17.07 35.09 15.72 36.33C15.46 36.57 15.22 36.79 15 36.98C14.78 36.79 14.54 36.57 14.28 36.33C12.93 35.09 11.01 33.2 9.01 30.86C4.98 26.15 1.5 20.06 1.5 15C1.5 7.544 7.544 1.5 15 1.5Z" stroke="#FFFFFF" stroke-width="2"/><circle cx="15" cy="14" r="5.5" fill="#FFFFFF"/></svg>',
        iconSize: [30, 38],
        iconAnchor: [15, 37]
      });
    }

    function applyState(state) {
      const boundsPoints = [];

      if (state.pickup) {
        const ll = [state.pickup.lat, state.pickup.lng];
        boundsPoints.push(ll);
        if (!pickupMarker) {
          pickupMarker = L.marker(ll, { icon: makePickupPin() }).addTo(map);
        } else {
          pickupMarker.setLatLng(ll);
        }
      } else if (pickupMarker) {
        map.removeLayer(pickupMarker);
        pickupMarker = null;
      }

      if (state.dropoff) {
        const ll = [state.dropoff.lat, state.dropoff.lng];
        boundsPoints.push(ll);
        if (!dropoffMarker) {
          dropoffMarker = L.marker(ll, { icon: makeDropoffPin() }).addTo(map);
        } else {
          dropoffMarker.setLatLng(ll);
        }
      } else if (dropoffMarker) {
        map.removeLayer(dropoffMarker);
        dropoffMarker = null;
      }

      if (state.userLocation) {
        const ll = [state.userLocation.lat, state.userLocation.lng];
        if (!boundsPoints.length) boundsPoints.push(ll);
        if (!userMarker) {
          userMarker = L.marker(ll, {
            icon: L.divIcon({ className: '', html: '<div class="gps-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] })
          }).addTo(map);
        } else {
          userMarker.setLatLng(ll);
        }
      } else if (userMarker) {
        map.removeLayer(userMarker);
        userMarker = null;
      }

      if (state.driverLocation) {
        const ll = [state.driverLocation.lat, state.driverLocation.lng];
        boundsPoints.push(ll);
        const emoji = vehicleEmoji[state.vehicleType] || '🏍️';
        if (!driverMarker) {
          driverMarker = L.marker(ll, {
            icon: L.divIcon({ className: '', html: '<div class="driver-badge">' + emoji + '</div>', iconSize: [34, 34], iconAnchor: [17, 17] }),
            zIndexOffset: 500
          }).addTo(map);
        } else {
          driverMarker.setLatLng(ll);
        }
      } else if (driverMarker) {
        map.removeLayer(driverMarker);
        driverMarker = null;
      }

      radarLayer.clearLayers();
      if (Array.isArray(state.radarMarkers)) {
        state.radarMarkers.forEach((m) => {
          const ll = [m.lat, m.lng];
          boundsPoints.push(ll);
          L.marker(ll, { icon: makePin(m.label, m.color) }).addTo(radarLayer);
        });
      }

      if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      if (routeOutline) { map.removeLayer(routeOutline); routeOutline = null; }
      if (Array.isArray(state.polyline) && state.polyline.length >= 2) {
        routeOutline = L.polyline(state.polyline, { color: '#0F172A', weight: 8, opacity: 0.75 }).addTo(map);
        routeLine = L.polyline(state.polyline, { color: '#FACC15', weight: 4.5, opacity: 0.95 }).addTo(map);
        state.polyline.forEach((pt) => boundsPoints.push(pt));
      }

      const boundsKey = JSON.stringify({
        p: state.pickup,
        d: state.dropoff,
        r: (state.radarMarkers || []).length,
        hasPoly: (state.polyline || []).length
      });

      if (boundsPoints.length >= 2 && boundsKey !== lastBoundsKey) {
        lastBoundsKey = boundsKey;
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 16 });
      } else if (boundsPoints.length === 1 && boundsKey !== lastBoundsKey) {
        lastBoundsKey = boundsKey;
        map.setView(boundsPoints[0], 15);
      }
    }

    window.addEventListener('message', function (event) {
      if (!event.data || event.data.source !== 'gohop-map') return;
      applyState(event.data.payload || {});
    });

    map.on('click', function (e) {
      window.parent.postMessage({
        source: 'gohop-map-click',
        lat: e.latlng.lat,
        lng: e.latlng.lng
      }, '*');
    });
  </script>
</body>
</html>`;

const isValidCoord = (pt?: LatLng | null): pt is LatLng =>
  !!pt &&
  typeof pt.lat === 'number' &&
  typeof pt.lng === 'number' &&
  Number.isFinite(pt.lat) &&
  Number.isFinite(pt.lng);

const projectToSvg = (
  points: LatLng[],
  width: number,
  height: number
): ((pt: LatLng) => { x: number; y: number }) => {
  if (!points.length) {
    return () => ({ x: width / 2, y: height / 2 });
  }
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = Math.max(0.008, maxLat - minLat);
  const lngSpan = Math.max(0.008, maxLng - minLng);
  const pad = 38;

  return (pt: LatLng) => ({
    x: pad + ((pt.lng - minLng) / lngSpan) * (width - pad * 2),
    y: height - pad - ((pt.lat - minLat) / latSpan) * (height - pad * 2),
  });
};

export const LiveRouteMap: React.FC<LiveRouteMapProps> = ({
  pickup,
  dropoff,
  userLocation,
  driverLocation,
  vehicleType = 'bike',
  polyline,
  radarMarkers = [],
  fill = false,
  height = 240,
  onMapSelect,
}) => {
  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const [iframeLoaded, setIframeLoaded] = React.useState(false);

  const payload = React.useMemo(
    () => ({
      pickup: isValidCoord(pickup) ? pickup : null,
      dropoff: isValidCoord(dropoff) ? dropoff : null,
      userLocation: isValidCoord(userLocation) ? userLocation : null,
      driverLocation: isValidCoord(driverLocation) ? driverLocation : null,
      vehicleType,
      polyline: Array.isArray(polyline) && polyline.length >= 2 ? polyline : null,
      radarMarkers,
    }),
    [driverLocation, dropoff, pickup, polyline, radarMarkers, userLocation, vehicleType]
  );

  React.useEffect(() => {
    if (Platform.OS !== 'web' || !iframeLoaded) return;
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'gohop-map', payload },
      '*'
    );
  }, [iframeLoaded, payload]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || !onMapSelect) return undefined;
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as { source?: string; lat?: number; lng?: number } | null;
      if (
        data?.source === 'gohop-map-click' &&
        typeof data.lat === 'number' &&
        typeof data.lng === 'number'
      ) {
        onMapSelect({ lat: data.lat, lng: data.lng });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onMapSelect]);

  if (Platform.OS === 'web') {
    return (
      <View style={fill ? styles.fillContainer : [styles.container, { height }]}>
        <iframe
          ref={iframeRef}
          title="GOHOP Live Map"
          srcDoc={LEAFLET_HTML}
          onLoad={() => setIframeLoaded(true)}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
          }}
        />
      </View>
    );
  }

  // Native fallback SVG with real projected coordinates
  const allPoints: LatLng[] = [
    ...(isValidCoord(pickup) ? [pickup] : []),
    ...(isValidCoord(dropoff) ? [dropoff] : []),
    ...(isValidCoord(driverLocation) ? [driverLocation] : []),
    ...(isValidCoord(userLocation) ? [userLocation] : []),
    ...radarMarkers.map((m) => ({ lat: m.lat, lng: m.lng })),
  ];
  const project = projectToSvg(allPoints.length ? allPoints : [DEFAULT_CENTER], 360, 240);
  const svgPolyline =
    Array.isArray(polyline) && polyline.length >= 2
      ? polyline
          .map(([lat, lng]) => {
            const p = project({ lat, lng });
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          })
          .join(' ')
      : null;

  const pickupPt = isValidCoord(pickup) ? project(pickup) : null;
  const dropoffPt = isValidCoord(dropoff) ? project(dropoff) : null;
  const driverPt = isValidCoord(driverLocation) ? project(driverLocation) : null;
  const userPt = isValidCoord(userLocation) ? project(userLocation) : null;

  return (
    <View style={fill ? styles.fillContainer : [styles.container, { height }]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 240" preserveAspectRatio="xMidYMid slice">
        <Rect width="360" height="240" fill="#111827" />
        <Line x1="0" y1="60" x2="360" y2="85" stroke="#1E293B" strokeWidth="3" />
        <Line x1="0" y1="140" x2="360" y2="120" stroke="#1E293B" strokeWidth="2.5" />
        <Line x1="80" y1="0" x2="110" y2="240" stroke="#1E293B" strokeWidth="2.5" />
        <Line x1="250" y1="0" x2="230" y2="240" stroke="#1E293B" strokeWidth="3" />
        {svgPolyline ? (
          <>
            <Polyline
              points={svgPolyline}
              fill="none"
              stroke="#F8FAFC"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Polyline
              points={svgPolyline}
              fill="none"
              stroke={COLORS.brand.yellow}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : pickupPt && dropoffPt ? (
          <Path
            d={`M ${pickupPt.x} ${pickupPt.y} L ${dropoffPt.x} ${dropoffPt.y}`}
            stroke={COLORS.brand.yellow}
            strokeWidth="4"
            strokeDasharray="6 5"
          />
        ) : null}

        {radarMarkers.map((m) => {
          const pt = project({ lat: m.lat, lng: m.lng });
          return (
            <React.Fragment key={m.id}>
              <Circle cx={pt.x} cy={pt.y} r="14" fill={m.color} stroke="#FFFFFF" strokeWidth="2.5" />
              <SvgText x={pt.x} y={pt.y + 4} textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
                {m.label}
              </SvgText>
            </React.Fragment>
          );
        })}

        {userPt ? (
          <Circle cx={userPt.x} cy={userPt.y} r="7" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2.5" />
        ) : null}

        {pickupPt ? (
          <>
            <Circle cx={pickupPt.x} cy={pickupPt.y} r="9" fill={COLORS.brand.green} stroke="#FFFFFF" strokeWidth="2.5" />
            <Circle cx={pickupPt.x} cy={pickupPt.y} r="3" fill="#FFFFFF" />
          </>
        ) : null}

        {dropoffPt ? (
          <>
            <Path
              d={`M ${dropoffPt.x} ${dropoffPt.y} C ${dropoffPt.x - 10} ${dropoffPt.y - 10}, ${dropoffPt.x - 10} ${dropoffPt.y - 24}, ${dropoffPt.x} ${dropoffPt.y - 24} C ${dropoffPt.x + 10} ${dropoffPt.y - 24}, ${dropoffPt.x + 10} ${dropoffPt.y - 10}, ${dropoffPt.x} ${dropoffPt.y} Z`}
              fill="#DC2626"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <Circle cx={dropoffPt.x} cy={dropoffPt.y - 15} r="3.5" fill="#FFFFFF" />
          </>
        ) : null}

        {driverPt ? (
          <Circle cx={driverPt.x} cy={driverPt.y} r="9" fill={COLORS.brand.yellow} stroke="#0F172A" strokeWidth="2.5" />
        ) : null}
      </Svg>
      {!allPoints.length ? (
        <View style={styles.emptyOverlay}>
          <Text style={styles.emptyText}>Select locations to view live map</Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.slate[900],
    position: 'relative',
  },
  fillContainer: {
    flex: 1,
    overflow: 'hidden',
    borderRadius: RADIUS.xl,
    backgroundColor: COLORS.slate[900],
    position: 'relative',
  },
  emptyOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  emptyText: {
    color: COLORS.slate[300],
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});
