from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.ride import Ride
from app.models.driver import Driver
from app.models.user import UserProfile

router = APIRouter()
current_user_dep = get_current_user_dep()

@router.get("/me/history")
async def get_user_history(db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Returns past urban rides for the authenticated passenger."""
    stmt = (
        select(Ride, UserProfile.full_name)
        .outerjoin(Driver, Ride.driver_id == Driver.id)
        .outerjoin(UserProfile, Driver.user_id == UserProfile.user_id)
        .where(Ride.passenger_id == current_user["user_id"])
        .order_by(Ride.created_at.desc())
        .limit(20)
    )
    result = await db.execute(stmt)
    rides = result.all()

    return [
        {
            "id": ride.id,
            "ride_code": ride.ride_code,
            "type": f"City Ride ({ride.vehicle_type.replace('_', ' ').title()})",
            "origin": ride.pickup_address,
            "destination": ride.dropoff_address,
            "date": ride.created_at.strftime("%b %d, %I:%M %p"),
            "amount": float(ride.final_fare or ride.estimated_fare),
            "driver": driver_name,
            "status": ride.status.capitalize(),
        }
        for ride, driver_name in rides
    ]
