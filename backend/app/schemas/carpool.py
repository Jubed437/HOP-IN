from typing import Optional, List
from datetime import datetime, timezone
from pydantic import BaseModel, ConfigDict, Field, field_validator


class CarpoolCreate(BaseModel):
    origin_city: str
    origin_address: str
    origin_lat: Optional[float] = None
    origin_lng: Optional[float] = None
    destination_city: str
    destination_address: str
    destination_lat: Optional[float] = None
    destination_lng: Optional[float] = None
    departure_time: datetime
    total_seats: int = 3
    price_per_seat: float
    instant_booking: bool = True
    amenities: str = ""

    @field_validator("total_seats")
    @classmethod
    def validate_seats(cls, v: int) -> int:
        if v < 1 or v > 6:
            raise ValueError("total_seats must be between 1 and 6")
        return v

    @field_validator("price_per_seat")
    @classmethod
    def validate_price(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("price_per_seat must be greater than 0")
        return v

    @field_validator("departure_time")
    @classmethod
    def validate_departure(cls, v: datetime) -> datetime:
        if v.tzinfo is None:
            v = v.replace(tzinfo=timezone.utc)
        if v <= datetime.now(timezone.utc):
            raise ValueError("departure_time must be in the future")
        return v

class CarpoolResponse(BaseModel):
    id: str
    driver_id: str
    driver_name: Optional[str] = None
    driver_avatar: Optional[str] = None
    driver_rating: Optional[float] = None
    driver_total_rides: Optional[int] = None
    driver_verification_status: Optional[str] = None
    car_model: Optional[str] = None
    car_plate_number: Optional[str] = None
    origin_city: str
    origin_address: str
    destination_city: str
    destination_address: str
    departure_time: datetime
    estimated_arrival: Optional[datetime] = None
    available_seats: int
    total_seats: int
    price_per_seat: float
    instant_booking: bool
    amenities: List[str] = []
    status: str

    @field_validator("amenities", mode="before")
    def parse_amenities(cls, v):
        if isinstance(v, str):
            return [x.strip() for x in v.split(",") if x.strip()]
        return v or []

    model_config = ConfigDict(from_attributes=True)

class CarpoolBookingCreate(BaseModel):
    seats_count: int = 1

    @field_validator("seats_count")
    @classmethod
    def validate_seats_count(cls, value: int) -> int:
        if value < 1 or value > 6:
            raise ValueError("seats_count must be between 1 and 6")
        return value

class CarpoolBookingResponse(BaseModel):
    id: str
    carpool_ride_id: str
    passenger_id: str
    seats_booked: int
    total_price: float
    booking_status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DriverCarpoolBookingResponse(CarpoolBookingResponse):
    passenger_name: Optional[str] = None
    passenger_phone: Optional[str] = None
    passenger_avatar: Optional[str] = None
    passenger_rating: Optional[float] = None
    passenger_total_rides: Optional[int] = None


class DriverCarpoolResponse(CarpoolResponse):
    bookings: List[DriverCarpoolBookingResponse] = Field(default_factory=list)


class PassengerCarpoolRideResponse(CarpoolResponse):
    status: str


class PassengerCarpoolBookingResponse(CarpoolBookingResponse):
    ride: PassengerCarpoolRideResponse
    driver_phone: Optional[str] = None


class CarpoolNotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    type: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
