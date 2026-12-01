from typing import List, Optional
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.carpool import CarpoolRide, CarpoolBooking
from app.models.driver import Driver
from app.models.notification import ChatMessage, Notification
from app.models.user import User, UserProfile
from app.models.vehicle import Vehicle
from app.schemas.carpool import (
    CarpoolCreate, CarpoolResponse,
    CarpoolBookingCreate, CarpoolBookingResponse, DriverCarpoolResponse,
    PassengerCarpoolBookingResponse, CarpoolNotificationResponse,
)
from app.schemas.ride import RideChatMessageResponse, RideChatSendRequest
from app.websocket.connection_manager import manager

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
                "passenger_phone": passenger.phone,
                "passenger_avatar": profile.avatar_url if profile else None,
                "passenger_rating": float(profile.rating) if profile else None,
                "passenger_total_rides": profile.total_rides if profile else None,
            }
        )

    return [
        {
            **CarpoolResponse.model_validate(ride).model_dump(),
            "bookings": bookings_by_ride.get(ride.id, []),
        }
        for ride in rides
    ]

@router.get(
    "/bookings/mine",
    response_model=List[PassengerCarpoolBookingResponse],
)
async def list_passenger_carpool_bookings(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    """Returns the passenger's confirmed intercity bookings with driver details."""
    if current_user.get("role") != "passenger":
        raise HTTPException(status_code=403, detail="Only passengers can view their bookings")

    result = await db.execute(
        select(CarpoolBooking, CarpoolRide, Driver, User, UserProfile, Vehicle)
        .join(CarpoolRide, CarpoolBooking.carpool_ride_id == CarpoolRide.id)
        .join(Driver, CarpoolRide.driver_id == Driver.id)
        .join(User, Driver.user_id == User.id)
        .outerjoin(UserProfile, User.id == UserProfile.user_id)
        .outerjoin(Vehicle, Driver.id == Vehicle.driver_id)
        .where(
            CarpoolBooking.passenger_id == current_user["user_id"],
            CarpoolBooking.booking_status == "confirmed",
        )
        .order_by(CarpoolBooking.created_at.desc())
    )
    bookings = []
    for booking, ride, driver, driver_user, profile, vehicle in result.all():
        ride_data = CarpoolResponse.model_validate(ride).model_dump()
        ride_data.update(
            {
                "driver_name": profile.full_name if profile else None,
                "driver_avatar": profile.avatar_url if profile else None,
                "driver_rating": float(driver.rating),
                "driver_total_rides": driver.total_trips,
                "driver_verification_status": driver.verification_status,
                "car_model": vehicle.make_model if vehicle else None,
                "car_plate_number": vehicle.plate_number if vehicle else None,
                "status": ride.status,
            }
        )
        bookings.append(
            {
                **CarpoolBookingResponse.model_validate(booking).model_dump(),
                "ride": ride_data,
                "driver_phone": driver_user.phone,
            }
        )
    return bookings

@router.get("/notifications", response_model=List[CarpoolNotificationResponse])
async def list_carpool_notifications(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    if current_user.get("role") != "driver":
        raise HTTPException(status_code=403, detail="Only drivers can view carpool notifications")
    result = await db.execute(
        select(Notification)
        .where(
            Notification.user_id == current_user["user_id"],
            Notification.type == "carpool_booking",
            Notification.is_read.is_(False),
        )
        .order_by(Notification.created_at.desc())
        .limit(10)
    )
    return result.scalars().all()

@router.post("/notifications/{notification_id}/read")
async def mark_carpool_notification_read(
    notification_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == current_user["user_id"],
            Notification.type == "carpool_booking",
        )
    )
    notification = result.scalar_one_or_none()
    if not notification:
        raise HTTPException(status_code=404, detail="Carpool notification not found")
    notification.is_read = True
    await db.commit()
    return {"status": "read", "notification_id": notification.id}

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

async def _get_carpool_booking_peer(
    booking_id: str,
    db: AsyncSession,
    current_user: dict,
) -> tuple[CarpoolBooking, CarpoolRide, str]:
    result = await db.execute(
        select(CarpoolBooking, CarpoolRide)
        .join(CarpoolRide, CarpoolBooking.carpool_ride_id == CarpoolRide.id)
        .where(CarpoolBooking.id == booking_id)
    )
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="Carpool booking not found")
    booking, carpool = row

    if (
        current_user.get("role") == "passenger"
        and booking.passenger_id == current_user["user_id"]
    ):
        driver_result = await db.execute(
            select(Driver.user_id).where(Driver.id == carpool.driver_id)
        )
        peer_id = driver_result.scalar_one_or_none()
        if peer_id:
            return booking, carpool, peer_id
    elif current_user.get("role") == "driver":
        driver_result = await db.execute(
            select(Driver.id).where(
                Driver.id == carpool.driver_id,
                Driver.user_id == current_user["user_id"],
            )
        )
        if driver_result.scalar_one_or_none() is not None:
            return booking, carpool, booking.passenger_id

    raise HTTPException(status_code=403, detail="Not authorized for this carpool booking")

