import math
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import settings
from app.core.security import get_current_user_dep
from app.schemas.location import (
    DirectionsRequest,
    DirectionsResponse,
    DirectionStep,
    GeocodeRequest,
    GeocodeResponse,
)

router = APIRouter()
current_user_dep = get_current_user_dep()
GOOGLE_GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json"
GOOGLE_DIRECTIONS_URL = "https://maps.googleapis.com/maps/api/directions/json"
GOOGLE_PLACES_TEXTSEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
PHOTON_SEARCH_URL = "https://photon.komoot.io/api/"
PHOTON_REVERSE_URL = "https://photon.komoot.io/reverse"
NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
NOMINATIM_REVERSE_URL = "https://nominatim.openstreetmap.org/reverse"
OSRM_ROUTE_URL = "https://router.project-osrm.org/route/v1/driving"
OSM_HEADERS = {"User-Agent": "GOHOP-Mobility/1.0 (https://gohop.in)"}


def _city_from_components(components: Any) -> Optional[str]:
    if not isinstance(components, list):
        return None

    city_types = ("locality", "postal_town", "administrative_area_level_2")
    for city_type in city_types:
        for component in components:
            if (
                isinstance(component, dict)
                and isinstance(component.get("types"), list)
                and city_type in component["types"]
                and isinstance(component.get("long_name"), str)
            ):
                return component["long_name"]
    return None


def _postal_code_from_components(components: Any) -> Optional[str]:
    if not isinstance(components, list):
        return None
    for component in components:
        if (
            isinstance(component, dict)
            and isinstance(component.get("types"), list)
            and "postal_code" in component["types"]
            and isinstance(component.get("long_name"), str)
        ):
            return component["long_name"]
    return None


def _valid_coords(latitude: Any, longitude: Any) -> bool:
    return (
        not isinstance(latitude, bool)
        and isinstance(latitude, (int, float))
        and math.isfinite(latitude)
        and not isinstance(longitude, bool)
        and isinstance(longitude, (int, float))
        and math.isfinite(longitude)
    )


def _format_photon_feature(feature: dict[str, Any]) -> Optional[GeocodeResponse]:
    geometry = feature.get("geometry")
    coords = geometry.get("coordinates") if isinstance(geometry, dict) else None
    if not isinstance(coords, list) or len(coords) < 2:
        return None
    longitude, latitude = coords[0], coords[1]
    if not _valid_coords(latitude, longitude):
        return None

    props = feature.get("properties")
    if not isinstance(props, dict):
        props = {}

    parts = [
        props.get("name"),
        props.get("street"),
        props.get("district") or props.get("suburb"),
        props.get("city") or props.get("town") or props.get("village") or props.get("county"),
        props.get("state"),
    ]
    deduped: list[str] = []
    for part in parts:
        if isinstance(part, str) and part.strip() and part.strip() not in deduped:
            deduped.append(part.strip())

    address = ", ".join(deduped)
    if not address:
        return None

    city = (
        props.get("city")
        or props.get("town")
        or props.get("village")
        or props.get("county")
        or props.get("state")
    )
    return GeocodeResponse(
        address=address,
        lat=float(latitude),
        lng=float(longitude),
        city=city if isinstance(city, str) else None,
        postal_code=(
            props.get("postcode") if isinstance(props.get("postcode"), str) else None
        ),
    )


async def _geocode_with_google(address: str, api_key: str) -> GeocodeResponse:
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                GOOGLE_GEOCODING_URL,
                params={"address": address, "key": api_key},
            )
            response.raise_for_status()
            provider_response = response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps geocoding could not be reached.",
        ) from None

    if not isinstance(provider_response, dict):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps returned an invalid geocoding response.",
        )

    provider_status = provider_response.get("status")
    if provider_status == "ZERO_RESULTS":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Google Maps could not find that address.",
        )
    if provider_status != "OK":
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps could not resolve that address.",
        )

    results = provider_response.get("results")
    result = results[0] if isinstance(results, list) and results else None
    if not isinstance(result, dict):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps returned no geocoding result.",
        )

    geometry = result.get("geometry")
    location = geometry.get("location") if isinstance(geometry, dict) else None
    latitude = location.get("lat") if isinstance(location, dict) else None
    longitude = location.get("lng") if isinstance(location, dict) else None
    formatted_address = result.get("formatted_address")
    if not _valid_coords(latitude, longitude) or not isinstance(formatted_address, str) or not formatted_address:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps returned incomplete location data.",
        )

    return GeocodeResponse(
        address=formatted_address,
        lat=float(latitude),
        lng=float(longitude),
        city=_city_from_components(result.get("address_components")),
        postal_code=_postal_code_from_components(result.get("address_components")),
    )


