import math
from typing import Any, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, status

from app.core.config import settings
from app.core.security import get_current_user_dep
from app.schemas.location import GeocodeRequest, GeocodeResponse

router = APIRouter()
current_user_dep = get_current_user_dep()
GOOGLE_GEOCODING_URL = "https://maps.googleapis.com/maps/api/geocode/json"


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


@router.post("/geocode", response_model=GeocodeResponse)
async def geocode_address(
    payload: GeocodeRequest,
    _current_user: dict = Depends(current_user_dep),
):
    api_key = settings.GOOGLE_MAPS_API_KEY.get_secret_value()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Maps geocoding is not configured on the server.",
        )

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            response = await client.get(
                GOOGLE_GEOCODING_URL,
                params={"address": payload.address, "key": api_key},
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
    if (
        isinstance(latitude, bool)
        or not isinstance(latitude, (int, float))
        or not math.isfinite(latitude)
        or isinstance(longitude, bool)
        or not isinstance(longitude, (int, float))
        or not math.isfinite(longitude)
        or not isinstance(formatted_address, str)
        or not formatted_address
    ):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Google Maps returned incomplete location data.",
        )

    return GeocodeResponse(
        address=formatted_address,
        lat=latitude,
        lng=longitude,
        city=_city_from_components(result.get("address_components")),
    )
