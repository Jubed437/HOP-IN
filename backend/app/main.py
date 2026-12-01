from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import math
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from app.core.config import settings
from app.core.database import async_engine, sync_engine, AsyncSessionLocal, Base
from app.core.security import decode_token
from app.api.v1.router import api_router
from app.websocket.connection_manager import manager
from jose import JWTError
from app.models import (
    User, UserProfile, Address, Driver, DriverDocument,
    Vehicle, Ride, RideStatusHistory, CarpoolRide, CarpoolBooking,
    Wallet, WalletTransaction, DriverPayout, Review, Notification
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    """FastAPI modern lifespan handler: ensures DB schema readiness."""
    Base.metadata.create_all(bind=sync_engine)
    yield
    await async_engine.dispose()

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_origin_regex=(
        r"^https?://(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
        r"192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(:\d+)?$"
        if settings.DEBUG
        else None
    ),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount REST API
app.include_router(api_router, prefix=settings.API_V1_STR)

# Real-time WebSockets
async def _authenticate_websocket(websocket: WebSocket):
    protocols = websocket.scope.get("subprotocols", [])
    if len(protocols) != 2 or protocols[0] != "gohop-auth":
        await websocket.close(code=1008, reason="Authentication required")
        return None
    try:
        payload = decode_token(protocols[1])
    except JWTError:
        await websocket.close(code=1008, reason="Invalid or expired token")
        return None
    user_id = payload.get("sub")
    role = payload.get("role")
    if payload.get("type") != "access" or not user_id or not role:
        await websocket.close(code=1008, reason="Invalid access token")
        return None
    return {"user_id": user_id, "role": role}


@app.websocket("/ws/rides/{ride_id}")
async def websocket_ride_tracking(websocket: WebSocket, ride_id: str):
    """Authenticated ride status and chat notification channel."""
    identity = await _authenticate_websocket(websocket)
    if not identity:
        return

    async with AsyncSessionLocal() as db:
        ride = await db.get(Ride, ride_id)
        if not ride:
            await websocket.close(code=1008, reason="Ride not found")
            return
        authorized = identity["role"] == "passenger" and ride.passenger_id == identity["user_id"]
        if identity["role"] == "driver" and ride.driver_id:
            result = await db.execute(
                select(Driver).where(
                    Driver.id == ride.driver_id,
                    Driver.user_id == identity["user_id"],
                )
            )
            authorized = result.scalar_one_or_none() is not None
        if not authorized:
            await websocket.close(code=1008, reason="Not authorized for this ride")
            return

    await manager.connect_ride(ride_id, websocket)
    try:
        async with AsyncSessionLocal() as db:
            latest_ride = await db.get(Ride, ride_id)
            await websocket.send_json({
                "type": "ride_state",
                "status": latest_ride.status if latest_ride else "cancelled",
            })
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect_ride(ride_id, websocket)

@app.websocket("/ws/carpools/driver")
async def websocket_carpool_driver_notifications(websocket: WebSocket):
    identity = await _authenticate_websocket(websocket)
    if not identity:
        return
    if identity["role"] != "driver":
        await websocket.close(code=1008, reason="Driver account required")
        return

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Driver).where(Driver.user_id == identity["user_id"])
        )
        driver = result.scalar_one_or_none()
        if not driver:
            await websocket.close(code=1008, reason="Driver account required")
            return
        driver_id = driver.id

    await manager.connect_carpool_driver(driver_id, websocket)
    try:
        await websocket.send_json({"type": "ready"})
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect_carpool_driver(driver_id, websocket)

@app.websocket("/ws/carpools/bookings/{booking_id}")
async def websocket_carpool_booking_chat(websocket: WebSocket, booking_id: str):
    identity = await _authenticate_websocket(websocket)
    if not identity:
        return

    async with AsyncSessionLocal() as db:
        booking = await db.get(CarpoolBooking, booking_id)
        if not booking:
            await websocket.close(code=1008, reason="Carpool booking not found")
            return
        ride = await db.get(CarpoolRide, booking.carpool_ride_id)
        if not ride:
            await websocket.close(code=1008, reason="Carpool ride not found")
            return
        authorized = (
            identity["role"] == "passenger"
            and booking.passenger_id == identity["user_id"]
        )
        if identity["role"] == "driver":
            result = await db.execute(
                select(Driver).where(
                    Driver.id == ride.driver_id,
                    Driver.user_id == identity["user_id"],
                )
            )
            authorized = result.scalar_one_or_none() is not None
        if not authorized:
            await websocket.close(code=1008, reason="Not authorized for this carpool booking")
            return

    await manager.connect_carpool_booking(booking_id, websocket)
    try:
        await websocket.send_json({"type": "ready"})
        while True:
            await websocket.receive_text()
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect_carpool_booking(booking_id, websocket)

@app.websocket("/ws/driver/radar")
async def websocket_driver_radar(websocket: WebSocket):
    """Authenticated real-time ride request channel for online drivers."""
    identity = await _authenticate_websocket(websocket)
    if not identity:
        return
    if identity["role"] != "driver":
        await websocket.close(code=1008, reason="Driver account required")
        return

    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(Driver).where(
                Driver.user_id == identity["user_id"],
                Driver.is_online.is_(True),
            )
        )
        driver = result.scalar_one_or_none()
        if not driver:
            await websocket.close(code=1008, reason="Driver must be online")
            return
        driver_id = driver.id

    await manager.connect_radar(driver_id, websocket)
    try:
        await websocket.send_json({"type": "ready"})
        while True:
            raw_message = await websocket.receive_text()
            try:
                message = json.loads(raw_message)
            except json.JSONDecodeError:
                await websocket.send_json({"type": "error", "message": "Invalid location update"})
                continue
            if not isinstance(message, dict) or message.get("type") != "driver_location":
                continue

            latitude = message.get("lat")
            longitude = message.get("lng")
            if (
                isinstance(latitude, bool)
                or not isinstance(latitude, (int, float))
                or isinstance(longitude, bool)
                or not isinstance(longitude, (int, float))
                or not -90 <= latitude <= 90
                or not -180 <= longitude <= 180
                or not math.isfinite(latitude)
                or not math.isfinite(longitude)
            ):
                await websocket.send_json({"type": "error", "message": "Invalid GPS coordinates"})
                continue

            async with AsyncSessionLocal() as db:
                driver = await db.get(Driver, driver_id)
                if not driver or not driver.is_online:
                    await websocket.send_json({"type": "error", "message": "Driver is offline"})
                    continue
                driver.current_lat = latitude
                driver.current_lng = longitude
                active_result = await db.execute(
                    select(Ride)
                    .where(
                        Ride.driver_id == driver_id,
                        Ride.status.in_(
                            ("accepted", "driver_arriving", "driver_arrived", "in_progress")
                        ),
                    )
                    .order_by(Ride.created_at.desc())
                    .limit(1)
                )
                active_ride = active_result.scalar_one_or_none()
                await db.commit()
                if active_ride:
                    await manager.broadcast_ride_update(
                        active_ride.id,
                        {
                            "type": "driver_location",
                            "lat": latitude,
                            "lng": longitude,
                            "updated_at": datetime.now(timezone.utc).isoformat(),
                        },
                    )
    except (WebSocketDisconnect, RuntimeError):
        manager.disconnect_radar(driver_id, websocket)

@app.get("/")
async def root():
    return {
        "platform": "GOHOP Mobility & Carpool Engine",
        "version": "1.0.0",
        "status": "online",
        "docs": "/docs",
    }