async def _geocode_with_osm(address: str) -> GeocodeResponse:
    """Free OpenStreetMap geocoding using Photon first, then Nominatim fallback."""
    photon_reachable = False
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                PHOTON_SEARCH_URL,
                params={"q": address, "limit": 1, "lang": "en"},
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            data = response.json()
            photon_reachable = True
            features = data.get("features") if isinstance(data, dict) else None
            if isinstance(features, list) and features and isinstance(features[0], dict):
                parsed = _format_photon_feature(features[0])
                if parsed:
                    return parsed
    except (httpx.HTTPError, ValueError):
        pass

    nominatim_reachable = False
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                NOMINATIM_SEARCH_URL,
                params={"q": address, "format": "json", "addressdetails": 1, "limit": 1},
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            items = response.json()
            nominatim_reachable = True
            if isinstance(items, list) and items and isinstance(items[0], dict):
                item = items[0]
                try:
                    latitude = float(item["lat"])
                    longitude = float(item["lon"])
                except (KeyError, TypeError, ValueError):
                    latitude, longitude = None, None
                display_name = item.get("display_name")
                addr_details = item.get("address") if isinstance(item.get("address"), dict) else {}
                city = (
                    addr_details.get("city")
                    or addr_details.get("town")
                    or addr_details.get("village")
                    or addr_details.get("state_district")
                    or addr_details.get("state")
                )
                if _valid_coords(latitude, longitude) and isinstance(display_name, str) and display_name:
                    return GeocodeResponse(
                        address=display_name,
                        lat=latitude,
                        lng=longitude,
                        city=city if isinstance(city, str) else None,
                        postal_code=(
                            addr_details.get("postcode")
                            if isinstance(addr_details.get("postcode"), str)
                            else None
                        ),
                    )
    except (httpx.HTTPError, ValueError):
        pass

    if not photon_reachable and not nominatim_reachable:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="OpenStreetMap geocoding could not be reached.",
        )

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Could not find that address. Try adding city or area name.",
    )


@router.post("/geocode", response_model=GeocodeResponse)
async def geocode_address(
    payload: GeocodeRequest,
    _current_user: dict = Depends(current_user_dep),
):
    api_key = settings.GOOGLE_MAPS_API_KEY.get_secret_value()
    if api_key:
        return await _geocode_with_google(payload.address, api_key)
    return await _geocode_with_osm(payload.address)


@router.get("/autocomplete", response_model=list[GeocodeResponse])
async def autocomplete_address(
    q: str = Query(..., min_length=2, max_length=200),
    limit: int = Query(5, ge=1, le=10),
    lat: Optional[float] = Query(None, ge=-90, le=90),
    lng: Optional[float] = Query(None, ge=-180, le=180),
    _current_user: dict = Depends(current_user_dep),
):
    """Google Places search when API key is set, otherwise free OpenStreetMap Photon."""
    api_key = settings.GOOGLE_MAPS_API_KEY.get_secret_value()
    if api_key:
        google_params: dict[str, Any] = {"query": q.strip(), "key": api_key}
        if lat is not None and lng is not None:
            google_params["location"] = f"{lat},{lng}"
            google_params["radius"] = 25000
        try:
            async with httpx.AsyncClient(timeout=6.0) as client:
                response = await client.get(GOOGLE_PLACES_TEXTSEARCH_URL, params=google_params)
                response.raise_for_status()
                data = response.json()
            results = data.get("results") if isinstance(data, dict) else None
            if data.get("status") == "OK" and isinstance(results, list):
                google_suggestions: list[GeocodeResponse] = []
                for item in results[:limit]:
                    if not isinstance(item, dict):
                        continue
                    loc = ((item.get("geometry") or {}).get("location")) or {}
                    item_lat, item_lng = loc.get("lat"), loc.get("lng")
                    name = item.get("name")
                    formatted = item.get("formatted_address")
                    address = (
                        f"{name}, {formatted}"
                        if isinstance(name, str) and isinstance(formatted, str) and name not in formatted
                        else (formatted or name)
                    )
                    if _valid_coords(item_lat, item_lng) and isinstance(address, str) and address:
                        google_suggestions.append(
                            GeocodeResponse(
                                address=address,
                                lat=float(item_lat),
                                lng=float(item_lng),
                            )
                        )
                if google_suggestions:
                    return google_suggestions
        except (httpx.HTTPError, ValueError):
            pass

    params: dict[str, Any] = {"q": q.strip(), "limit": limit, "lang": "en"}
    if lat is not None and lng is not None:
        params["lat"] = lat
        params["lon"] = lng

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            response = await client.get(
                PHOTON_SEARCH_URL,
                params=params,
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            data = response.json()
    except (httpx.HTTPError, ValueError):
        return []

    features = data.get("features") if isinstance(data, dict) else None
    if not isinstance(features, list):
        return []

    suggestions: list[GeocodeResponse] = []
    for feature in features:
        if isinstance(feature, dict):
            parsed = _format_photon_feature(feature)
            if parsed:
                suggestions.append(parsed)
    return suggestions


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    earth_radius_km = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(d_lng / 2) ** 2
    )
    return earth_radius_km * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _decode_google_polyline(encoded: str) -> list[list[float]]:
    points: list[list[float]] = []
    index = 0
    lat = 0
    lng = 0
    while index < len(encoded):
        for is_lng in (False, True):
            shift = 0
            result = 0
            while index < len(encoded):
                byte = ord(encoded[index]) - 63
                index += 1
                result |= (byte & 0x1F) << shift
                shift += 5
                if byte < 0x20:
                    break
            delta = ~(result >> 1) if (result & 1) else (result >> 1)
            if is_lng:
                lng += delta
            else:
                lat += delta
        points.append([lat / 1e5, lng / 1e5])
    return points


