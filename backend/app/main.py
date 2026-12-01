from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.core.database import async_engine, sync_engine, Base
from app.api.v1.router import api_router
from app.websocket.connection_manager import manager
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
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$" if settings.DEBUG else None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount REST API
app.include_router(api_router, prefix=settings.API_V1_STR)

# Real-time WebSockets
@app.websocket("/ws/rides/{ride_id}")
async def websocket_ride_tracking(websocket: WebSocket, ride_id: str):
    """Real-time ride status and driver location tracking channel."""
    await manager.connect_ride(ride_id, websocket)
    try:
        while True:
            data = await websocket.receive_text()
            await manager.broadcast_ride_update(ride_id, {"type": "sync", "data": data})
    except WebSocketDisconnect:
        manager.disconnect_ride(ride_id, websocket)

@app.websocket("/ws/driver/radar/{driver_id}")
async def websocket_driver_radar(websocket: WebSocket, driver_id: str):
    """Real-time radar channel dispatching nearby rides to active drivers."""
    await manager.connect_radar(driver_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect_radar(driver_id)

@app.get("/")
async def root():
    return {
        "platform": "GOHOP Mobility & Carpool Engine",
        "version": "1.0.0",
        "status": "online",
        "docs": "/docs",
    }