@router.get("/bookings/{booking_id}/messages", response_model=List[RideChatMessageResponse])
async def get_carpool_booking_messages(
    booking_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    await _get_carpool_booking_peer(booking_id, db, current_user)
    result = await db.execute(
        select(ChatMessage)
        .where(
            ChatMessage.context_type == "carpool",
            ChatMessage.context_id == booking_id,
        )
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .limit(100)
    )
    return result.scalars().all()

@router.post(
    "/bookings/{booking_id}/messages",
    response_model=RideChatMessageResponse,
)
async def send_carpool_booking_message(
    booking_id: str,
    payload: RideChatSendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    _, _, receiver_id = await _get_carpool_booking_peer(booking_id, db, current_user)
    message = ChatMessage(
        context_type="carpool",
        context_id=booking_id,
        sender_id=current_user["user_id"],
        receiver_id=receiver_id,
        message_text=payload.message_text,
    )
    db.add(message)
    await db.commit()
    await db.refresh(message)
    message_data = RideChatMessageResponse.model_validate(
        message, from_attributes=True
    ).model_dump(mode="json")
    await manager.broadcast_carpool_booking(
        booking_id,
        {"type": "new_message", "message": message_data},
    )
    return message

@router.post("/{carpool_id}/book", response_model=CarpoolBookingResponse)
async def book_carpool_seat(carpool_id: str, payload: CarpoolBookingCreate, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Atomically books carpool seat(s), locking row to prevent overbooking."""
    if current_user.get("role") != "passenger":
        raise HTTPException(status_code=403, detail="Only passengers can book carpool seats")
    stmt = select(CarpoolRide).where(CarpoolRide.id == carpool_id).with_for_update()
    result = await db.execute(stmt)
    carpool = result.scalar_one_or_none()

    if not carpool:
        raise HTTPException(status_code=404, detail="Carpool ride not found")
    existing_booking_result = await db.execute(
        select(CarpoolBooking.id).where(
            CarpoolBooking.carpool_ride_id == carpool.id,
            CarpoolBooking.passenger_id == current_user["user_id"],
            CarpoolBooking.booking_status == "confirmed",
        )
    )
    if existing_booking_result.scalar_one_or_none() is not None:
        raise HTTPException(status_code=409, detail="You already have a confirmed booking for this trip")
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
    driver_result = await db.execute(
        select(Driver).where(Driver.id == carpool.driver_id)
    )
    driver = driver_result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=404, detail="Carpool driver not found")
    passenger_result = await db.execute(
        select(User, UserProfile)
        .outerjoin(UserProfile, User.id == UserProfile.user_id)
        .where(User.id == current_user["user_id"])
    )
    passenger_row = passenger_result.first()
    passenger_user, passenger_profile = passenger_row if passenger_row else (None, None)
    passenger_name = (
        passenger_profile.full_name
        if passenger_profile
        else passenger_user.phone if passenger_user else "A passenger"
    )
    notification = Notification(
        user_id=driver.user_id,
        title="New intercity booking",
        message=(
            f"{passenger_name} booked {payload.seats_count} "
            f"{'seat' if payload.seats_count == 1 else 'seats'} for "
            f"{carpool.origin_city} → {carpool.destination_city}."
        ),
        type="carpool_booking",
    )
    db.add(notification)
    await db.commit()
    await db.refresh(booking)
    await db.refresh(notification)
    notification_data = CarpoolNotificationResponse.model_validate(
        notification, from_attributes=True
    ).model_dump(mode="json")
    await manager.notify_carpool_driver(
        driver.id,
        {
            "type": "carpool_booking",
            "notification": notification_data,
            "booking_id": booking.id,
            "carpool_id": carpool.id,
        },
    )
    return booking
