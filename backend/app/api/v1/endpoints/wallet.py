import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import get_db
from app.core.security import get_current_user_dep
from app.models.payment import Wallet, WalletTransaction, DriverPayout
from app.models.driver import Driver
from app.schemas.payment import WalletResponse, PayoutRequest, PayoutResponse

router = APIRouter()
current_user_dep = get_current_user_dep()

@router.get("/balance")
async def get_wallet_balance(db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Gets current wallet balance for the authenticated user."""
    stmt = select(Wallet).where(Wallet.user_id == current_user["user_id"])
    result = await db.execute(stmt)
    wallet = result.scalar_one_or_none()
    if not wallet:
        return {"balance": 0.0, "currency": "INR"}
    return {"balance": float(wallet.balance), "currency": wallet.currency}

@router.post("/payout", response_model=PayoutResponse)
async def request_payout(payload: PayoutRequest, db: AsyncSession = Depends(get_db), current_user: dict = Depends(current_user_dep)):
    """Processes driver instant UPI bank withdrawal."""
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Invalid payout amount")

    stmt = select(Driver).where(Driver.user_id == current_user["user_id"])
    result = await db.execute(stmt)
    driver = result.scalar_one_or_none()
    if not driver:
        raise HTTPException(status_code=404, detail="Driver record not found")

    wallet_stmt = select(Wallet).where(Wallet.user_id == current_user["user_id"])
    wallet_result = await db.execute(wallet_stmt)
    wallet = wallet_result.scalar_one_or_none()
    if not wallet or float(wallet.balance) < payload.amount:
        raise HTTPException(status_code=400, detail="Insufficient wallet balance")

    payout = DriverPayout(
        driver_id=driver.id,
        amount=payload.amount,
        upi_id=payload.upi_id,
        status="processed",
        reference_no=f"UPI{uuid.uuid4().hex[:8].upper()}",
    )
    db.add(payout)
    wallet.balance = float(wallet.balance) - payload.amount
    await db.commit()
    await db.refresh(payout)
    return PayoutResponse(
        id=payout.id,
        amount=float(payout.amount),
        upi_id=payout.upi_id,
        status=payout.status,
        reference_no=payout.reference_no,
    )
