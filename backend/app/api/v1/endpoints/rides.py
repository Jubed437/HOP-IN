import math
import random
from datetime import datetime, timezone
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update
from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.ride import Ride, RideDriverDecline, RideStatusHistory
from app.models.driver import Driver
from app.models.notification import ChatMessage
from app.models.user import User, UserProfile
from app.models.review import Review
from app.models.vehicle import Vehicle
from app.schemas.ride import (
    FareEstimateRequest, VehicleTierEstimate,
    CreateRideRequest, RideResponse, RideInteractionResponse,
    RideCounterpartResponse, RideOfferResponse, DriverRideBoardResponse,
    RideChatSendRequest, RideChatMessageResponse, RideStartRequest,
    RideRatingRequest, DriverRadarLocation, RideCancellationRequest
)
from app.services.fare_calculator import (
    calculate_tier_estimates,
    calculate_haversine_distance,
    get_osrm_road_distance,
    CITY_RIDE_CONFIGS,
)
from app.websocket.connection_manager import manager

router = APIRouter()
current_user_dep = get_current_user_dep()
DEV_MOCK_START_PIN = "4829"
MAX_RADAR_PICKUP_DISTANCE_KM = 10.0


def _get_start_pin(ride: Ride) -> str:
    if settings.ENVIRONMENT.lower() == "development":
        return DEV_MOCK_START_PIN
    return ride.otp_code


async def _get_assigned_driver_ride(
    db: AsyncSession, ride_id: str, current_user: dict
) -> Ride:
    driver = await _get_driver_for_user(db, current_user)
    result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride.driver_id != driver.id:
        raise HTTPException(status_code=403, detail="Not authorized for this ride")
    return ride


async def _get_driver_for_user(db: AsyncSession, current_user: dict) -> Driver:
    if current_user.get("role") != "driver":
        raise HTTPException(status_code=403, detail="Only drivers can access ride offers")
    result = await db.execute(select(Driver).where(Driver.user_id == current_user["user_id"]))
    driver = result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=404, detail="Driver record not found")
    return driver


async def _build_interaction_response(
    db: AsyncSession, ride: Ride, current_user: dict
) -> RideInteractionResponse:
    counterpart = None

    if ride.passenger_id == current_user["user_id"]:
        if ride.driver_id:
            result = await db.execute(
                select(Driver, User, UserProfile)
                .join(User, Driver.user_id == User.id)
                .outerjoin(UserProfile, UserProfile.user_id == User.id)
                .where(Driver.id == ride.driver_id)
            )
            row = result.first()
            if not row:
                raise HTTPException(status_code=404, detail="Assigned driver profile not found")
            driver, user, profile = row
            vehicle_result = await db.execute(
                select(Vehicle)
                .where(Vehicle.driver_id == driver.id)
                .order_by(Vehicle.id == driver.active_vehicle_id, Vehicle.is_verified.desc())
                .limit(1)
            )
            vehicle = vehicle_result.scalar_one_or_none()
            counterpart = RideCounterpartResponse(
                id=user.id,
                name=profile.full_name if profile else "Your driver",
                phone=user.phone,
                rating=float(driver.rating),
                total_trips=driver.total_trips,
                avatar_url=profile.avatar_url if profile else None,
                vehicle_model=vehicle.make_model if vehicle else None,
                vehicle_plate=vehicle.plate_number if vehicle else None,
            )
    else:
        driver_result = await db.execute(
            select(Driver).where(Driver.user_id == current_user["user_id"])
        )
        driver = driver_result.scalar_one_or_none()
        if not driver or ride.driver_id != driver.id:
            raise HTTPException(status_code=403, detail="Not authorized to view this ride")
        result = await db.execute(
            select(User, UserProfile)
            .outerjoin(UserProfile, UserProfile.user_id == User.id)
            .where(User.id == ride.passenger_id)
        )
        row = result.first()
        if not row:
            raise HTTPException(status_code=404, detail="Passenger profile not found")
        user, profile = row
        counterpart = RideCounterpartResponse(
            id=user.id,
            name=profile.full_name if profile else "Passenger",
            phone=user.phone,
            rating=float(profile.rating) if profile else 5.0,
            total_trips=profile.total_rides if profile else 0,
            avatar_url=profile.avatar_url if profile else None,
        )

    ride_data = RideResponse.model_validate(ride).model_dump()
    return RideInteractionResponse(**ride_data, counterpart=counterpart)


