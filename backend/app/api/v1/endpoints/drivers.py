from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.driver import Driver
from app.models.ride import Ride
from app.models.payment import Wallet
from app.schemas.driver import DriverDutyUpdate

router = APIRouter()
current_user_dep = get_current_user_dep()

@router.patch("/duty")
async def update_driver_duty(payload: DriverDutyUpdate, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Toggles driver Online/Offline status and updates GPS position."""
    stmt = select(Driver).where(Driver.user_id == current_user["user_id"])
    result = await db.execute(stmt)
    driver = result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=404, detail="Driver record not found")

    driver.is_online = payload.is_online
    if payload.lat is not None and payload.lng is not None:
        driver.current_lat = payload.lat
        driver.current_lng = payload.lng

    await db.commit()
    return {"driver_id": driver.id, "is_online": driver.is_online}

@router.get("/earnings")
async def get_driver_earnings(db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Returns real weekly earnings breakdown from DB rides."""
    stmt = select(Driver).where(Driver.user_id == current_user["user_id"])
    result = await db.execute(stmt)
    driver = result.scalar_one_or_none()

    if not driver:
        raise HTTPException(status_code=404, detail="Driver record not found")

    # Get wallet balance
    wallet_stmt = select(Wallet).where(Wallet.user_id == current_user["user_id"])
    wallet_result = await db.execute(wallet_stmt)
    wallet = wallet_result.scalar_one_or_none()
    available_balance = float(wallet.balance) if wallet else 0.0

    # Get completed rides for this driver
    rides_stmt = select(Ride).where(
        Ride.driver_id == driver.id,
        Ride.status == "completed"
    )
    rides_result = await db.execute(rides_stmt)
    completed_rides = rides_result.scalars().all()

    total_trips = len(completed_rides)
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = now.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=now.weekday())
    weekly_rides = []
    todays_rides = []
    for ride in completed_rides:
        created_at = ride.created_at
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        if created_at >= week_start:
            weekly_rides.append(ride)
        completed_at = ride.completed_at or created_at
        if completed_at.tzinfo is None:
            completed_at = completed_at.replace(tzinfo=timezone.utc)
        if completed_at >= today_start:
            todays_rides.append(ride)
    week_total = sum(float(ride.final_fare or ride.estimated_fare) for ride in weekly_rides)
    earnings_today = sum(
        float(ride.final_fare or ride.estimated_fare) for ride in todays_rides
    )

    # Build chart data from this week's completed rides
    from collections import defaultdict
    day_map = defaultdict(float)
    days_order = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    for ride in weekly_rides:
        day_name = ride.created_at.strftime("%a")
        day_map[day_name] += float(ride.final_fare or ride.estimated_fare)

    chart_data = [{"day": d, "earnings": round(day_map.get(d, 0), 2)} for d in days_order]

    return {
        "available_balance": available_balance,
        "week_total": week_total,
        "earnings_today": earnings_today,
        "completed_today": len(todays_rides),
        "total_trips": total_trips,
        "rating": float(driver.rating),
        "is_online": driver.is_online,
        "verification_status": driver.verification_status,
        "chart_data": chart_data,
    }
