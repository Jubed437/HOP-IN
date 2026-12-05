import math
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.config import settings
from app.core.security import get_current_user_dep
from app.schemas.location import GeocodeRequest, GeocodeResponse

router = APIRouter()
current_user_dep = get_current_user_dep()
GOOGLE_GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json"
PHOTON_SEARCH_URL = "https://photon.komoot.io/api/"
NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search"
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
    _current_user: dict = Depends(current_user_dep),
):
    """Free OpenStreetMap Photon autocomplete for Indian & global addresses."""
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            response = await client.get(
                PHOTON_SEARCH_URL,
                params={"q": q.strip(), "limit": limit, "lang": "en"},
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
