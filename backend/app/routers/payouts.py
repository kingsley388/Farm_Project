# app/routers/payouts.py
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime

from .. import models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()

# Get farmer earnings summary
@router.get("/farmer/earnings")
async def get_farmer_earnings(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get farmer's earnings summary"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can access earnings")

    try:
        # Get wallet
        wallet = db.query(models.Wallet).filter(
            models.Wallet.user_id == current_user.id
        ).first()

        if not wallet:
            wallet = models.Wallet(user_id=current_user.id, balance=0.0)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)

        # Get earnings statistics
        total_earnings = db.query(db.func.sum(models.FarmerEarning.net_amount)).filter(
            models.FarmerEarning.farmer_id == current_user.id
        ).scalar() or 0

        pending_earnings = db.query(db.func.sum(models.FarmerEarning.net_amount)).filter(
            models.FarmerEarning.farmer_id == current_user.id,
            models.FarmerEarning.payout_status == "pending"
        ).scalar() or 0

        total_commission = db.query(db.func.sum(models.FarmerEarning.commission_amount)).filter(
            models.FarmerEarning.farmer_id == current_user.id
        ).scalar() or 0

        return {
            "available_balance": wallet.balance,
            "total_earnings": total_earnings,
            "pending_earnings": pending_earnings,
            "total_commission_paid": total_commission,
            "can_withdraw": wallet.balance > 0
        }

    except Exception as e:
        print(f"❌ Error getting farmer earnings: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving earnings")

# Farmer withdrawal request
@router.post("/farmer/withdraw")
async def farmer_withdraw(
    withdraw_data: dict,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Farmer requests withdrawal"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can withdraw")

    try:
        amount = withdraw_data.get("amount")
        if not amount or amount <= 0:
            raise HTTPException(status_code=400, detail="Valid amount is required")

        wallet = db.query(models.Wallet).filter(
            models.Wallet.user_id == current_user.id
        ).first()

        if not wallet or wallet.balance < amount:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient balance. Available: ${wallet.balance if wallet else 0:.2f}"
            )

        # Process withdrawal (in real scenario, this would integrate with payment processor)
        wallet.balance -= amount
        wallet.pending_withdrawal += amount
        wallet.updated_at = datetime.utcnow()

        # Create withdrawal transaction
        transaction = models.Transaction(
            wallet_id=wallet.id,
            amount=-amount,
            transaction_type="withdrawal",
            description=f"Withdrawal request: ${amount:.2f}",
            status="pending",  # Withdrawal needs admin approval
            metadata={"withdrawal_type": "manual"}
        )
        db.add(transaction)

        db.commit()

        return {
            "message": "Withdrawal request submitted successfully",
            "amount": amount,
            "new_balance": wallet.balance,
            "pending_withdrawal": wallet.pending_withdrawal
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error processing withdrawal: {str(e)}")
        raise HTTPException(status_code=500, detail="Error processing withdrawal")