def _format_osrm_instruction(step: dict[str, Any]) -> str:
    maneuver = step.get("maneuver") if isinstance(step.get("maneuver"), dict) else {}
    m_type = str(maneuver.get("type") or "continue").replace("_", " ")
    modifier = str(maneuver.get("modifier") or "").replace("_", " ").strip()
    road_name = str(step.get("name") or "").strip()

    if m_type == "depart":
        base = f"Head {modifier}".strip() if modifier else "Start trip"
    elif m_type == "arrive":
        base = "Arrive at destination"
    elif m_type in ("turn", "end of road", "fork", "merge", "on ramp", "off ramp"):
        base = f"Turn {modifier}".strip() if modifier else m_type.title()
    elif m_type == "roundabout":
        exit_num = maneuver.get("exit")
        base = f"Take roundabout exit {exit_num}" if exit_num else "Enter roundabout"
    else:
        base = f"{m_type.title()} {modifier}".strip()

    return f"{base} onto {road_name}" if road_name and m_type != "arrive" else base


@router.get("/reverse", response_model=GeocodeResponse)
async def reverse_geocode(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    _current_user: dict = Depends(current_user_dep),
):
    """Resolve live GPS coordinates into a street/area address."""
    api_key = settings.GOOGLE_MAPS_API_KEY.get_secret_value()
    if api_key:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                response = await client.get(
                    GOOGLE_GEOCODING_URL,
                    params={"latlng": f"{lat},{lng}", "key": api_key},
                )
                response.raise_for_status()
                data = response.json()
            results = data.get("results") if isinstance(data, dict) else None
            if data.get("status") == "OK" and isinstance(results, list) and results:
                first = results[0]
                return GeocodeResponse(
                    address=first.get("formatted_address") or f"{lat:.5f}, {lng:.5f}",
                    lat=lat,
                    lng=lng,
                    city=_city_from_components(first.get("address_components")),
                    postal_code=_postal_code_from_components(first.get("address_components")),
                )
        except (httpx.HTTPError, ValueError):
            pass

    osm_reachable = False
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                NOMINATIM_REVERSE_URL,
                params={"lat": lat, "lon": lng, "format": "jsonv2", "addressdetails": 1},
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            item = response.json()
            osm_reachable = True
            if isinstance(item, dict) and isinstance(item.get("display_name"), str):
                addr_details = item.get("address") if isinstance(item.get("address"), dict) else {}
                city = (
                    addr_details.get("city")
                    or addr_details.get("town")
                    or addr_details.get("village")
                    or addr_details.get("state_district")
                    or addr_details.get("state")
                )
                return GeocodeResponse(
                    address=item["display_name"],
                    lat=lat,
                    lng=lng,
                    city=city if isinstance(city, str) else None,
                    postal_code=(
                        addr_details.get("postcode")
                        if isinstance(addr_details.get("postcode"), str)
                        else None
                    ),
                )
    except (httpx.HTTPError, ValueError):
        pass

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            response = await client.get(
                PHOTON_REVERSE_URL,
                params={"lat": lat, "lon": lng, "lang": "en"},
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            data = response.json()
            osm_reachable = True
            features = data.get("features") if isinstance(data, dict) else None
            if isinstance(features, list) and features and isinstance(features[0], dict):
                parsed = _format_photon_feature(features[0])
                if parsed:
                    return GeocodeResponse(
                        address=parsed.address,
                        lat=lat,
                        lng=lng,
                        city=parsed.city,
                        postal_code=parsed.postal_code,
                    )
    except (httpx.HTTPError, ValueError):
        pass

    if not osm_reachable:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Reverse geocoding provider could not be reached.",
        )

    return GeocodeResponse(address=f"Current Location ({lat:.5f}, {lng:.5f})", lat=lat, lng=lng)


