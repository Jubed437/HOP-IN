from fastapi import APIRouter
from app.api.v1.endpoints import auth, rides, carpools, drivers, wallet, admin, users, locations

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(rides.router, prefix="/rides", tags=["Urban Mobility"])
api_router.include_router(carpools.router, prefix="/carpools", tags=["Interstate Carpool"])
api_router.include_router(drivers.router, prefix="/drivers", tags=["Driver Partner"])
api_router.include_router(wallet.router, prefix="/wallet", tags=["Wallet & Payouts"])
api_router.include_router(admin.router, prefix="/admin", tags=["Operations & Admin"])
api_router.include_router(users.router, prefix="/users", tags=["Users & Trips"])
api_router.include_router(locations.router, prefix="/locations", tags=["Locations"])
