from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator

VALID_VEHICLE_TYPES = {"bike", "auto", "cab_economy", "cab_premium"}


class LocationPoint(BaseModel):
    address: str
    lat: float
    lng: float
    city: Optional[str] = None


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
    pickup_lat: Optional[float] = None
    pickup_lng: Optional[float] = None
    dropoff_address: str
    dropoff_lat: Optional[float] = None
    dropoff_lng: Optional[float] = None
    distance_km: float
    duration_mins: int
    estimated_fare: float
    final_fare: Optional[float] = None
    payment_status: str
    created_at: datetime
    # otp_code intentionally excluded — only sent to the assigned driver via WebSocket

    model_config = ConfigDict(from_attributes=True)


class RideCounterpartResponse(BaseModel):
    id: str
    name: str
    phone: Optional[str] = None
    rating: float
    total_trips: int
    avatar_url: Optional[str] = None
    vehicle_model: Optional[str] = None
    vehicle_plate: Optional[str] = None


class RideInteractionResponse(RideResponse):
    counterpart: Optional[RideCounterpartResponse] = None


class RideOfferResponse(BaseModel):
    id: str
    ride_code: str
    vehicle_type: str
    pickup_address: str
    pickup_lat: float
    pickup_lng: float
    pickup_distance_km: Optional[float] = None
    dropoff_address: str
    distance_km: float
    duration_mins: int
    estimated_fare: float
    created_at: datetime


class DriverRadarLocation(BaseModel):
    lat: float
    lng: float


class DriverRideBoardResponse(BaseModel):
    offers: List[RideOfferResponse]
    active_ride: Optional[RideInteractionResponse] = None
    driver_location: Optional[DriverRadarLocation] = None


class RideChatSendRequest(BaseModel):
    message_text: str

    @field_validator("message_text")
    @classmethod
    def validate_message_text(cls, value: str) -> str:
        message = value.strip()
        if not message or len(message) > 1000:
            raise ValueError("message_text must contain 1 to 1000 characters")
        return message


class RideChatMessageResponse(BaseModel):
    id: str
    sender_id: str
    message_text: str
    created_at: datetime


class RideStartRequest(BaseModel):
    otp: str

    @field_validator("otp")
    @classmethod
    def validate_otp(cls, value: str) -> str:
        if len(value) != 4 or not value.isdigit():
            raise ValueError("otp must be a 4-digit PIN")
        return value


class RideRatingRequest(BaseModel):
    rating: int

    @field_validator("rating")
    @classmethod
    def validate_rating(cls, value: int) -> int:
        if value < 1 or value > 5:
            raise ValueError("rating must be between 1 and 5")
        return value


class RideCancellationRequest(BaseModel):
    reason: str

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, value: str) -> str:
        reason = value.strip()
        if not reason or len(reason) > 500:
            raise ValueError("reason must contain 1 to 500 characters")
        return reason
