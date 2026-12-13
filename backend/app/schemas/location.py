from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field, StringConstraints


class GeocodeRequest(BaseModel):
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=512)]


class GeocodeResponse(BaseModel):
    address: str
    lat: float
    lng: float
    city: Optional[str] = None
    postal_code: Optional[str] = None


class LatLngPoint(BaseModel):
    lat: float = Field(..., ge=-90, le=90)
    lng: float = Field(..., ge=-180, le=180)


class DirectionsRequest(BaseModel):
    origin: LatLngPoint
    destination: LatLngPoint
    mode: Literal["driving", "bike", "auto"] = "driving"


class DirectionStep(BaseModel):
    instruction: str
    distance_m: float
    duration_s: float
    maneuver_type: Optional[str] = None


class DirectionsResponse(BaseModel):
    distance_km: float
    duration_min: int
    polyline: list[list[float]]
    steps: list[DirectionStep]
    provider: str