async def _get_chat_peer(
    db: AsyncSession, ride_id: str, current_user: dict
) -> tuple[Ride, str]:
    result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if not ride.driver_id or ride.status not in {
        "accepted", "driver_arriving", "driver_arrived", "in_progress"
    }:
        raise HTTPException(status_code=409, detail="Chat is available after a driver accepts")

    if ride.passenger_id == current_user["user_id"]:
        driver_result = await db.execute(select(Driver).where(Driver.id == ride.driver_id))
        driver = driver_result.scalar_one_or_none()
        if not driver:
            raise HTTPException(status_code=404, detail="Assigned driver not found")
        return ride, driver.user_id

    driver_result = await db.execute(
        select(Driver).where(Driver.user_id == current_user["user_id"])
    )
    driver = driver_result.scalar_one_or_none()
    if not driver or driver.id != ride.driver_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this ride chat")
    return ride, ride.passenger_id


@router.post("/estimate-fare", response_model=List[VehicleTierEstimate])
async def estimate_fare(payload: FareEstimateRequest):
    """Calculates upfront transparent fare estimates for Bike, Auto, Mini, and Prime Sedan."""
    osrm_distance_km = await get_osrm_road_distance(
        payload.pickup.lat, payload.pickup.lng,
        payload.dropoff.lat, payload.dropoff.lng,
    )
    return calculate_tier_estimates(
        payload.pickup.lat, payload.pickup.lng,
        payload.dropoff.lat, payload.dropoff.lng,
        road_distance_override_km=osrm_distance_km,
    )

