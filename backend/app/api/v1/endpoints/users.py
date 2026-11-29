from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.ride import Ride

router = APIRouter()
current_user_dep = get_current_user_dep()

@router.get("/me/history")
async def get_user_history(db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Returns past urban rides for the authenticated passenger."""
    stmt = select(Ride).where(Ride.passenger_id == current_user["user_id"]).order_by(Ride.created_at.desc()).limit(20)
    result = await db.execute(stmt)
    rides = result.scalars().all()

    return [
        {
            "id": r.id,
            "ride_code": r.ride_code,
            "type": f"City Ride ({r.vehicle_type.replace('_', ' ').title()})",
            "origin": r.pickup_address,
            "destination": r.dropoff_address,
            "date": r.created_at.strftime("%b %d, %I:%M %p"),
            "amount": float(r.final_fare or r.estimated_fare),
            "driver": "Pilot Assigned",
            "status": r.status.capitalize(),
        }
        for r in rides
    ]
