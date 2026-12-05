from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.carpool import CarpoolRide, CarpoolBooking
from app.models.driver import Driver
from app.models.user import User, UserProfile
from app.models.vehicle import Vehicle
from app.schemas.carpool import (
    CarpoolCreate, CarpoolResponse,
    CarpoolBookingCreate, CarpoolBookingResponse, DriverCarpoolResponse
)

router = APIRouter()
current_user_dep = get_current_user_dep()

@router.get("/search", response_model=List[CarpoolResponse])
async def search_carpools(
    from_city: Optional[str] = Query(None),
    to_city: Optional[str] = Query(None),
    seats: int = Query(1),
    instant_only: bool = Query(False),
    db: AsyncSession = Depends(get_db)
):
    """Searches published highway carpools with seat and route filtering."""
    stmt = select(CarpoolRide, Driver, UserProfile, Vehicle).join(
        Driver, CarpoolRide.driver_id == Driver.id
    ).outerjoin(
        UserProfile, Driver.user_id == UserProfile.user_id
    ).outerjoin(
        Vehicle, CarpoolRide.vehicle_id == Vehicle.id
    ).where(
        CarpoolRide.status == "published",
        CarpoolRide.available_seats >= seats,
    )
    if from_city:
        stmt = stmt.where(CarpoolRide.origin_city.ilike(f"%{from_city}%"))
    if to_city:
        stmt = stmt.where(CarpoolRide.destination_city.ilike(f"%{to_city}%"))
    if instant_only:
        stmt = stmt.where(CarpoolRide.instant_booking == True)

    stmt = stmt.order_by(CarpoolRide.departure_time.asc())
    result = await db.execute(stmt)
    rides = result.all()
    return [
        {
            **CarpoolResponse.model_validate(carpool).model_dump(),
            "driver_name": profile.full_name if profile else None,
            "driver_avatar": profile.avatar_url if profile else None,
            "driver_rating": float(driver.rating),
            "driver_total_rides": driver.total_trips,
            "driver_verification_status": driver.verification_status,
            "car_model": vehicle.make_model if vehicle else None,
            "car_plate_number": vehicle.plate_number if vehicle else None,
        }
        for carpool, driver, profile, vehicle in rides
    ]

@router.get("/mine", response_model=List[DriverCarpoolResponse])
async def list_driver_carpools(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    """Returns this driver's published intercity rides and passenger bookings."""
    driver_result = await db.execute(
        select(Driver).where(Driver.user_id == current_user["user_id"])
    )
    driver = driver_result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=403, detail="Only drivers can view their intercity rides")

    ride_result = await db.execute(
        select(CarpoolRide)
        .where(CarpoolRide.driver_id == driver.id)
        .order_by(CarpoolRide.departure_time.asc())
    )
    rides = ride_result.scalars().all()
    if not rides:
        return []

    bookings_result = await db.execute(
        select(CarpoolBooking, User, UserProfile)
        .join(User, CarpoolBooking.passenger_id == User.id)
        .outerjoin(UserProfile, User.id == UserProfile.user_id)
        .where(CarpoolBooking.carpool_ride_id.in_([ride.id for ride in rides]))
        .order_by(CarpoolBooking.created_at.desc())
    )
    bookings_by_ride: dict[str, list[dict]] = {}
    for booking, passenger, profile in bookings_result.all():
        bookings_by_ride.setdefault(booking.carpool_ride_id, []).append(
            {
                **CarpoolBookingResponse.model_validate(booking).model_dump(),
                "passenger_name": (
                    profile.full_name if profile else passenger.phone or "Passenger"
                ),
            }
        )

    return [
        {
            **CarpoolResponse.model_validate(ride).model_dump(),
            "bookings": bookings_by_ride.get(ride.id, []),
        }
        for ride in rides
    ]

@router.post("/publish", response_model=CarpoolResponse)
async def publish_carpool(payload: CarpoolCreate, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Allows verified driver to publish empty seats on interstate route."""
    stmt = select(Driver).where(Driver.user_id == current_user["user_id"])
    result = await db.execute(stmt)
    driver = result.scalar_one_or_none()
    if not driver or driver.verification_status != "approved":
        raise HTTPException(status_code=403, detail="Only approved drivers can publish carpool rides")

    carpool = CarpoolRide(
        driver_id=driver.id,
        origin_city=payload.origin_city,
        origin_address=payload.origin_address,
        destination_city=payload.destination_city,
        destination_address=payload.destination_address,
        departure_time=payload.departure_time,
        total_seats=payload.total_seats,
        available_seats=payload.total_seats,
        price_per_seat=payload.price_per_seat,
        instant_booking=payload.instant_booking,
        amenities=payload.amenities,
        status="published",
    )
    db.add(carpool)
    await db.commit()
    await db.refresh(carpool)
    return CarpoolResponse.model_validate(carpool)

@router.post("/{carpool_id}/book", response_model=CarpoolBookingResponse)
async def book_carpool_seat(carpool_id: str, payload: CarpoolBookingCreate, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Atomically books carpool seat(s), locking row to prevent overbooking."""
    stmt = select(CarpoolRide).where(CarpoolRide.id == carpool_id).with_for_update()
    result = await db.execute(stmt)
    carpool = result.scalar_one_or_none()

    if not carpool:
        raise HTTPException(status_code=404, detail="Carpool ride not found")
    if carpool.available_seats < payload.seats_count:
        raise HTTPException(status_code=400, detail="Not enough seats available")

    carpool.available_seats -= payload.seats_count

    total_price = float(carpool.price_per_seat * payload.seats_count)
    booking = CarpoolBooking(
        carpool_ride_id=carpool.id,
        passenger_id=current_user["user_id"],
        seats_booked=payload.seats_count,
        total_price=total_price,
        booking_status="confirmed",
    )
    db.add(booking)
    await db.commit()
    await db.refresh(booking)
    return booking