@router.post("/directions", response_model=DirectionsResponse)
async def get_directions(
    payload: DirectionsRequest,
    _current_user: dict = Depends(current_user_dep),
):
    """Fetch real road route geometry, distance, ETA, and turn-by-turn directions."""
    origin = payload.origin
    destination = payload.destination
    api_key = settings.GOOGLE_MAPS_API_KEY.get_secret_value()

    if api_key:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                response = await client.get(
                    GOOGLE_DIRECTIONS_URL,
                    params={
                        "origin": f"{origin.lat},{origin.lng}",
                        "destination": f"{destination.lat},{destination.lng}",
                        "mode": "driving",
                        "key": api_key,
                    },
                )
                response.raise_for_status()
                data = response.json()
            routes = data.get("routes") if isinstance(data, dict) else None
            if data.get("status") == "OK" and isinstance(routes, list) and routes:
                route = routes[0]
                leg = (route.get("legs") or [{}])[0]
                dist_m = float((leg.get("distance") or {}).get("value") or 0)
                dur_s = float((leg.get("duration") or {}).get("value") or 0)
                encoded = ((route.get("overview_polyline") or {}).get("points")) or ""
                polyline = _decode_google_polyline(encoded) if encoded else [
                    [origin.lat, origin.lng],
                    [destination.lat, destination.lng],
                ]
                steps: list[DirectionStep] = []
                for step in leg.get("steps") or []:
                    if not isinstance(step, dict):
                        continue
                    raw_html = str(step.get("html_instructions") or "Continue")
                    clean_text = raw_html.replace("<b>", "").replace("</b>", "").replace("<div>", " · ").replace("</div>", "")
                    steps.append(
                        DirectionStep(
                            instruction=clean_text,
                            distance_m=float((step.get("distance") or {}).get("value") or 0),
                            duration_s=float((step.get("duration") or {}).get("value") or 0),
                            maneuver_type=step.get("maneuver"),
                        )
                    )
                if payload.mode == "bike":
                    dur_s *= 0.85
                return DirectionsResponse(
                    distance_km=round(dist_m / 1000.0, 2),
                    duration_min=max(1, round(dur_s / 60.0)),
                    polyline=polyline,
                    steps=steps,
                    provider="google",
                )
        except (httpx.HTTPError, ValueError):
            pass

    try:
        url = f"{OSRM_ROUTE_URL}/{origin.lng},{origin.lat};{destination.lng},{destination.lat}"
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                url,
                params={
                    "overview": "full",
                    "geometries": "geojson",
                    "steps": "true",
                },
                headers=OSM_HEADERS,
            )
            response.raise_for_status()
            data = response.json()

        routes = data.get("routes") if isinstance(data, dict) else None
        if data.get("code") == "Ok" and isinstance(routes, list) and routes:
            route = routes[0]
            dist_m = float(route.get("distance") or 0)
            dur_s = float(route.get("duration") or 0)
            coords = ((route.get("geometry") or {}).get("coordinates")) or []
            polyline = [
                [float(coord[1]), float(coord[0])]
                for coord in coords
                if isinstance(coord, list) and len(coord) >= 2
            ]
            if not polyline:
                polyline = [[origin.lat, origin.lng], [destination.lat, destination.lng]]

            steps: list[DirectionStep] = []
            for leg in route.get("legs") or []:
                for step in leg.get("steps") or []:
                    if not isinstance(step, dict):
                        continue
                    maneuver = step.get("maneuver") if isinstance(step.get("maneuver"), dict) else {}
                    steps.append(
                        DirectionStep(
                            instruction=_format_osrm_instruction(step),
                            distance_m=float(step.get("distance") or 0),
                            duration_s=float(step.get("duration") or 0),
                            maneuver_type=maneuver.get("type"),
                        )
                    )

            if payload.mode == "bike":
                dur_s *= 0.85
            return DirectionsResponse(
                distance_km=round(dist_m / 1000.0, 2),
                duration_min=max(1, round(dur_s / 60.0)),
                polyline=polyline,
                steps=steps,
                provider="osrm",
            )
    except (httpx.HTTPError, ValueError):
        pass

    fallback_km = round(_haversine_km(origin.lat, origin.lng, destination.lat, destination.lng) * 1.25, 2)
    speed_kmh = 30.0 if payload.mode == "bike" else 24.0
    fallback_min = max(1, round((fallback_km / speed_kmh) * 60.0))
    return DirectionsResponse(
        distance_km=fallback_km,
        duration_min=fallback_min,
        polyline=[[origin.lat, origin.lng], [destination.lat, destination.lng]],
        steps=[
            DirectionStep(
                instruction="Head toward destination",
                distance_m=round(fallback_km * 1000),
                duration_s=float(fallback_min * 60),
                maneuver_type="depart",
            ),
            DirectionStep(
                instruction="Arrive at destination",
                distance_m=0.0,
                duration_s=0.0,
                maneuver_type="arrive",
            ),
        ],
        provider="fallback",
    )
