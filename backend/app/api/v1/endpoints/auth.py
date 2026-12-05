import random
import uuid
from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token, get_password_hash, verify_password,
    get_neon_auth_identity,
)
from app.models.user import User, UserProfile
from app.models.driver import Driver
from app.models.payment import Wallet
from app.models.ride import Ride, RideDriverDecline
from app.schemas.user import (
    UserCreate, UserResponse, TokenResponse,
    OtpSendRequest, OtpVerifyRequest, DemoLoginRequest, NeonSessionRequest
)
from app.services.sms import send_otp_sms

router = APIRouter()

# In-memory OTP store: { phone: otp_code }
# In production replace with Redis with TTL
_otp_store: dict[str, str] = {}


@router.post("/neon/session", response_model=UserResponse)
async def sync_neon_session(
    payload: NeonSessionRequest,
    identity: dict = Depends(get_neon_auth_identity),
    db: AsyncSession = Depends(get_db),
):
    """Create the GOHOP profile for a Neon Auth identity or return it."""
    email = identity.get("email")
    if not email:
        raise HTTPException(status_code=401, detail="Neon Auth account has no email address")
    if payload.role not in {"passenger", "driver"}:
        raise HTTPException(status_code=400, detail="Unsupported account role")

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()
    if user:
        return user

    user = User(
        phone=payload.phone,
        email=email,
        role=payload.role,
        is_verified=bool(identity.get("email_verified", False)),
    )
    db.add(user)
    await db.flush()

    db.add_all([
        UserProfile(user_id=user.id, full_name=payload.name),
        Wallet(user_id=user.id, balance=100.0),
    ])
    if payload.role == "driver":
        db.add(Driver(
            user_id=user.id,
            license_number=f"DL-PENDING-{user.id}",
            verification_status="pending",
        ))

    await db.commit()
    await db.refresh(user)
    return user


@router.post("/otp/send")
async def send_otp(payload: OtpSendRequest):
    """Generates a real random 4-digit OTP. Sends via SMS if MSG91 is configured, else returns in response for dev."""
    otp = str(random.randint(1000, 9999))
    _otp_store[payload.phone] = otp

    sms_sent = await send_otp_sms(payload.phone, otp)

    response = {
        "status": "sent",
        "phone": payload.phone,
        "expires_in": 300,
    }

    if not sms_sent:
        # Dev mode: expose OTP in response since no SMS gateway is configured
        response["otp"] = otp

    return response

@router.post("/otp/verify", response_model=TokenResponse)
async def verify_otp(payload: OtpVerifyRequest, db: AsyncSession = Depends(get_db)):
    """Verifies OTP against server-side store and returns JWT token."""
    stored_otp = _otp_store.get(payload.phone)
    if not stored_otp or payload.otp != stored_otp:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP")

    stmt = select(User).where(User.phone == payload.phone)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        # Auto-create user on first OTP login
        user = User(phone=payload.phone, role="passenger", is_verified=True)
        db.add(user)
        await db.flush()

        profile = UserProfile(
            user_id=user.id,
            full_name=f"User {payload.phone[-4:]}",
            rating=5.0,
            total_rides=0,
        )
        wallet = Wallet(user_id=user.id, balance=150.0)
        db.add(profile)
        db.add(wallet)
        await db.commit()
        await db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    _otp_store.pop(payload.phone, None)  # Consume OTP after successful verify
    return TokenResponse(access_token=token, token_type="bearer", user=user)

