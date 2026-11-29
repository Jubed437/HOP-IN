from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator

VALID_VEHICLE_TYPES = {"bike", "auto", "cab_economy", "cab_premium"}


class LocationPoint(BaseModel):
    address: str
    lat: float
    lng: float
    city: Optional[str] = "Bengaluru"


class FareEstimateRequest(BaseModel):
    pickup: LocationPoint
    dropoff: LocationPoint


class VehicleTierEstimate(BaseModel):
    id: str
    title: str
    description: str
    icon: str
    capacity: int
    estimatedTimeMin: int
    basePrice: float
    perKmRate: float
    estimatedFare: float
    distanceKm: float
    tag: Optional[str] = None


class CreateRideRequest(BaseModel):
    pickup_address: str
    pickup_lat: float
    pickup_lng: float
    dropoff_address: str
    dropoff_lat: float
    dropoff_lng: float
    vehicle_type: str

    @field_validator("vehicle_type")
    @classmethod
    def validate_vehicle_type(cls, v: str) -> str:
        if v not in VALID_VEHICLE_TYPES:
            raise ValueError(f"vehicle_type must be one of {VALID_VEHICLE_TYPES}")
        return v


class RideResponse(BaseModel):
    id: str
    ride_code: str
    passenger_id: str
    driver_id: Optional[str] = None
    vehicle_type: str
    status: str
    pickup_address: str
    dropoff_address: str
    distance_km: float
    duration_mins: int
    estimated_fare: float
    final_fare: Optional[float] = None
    payment_status: str
    created_at: datetime
    # otp_code intentionally excluded — only sent to the assigned driver via WebSocket

    model_config = ConfigDict(from_attributes=True)


class RideCompleteRequest(BaseModel):
    otp: str
    actual_distance_km: Optional[float] = None