@router.post("/request", response_model=RideResponse)
async def create_ride_request(payload: CreateRideRequest, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Creates a ride request for an online driver to accept."""
    estimates = calculate_tier_estimates(
        payload.pickup_lat, payload.pickup_lng,
        payload.dropoff_lat, payload.dropoff_lng,
    )
    tier = next(e for e in estimates if e.id == payload.vehicle_type)

    ride_code = f"GH-{random.randint(10000, 99999)}"
    otp = str(random.randint(1000, 9999))

    ride = Ride(
        ride_code=ride_code,
        passenger_id=current_user["user_id"],
        driver_id=None,
        vehicle_type=payload.vehicle_type,
        status="searching",
        pickup_address=payload.pickup_address,
        pickup_lat=payload.pickup_lat,
        pickup_lng=payload.pickup_lng,
        dropoff_address=payload.dropoff_address,
        dropoff_lat=payload.dropoff_lat,
        dropoff_lng=payload.dropoff_lng,
        distance_km=tier.distanceKm,
        duration_mins=tier.estimatedTimeMin,
        estimated_fare=tier.estimatedFare,
        otp_code=otp,
        payment_status="pending",
    )
    db.add(ride)
    await db.commit()
    await db.refresh(ride)
    offer = RideOfferResponse(
        id=ride.id,
        ride_code=ride.ride_code,
        vehicle_type=ride.vehicle_type,
        pickup_address=ride.pickup_address,
        pickup_lat=float(ride.pickup_lat),
        pickup_lng=float(ride.pickup_lng),
        dropoff_address=ride.dropoff_address,
        distance_km=float(ride.distance_km),
        duration_mins=ride.duration_mins,
        estimated_fare=float(ride.estimated_fare),
        created_at=ride.created_at,
    )
    await manager.broadcast_driver_radar({
        "type": "new_ride_request",
        "offer": offer.model_dump(mode="json"),
    })
    return ride


@router.get("/driver/board", response_model=DriverRideBoardResponse)
async def get_driver_ride_board(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    driver = await _get_driver_for_user(db, current_user)
    active_result = await db.execute(
        select(Ride)
        .where(
            Ride.driver_id == driver.id,
            Ride.status.in_(("accepted", "driver_arriving", "driver_arrived", "in_progress")),
        )
        .order_by(Ride.created_at.desc())
        .limit(1)
    )
    active_ride = active_result.scalar_one_or_none()

    offers = []
    if driver.is_online and not active_ride:
        declined = select(RideDriverDecline.id).where(
            RideDriverDecline.ride_id == Ride.id,
            RideDriverDecline.driver_id == driver.id,
        ).exists()
        offers_query = (
            select(Ride)
            .where(Ride.status == "searching", Ride.driver_id.is_(None), ~declined)
        )
        if driver.current_lat is not None and driver.current_lng is not None:
            driver_lat = float(driver.current_lat)
            driver_lng = float(driver.current_lng)
            latitude_delta = MAX_RADAR_PICKUP_DISTANCE_KM / 111.0
            longitude_delta = MAX_RADAR_PICKUP_DISTANCE_KM / (
                111.0 * max(abs(math.cos(math.radians(driver_lat))), 0.01)
            )
            offers_query = offers_query.where(
                Ride.pickup_lat.between(driver_lat - latitude_delta, driver_lat + latitude_delta),
                Ride.pickup_lng.between(driver_lng - longitude_delta, driver_lng + longitude_delta),
            )
        offers_query = offers_query.order_by(Ride.created_at.desc()).limit(100)
        offers_result = await db.execute(offers_query)
        candidate_rides = offers_result.scalars().all()

        if driver.current_lat is not None and driver.current_lng is not None:
            nearby_offers = []
            for ride in candidate_rides:
                pickup_distance = calculate_haversine_distance(
                    driver_lat,
                    driver_lng,
                    float(ride.pickup_lat),
                    float(ride.pickup_lng),
                )
                if pickup_distance <= MAX_RADAR_PICKUP_DISTANCE_KM:
                    nearby_offers.append((pickup_distance, ride))
            nearby_offers.sort(key=lambda item: item[0])
        else:
            nearby_offers = [(None, ride) for ride in candidate_rides]

        offers = [
            RideOfferResponse(
                id=ride.id,
                ride_code=ride.ride_code,
                vehicle_type=ride.vehicle_type,
                pickup_address=ride.pickup_address,
                pickup_lat=float(ride.pickup_lat),
                pickup_lng=float(ride.pickup_lng),
                pickup_distance_km=pickup_distance,
                dropoff_address=ride.dropoff_address,
                distance_km=float(ride.distance_km),
                duration_mins=ride.duration_mins,
                estimated_fare=float(ride.estimated_fare),
                created_at=ride.created_at,
            )
            for pickup_distance, ride in nearby_offers[:20]
        ]

    interaction = (
        await _build_interaction_response(db, active_ride, current_user)
        if active_ride
        else None
    )
    driver_location = (
        DriverRadarLocation(lat=float(driver.current_lat), lng=float(driver.current_lng))
        if driver.current_lat is not None and driver.current_lng is not None
        else None
    )
    return DriverRideBoardResponse(
        offers=offers,
        active_ride=interaction,
        driver_location=driver_location,
    )


@router.post("/{ride_id}/accept", response_model=RideInteractionResponse)
async def accept_ride(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    if current_user.get("role") != "driver":
        raise HTTPException(status_code=403, detail="Only drivers can access ride offers")
    locked_driver_result = await db.execute(
        select(Driver)
        .where(Driver.user_id == current_user["user_id"])
        .with_for_update()
    )
    driver = locked_driver_result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=404, detail="Driver record not found")
    if not driver.is_online:
        raise HTTPException(status_code=409, detail="Go online before accepting a ride")

    active_result = await db.execute(
        select(Ride.id)
        .where(
            Ride.driver_id == driver.id,
            Ride.status.in_(("accepted", "driver_arriving", "driver_arrived", "in_progress")),
        )
        .limit(1)
    )
    if active_result.scalar_one_or_none() is not None:
        raise HTTPException(
            status_code=409,
            detail="Complete your current ride before accepting another",
        )

    result = await db.execute(
        update(Ride)
        .where(
            Ride.id == ride_id,
            Ride.status == "searching",
            Ride.driver_id.is_(None),
        )
        .values(driver_id=driver.id, status="accepted")
    )
    if result.rowcount != 1:
        existing = await db.execute(select(Ride.id).where(Ride.id == ride_id))
        if existing.scalar_one_or_none() is None:
            raise HTTPException(status_code=404, detail="Ride request not found")
        raise HTTPException(status_code=409, detail="This ride has already been accepted")

    await db.commit()
    ride_result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = ride_result.scalar_one()
    interaction = await _build_interaction_response(db, ride, current_user)
    await manager.broadcast_ride_update(ride_id, {"type": "ride_accepted"})
    await manager.broadcast_driver_radar({"type": "ride_taken", "ride_id": ride_id})
    return interaction


@router.post("/{ride_id}/arrive")
async def arrive_at_pickup(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride = await _get_assigned_driver_ride(db, ride_id, current_user)
    if ride.status != "accepted":
        raise HTTPException(status_code=409, detail="Ride is not on the way to pickup")
    ride.status = "driver_arrived"
    await db.commit()
    await manager.broadcast_ride_update(
        ride_id, {"type": "ride_status", "status": "driver_arrived"}
    )
    return {"status": ride.status}


@router.get("/{ride_id}/start-pin")
async def get_passenger_start_pin(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    if ride.passenger_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Only the passenger can view this PIN")
    if ride.status not in {"driver_arrived", "in_progress"}:
        raise HTTPException(status_code=409, detail="The driver has not arrived yet")
    return {"pin": _get_start_pin(ride)}


@router.post("/{ride_id}/start")
async def start_ride(
    ride_id: str,
    payload: RideStartRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride = await _get_assigned_driver_ride(db, ride_id, current_user)
    if ride.status != "driver_arrived":
        raise HTTPException(status_code=409, detail="Driver must arrive before starting the ride")
    if payload.otp != _get_start_pin(ride):
        raise HTTPException(status_code=400, detail="Invalid start PIN")
    ride.status = "in_progress"
    ride.started_at = datetime.now(timezone.utc)
    await db.commit()
    await manager.broadcast_ride_update(
        ride_id, {"type": "ride_status", "status": "in_progress"}
    )
    return {"status": ride.status}


@router.post("/{ride_id}/decline")
async def decline_ride(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    driver = await _get_driver_for_user(db, current_user)
    ride_result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = ride_result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride request not found")
    if ride.status != "searching" or ride.driver_id is not None:
        raise HTTPException(status_code=409, detail="This ride is no longer available")

    existing = await db.execute(
        select(RideDriverDecline).where(
            RideDriverDecline.ride_id == ride_id,
            RideDriverDecline.driver_id == driver.id,
        )
    )
    if existing.scalar_one_or_none() is None:
        db.add(RideDriverDecline(ride_id=ride_id, driver_id=driver.id))
        await db.commit()
    return {"status": "declined", "ride_id": ride_id}


@router.get("/{ride_id}", response_model=RideInteractionResponse)
async def get_ride(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    result = await db.execute(select(Ride).where(Ride.id == ride_id))
    ride = result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    return await _build_interaction_response(db, ride, current_user)


@router.get("/{ride_id}/messages", response_model=List[RideChatMessageResponse])
async def get_ride_messages(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    await _get_chat_peer(db, ride_id, current_user)
    result = await db.execute(
        select(ChatMessage)
        .where(ChatMessage.context_type == "ride", ChatMessage.context_id == ride_id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .limit(100)
    )
    return result.scalars().all()


@router.post("/{ride_id}/messages", response_model=RideChatMessageResponse)
async def send_ride_message(
    ride_id: str,
    payload: RideChatSendRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride, receiver_id = await _get_chat_peer(db, ride_id, current_user)
    message = ChatMessage(
        context_type="ride",
        context_id=ride_id,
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
    await manager.broadcast_ride_update(
        ride.id,
        {"type": "new_message", "message": message_data},
    )
    return message

@router.post("/{ride_id}/cancel")
async def cancel_ride(
    ride_id: str,
    payload: RideCancellationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    """Allows the passenger or assigned driver to cancel before a trip starts."""
    stmt = select(Ride).where(Ride.id == ride_id).with_for_update()
    result = await db.execute(stmt)
    ride = result.scalar_one_or_none()
    if not ride:
        raise HTTPException(status_code=404, detail="Ride not found")
    is_passenger = (
        current_user.get("role") == "passenger"
        and ride.passenger_id == current_user["user_id"]
    )
    is_assigned_driver = False
    if current_user.get("role") == "driver" and ride.driver_id is not None:
        assigned_driver_result = await db.execute(
            select(Driver.id).where(
                Driver.id == ride.driver_id,
                Driver.user_id == current_user["user_id"],
            )
        )
        is_assigned_driver = assigned_driver_result.scalar_one_or_none() is not None
    if not is_passenger and not is_assigned_driver:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this ride")
    if ride.status not in {
        "requested",
        "searching",
        "accepted",
        "driver_arriving",
        "driver_arrived",
    }:
        raise HTTPException(status_code=400, detail="Ride cannot be cancelled in its current state")

    ride.status = "cancelled"
    ride.cancelled_reason = payload.reason
    db.add(
        RideStatusHistory(
            ride_id=ride.id,
            status="cancelled",
            notes=f"Cancelled by {'driver' if is_assigned_driver else 'passenger'}: {payload.reason}",
        )
    )
    await db.commit()
    cancellation_event = {
        "type": "ride_cancelled",
        "ride_id": ride_id,
        "reason": payload.reason,
    }
    await manager.broadcast_ride_update(ride_id, cancellation_event)
    if is_assigned_driver and ride.driver_id:
        await manager.notify_driver_new_request(ride.driver_id, cancellation_event)
    else:
        await manager.broadcast_driver_radar(cancellation_event)
    return {"status": "cancelled", "ride_id": ride_id}

@router.post("/{ride_id}/complete")
async def complete_ride(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride = await _get_assigned_driver_ride(db, ride_id, current_user)
    if ride.status != "in_progress":
        raise HTTPException(status_code=409, detail="Ride must be in progress before completion")
    ride.status = "completed"
    ride.final_fare = ride.estimated_fare
    ride.completed_at = datetime.now(timezone.utc)
    await db.commit()
    await manager.broadcast_ride_update(
        ride_id, {"type": "ride_status", "status": "completed"}
    )
    return {
        "status": "completed",
        "final_fare": float(ride.final_fare),
        "payment_status": ride.payment_status,
    }


@router.post("/{ride_id}/collect-payment")
async def collect_ride_payment(
    ride_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride = await _get_assigned_driver_ride(db, ride_id, current_user)
    if ride.status != "completed":
        raise HTTPException(status_code=409, detail="Complete the ride before collecting payment")
    ride.payment_status = "paid"
    await db.commit()
    return {"status": "paid", "amount": float(ride.final_fare or ride.estimated_fare)}


@router.post("/{ride_id}/review")
async def rate_passenger(
    ride_id: str,
    payload: RideRatingRequest,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(current_user_dep),
):
    ride = await _get_assigned_driver_ride(db, ride_id, current_user)
    if ride.status != "completed":
        raise HTTPException(status_code=409, detail="Only completed rides can be rated")
    existing_result = await db.execute(
        select(Review).where(
            Review.ride_id == ride_id,
            Review.reviewer_id == current_user["user_id"],
        )
    )
    review = existing_result.scalar_one_or_none()
    if review:
        review.rating = payload.rating
    else:
        db.add(
            Review(
                ride_id=ride_id,
                reviewer_id=current_user["user_id"],
                reviewee_id=ride.passenger_id,
                rating=payload.rating,
            )
        )
    await db.commit()
    return {"status": "rated", "rating": payload.rating}
