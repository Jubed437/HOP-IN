import uuid
from datetime import datetime, timezone
from typing import Optional, List
from sqlalchemy import String, Numeric, Integer, ForeignKey, Text, DateTime, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import TimestampMixin

class Ride(Base, TimestampMixin):
    __tablename__ = "rides"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    ride_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    passenger_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    driver_id: Mapped[Optional[str]] = mapped_column(String(36), ForeignKey("drivers.id"), nullable=True)
    vehicle_type: Mapped[str] = mapped_column(String(30), nullable=False)  # bike, auto, cab_economy, cab_premium
    status: Mapped[str] = mapped_column(String(30), default="requested", index=True, nullable=False)
    # requested, searching, accepted, driver_arriving, driver_arrived, in_progress, completed, cancelled

    pickup_address: Mapped[str] = mapped_column(Text, nullable=False)
    pickup_lat: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    pickup_lng: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    dropoff_address: Mapped[str] = mapped_column(Text, nullable=False)
    dropoff_lat: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)
    dropoff_lng: Mapped[float] = mapped_column(Numeric(10, 7), nullable=False)

    distance_km: Mapped[float] = mapped_column(Numeric(6, 2), default=0.0, nullable=False)
    duration_mins: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_fare: Mapped[float] = mapped_column(Numeric(8, 2), nullable=False)
    final_fare: Mapped[Optional[float]] = mapped_column(Numeric(8, 2), nullable=True)
    otp_code: Mapped[str] = mapped_column(String(4), nullable=False)
    payment_status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending, paid, refunded
    cancelled_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    history: Mapped[List["RideStatusHistory"]] = relationship("RideStatusHistory", back_populates="ride", cascade="all, delete-orphan")

class RideStatusHistory(Base):
    __tablename__ = "ride_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    ride_id: Mapped[str] = mapped_column(String(36), ForeignKey("rides.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    ride: Mapped["Ride"] = relationship("Ride", back_populates="history")


class RideDriverDecline(Base):
    __tablename__ = "ride_driver_declines"
    __table_args__ = (UniqueConstraint("ride_id", "driver_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    ride_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("rides.id", ondelete="CASCADE"), nullable=False, index=True
    )
    driver_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("drivers.id", ondelete="CASCADE"), nullable=False, index=True
    )
