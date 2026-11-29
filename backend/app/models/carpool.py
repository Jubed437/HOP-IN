import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import String, Boolean, Numeric, Integer, ForeignKey, Text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import TimestampMixin

class CarpoolRide(Base, TimestampMixin):
    __tablename__ = "carpool_rides"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    driver_id: Mapped[str] = mapped_column(String(36), ForeignKey("drivers.id"), nullable=False)
    vehicle_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("vehicles.id"), nullable=True)

    origin_city: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    origin_address: Mapped[str] = mapped_column(Text, nullable=False)
    origin_lat: Mapped[Optional[float]] = mapped_column(Numeric(10, 7), nullable=True)
    origin_lng: Mapped[Optional[float]] = mapped_column(Numeric(10, 7), nullable=True)

    destination_city: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    destination_address: Mapped[str] = mapped_column(Text, nullable=False)
    destination_lat: Mapped[Optional[float]] = mapped_column(Numeric(10, 7), nullable=True)
    destination_lng: Mapped[Optional[float]] = mapped_column(Numeric(10, 7), nullable=True)

    departure_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)
    estimated_arrival: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    total_seats: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    available_seats: Mapped[int] = mapped_column(Integer, default=3, nullable=False)  # Atomic safety constraint
    price_per_seat: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    instant_booking: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    amenities: Mapped[str] = mapped_column(String(255), default="ac,music,luggage", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="published", nullable=False)  # published, in_transit, completed, cancelled

    bookings: Mapped[List["CarpoolBooking"]] = relationship("CarpoolBooking", back_populates="carpool_ride", cascade="all, delete-orphan")

class CarpoolBooking(Base, TimestampMixin):
    __tablename__ = "carpool_bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    carpool_ride_id: Mapped[str] = mapped_column(String(36), ForeignKey("carpool_rides.id", ondelete="CASCADE"), nullable=False)
    passenger_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    seats_booked: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    total_price: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    booking_status: Mapped[str] = mapped_column(String(20), default="confirmed", nullable=False)  # confirmed, cancelled, completed

    carpool_ride: Mapped["CarpoolRide"] = relationship("CarpoolRide", back_populates="bookings")