@router.post("/demo-login", response_model=TokenResponse)
async def demo_login(payload: DemoLoginRequest, db: AsyncSession = Depends(get_db)):
    """Provides instant 1-click login for Passenger, Driver, and Admin demo roles."""
    phone_map = {
        "passenger": "+919876543210",
        "driver": "+918688501270",
        "admin": "+919000000001",
    }
    name_map = {
        "passenger": "Aarav Sharma",
        "driver": "Afrid",
        "admin": "GOHOP Operations Admin",
    }
    phone = phone_map.get(payload.role, "+919876543210")
    
    stmt = select(User).where(User.phone == phone)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        user = User(phone=phone, role=payload.role, is_verified=True)
        db.add(user)
        await db.flush()

        profile = UserProfile(
            user_id=user.id,
            full_name=name_map[payload.role],
            rating=4.9 if payload.role == "passenger" else 4.85,
            total_rides=42 if payload.role == "passenger" else 630,
        )
        wallet = Wallet(user_id=user.id, balance=4250.0 if payload.role == "driver" else 500.0)
        db.add(profile)
        db.add(wallet)

        if payload.role == "driver":
            driver = Driver(
                user_id=user.id,
                license_number=f"DL-DEMO-{user.id[:8].upper()}",
                aadhaar_number="4920-1188-9922",
                verification_status="approved",
                is_online=True,
                rating=4.88,
                total_trips=850,
            )
            db.add(driver)

        await db.commit()
        await db.refresh(user)

    if payload.role == "driver" and settings.ENVIRONMENT.lower() == "development":
        profile_result = await db.execute(
            select(UserProfile).where(UserProfile.user_id == user.id)
        )
        profile = profile_result.scalar_one_or_none()
        if profile:
            profile.full_name = name_map["driver"]
        else:
            db.add(UserProfile(user_id=user.id, full_name=name_map["driver"]))

        driver_result = await db.execute(select(Driver).where(Driver.user_id == user.id))
        driver = driver_result.scalar_one_or_none()
        if not driver:
            driver = Driver(
                user_id=user.id,
                license_number=f"DL-DEMO-{user.id[:8].upper()}",
                verification_status="approved",
            )
            db.add(driver)
            await db.flush()

        driver.is_online = True
        driver.current_lat = 12.9591
        driver.current_lng = 77.6974

        passenger_result = await db.execute(
            select(User).where(User.phone == phone_map["passenger"])
        )
        passenger = passenger_result.scalar_one_or_none()
        if not passenger:
            passenger = User(
                phone=phone_map["passenger"],
                role="passenger",
                is_verified=True,
            )
            db.add(passenger)
            await db.flush()
            db.add_all([
                UserProfile(user_id=passenger.id, full_name=name_map["passenger"]),
                Wallet(user_id=passenger.id, balance=500.0),
            ])

        active_result = await db.execute(
            select(Ride.id)
            .where(
                Ride.driver_id == driver.id,
                Ride.status.in_(("accepted", "driver_arriving", "driver_arrived", "in_progress")),
            )
            .limit(1)
        )
        declined = select(RideDriverDecline.id).where(
            RideDriverDecline.ride_id == Ride.id,
            RideDriverDecline.driver_id == driver.id,
        ).exists()
        pending_demo_result = await db.execute(
            select(Ride.id)
            .where(
                Ride.passenger_id == passenger.id,
                Ride.driver_id.is_(None),
                Ride.status == "searching",
                Ride.ride_code.like("GH-DMO-%"),
                ~declined,
            )
            .limit(1)
        )
        if (
            active_result.scalar_one_or_none() is None
            and pending_demo_result.scalar_one_or_none() is None
        ):
            db.add(
                Ride(
                    ride_code=f"GH-DMO-{uuid.uuid4().hex[:8].upper()}",
                    passenger_id=passenger.id,
                    driver_id=None,
                    vehicle_type="bike",
                    status="searching",
                    pickup_address="Marathahalli, Bangalore East, Karnataka",
                    pickup_lat=12.9591,
                    pickup_lng=77.6974,
                    dropoff_address="Bellandur, Bangalore, Karnataka",
                    dropoff_lat=12.9300,
                    dropoff_lng=77.6847,
                    distance_km=5.4,
                    duration_mins=11,
                    estimated_fare=65.0,
                    otp_code="4829",
                    payment_status="pending",
                )
            )
        await db.commit()

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, token_type="bearer", user=user)

@router.post("/register", response_model=TokenResponse)
async def register_user(payload: UserCreate, db: AsyncSession = Depends(get_db)):
    """Standard account registration."""
    stmt = select(User).where(User.phone == payload.phone)
    result = await db.execute(stmt)
    if result.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Phone number already registered")

    user = User(
        phone=payload.phone,
        email=payload.email,
        role=payload.role,
        is_verified=False,
    )
    if payload.password:
        user.hashed_password = get_password_hash(payload.password)
    db.add(user)
    await db.flush()

    profile = UserProfile(user_id=user.id, full_name=payload.full_name)
    wallet = Wallet(user_id=user.id, balance=100.0)
    db.add(profile)
    db.add(wallet)

    if payload.role == "driver":
        driver = Driver(
            user_id=user.id,
            license_number=f"DL-{user.id[:8].upper()}",
            verification_status="approved",
            is_online=True,
        )
        db.add(driver)

    await db.commit()
    await db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role)
    return TokenResponse(access_token=token, token_type="bearer", user=user)
