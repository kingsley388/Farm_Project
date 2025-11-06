# app/routers/payments.py
from fastapi import APIRouter, HTTPException, Depends, BackgroundTasks, Request
from sqlalchemy.orm import Session
import uuid
from datetime import datetime

from .. import schemas, models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()


# Simple payment reference generator
def generate_payment_reference():
    return f"PAY-{uuid.uuid4().hex[:10].upper()}"
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from datetime import datetime

from .. import schemas, models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()

@router.get("/balance", response_model=schemas.WalletResponse)
async def get_wallet_balance(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get user's wallet balance"""
    try:
        wallet = db.query(models.Wallet).filter(
            models.Wallet.user_id == current_user.id
        ).first()

        if not wallet:
            # Create wallet if it doesn't exist
            wallet = models.Wallet(user_id=current_user.id, balance=0.0)
            db.add(wallet)
            db.commit()
            db.refresh(wallet)

        return wallet

    except Exception as e:
        print(f"❌ Error getting wallet balance: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving wallet balance")

@router.get("/transactions")
async def get_wallet_transactions(
    skip: int = 0,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get user's wallet transactions"""
    try:
        wallet = db.query(models.Wallet).filter(
            models.Wallet.user_id == current_user.id
        ).first()

        if not wallet:
            return []

        transactions = db.query(models.Transaction).filter(
            models.Transaction.wallet_id == wallet.id
        ).order_by(models.Transaction.created_at.desc()).offset(skip).limit(limit).all()

        return transactions

    except Exception as e:
        print(f"❌ Error getting wallet transactions: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving transactions")

# Initialize payment for wallet top-up
@router.post("/initialize-wallet-topup")
async def initialize_wallet_topup(
        payment_data: dict,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Initialize wallet top-up payment"""
    try:
        amount = payment_data.get("amount")
        if not amount or amount < 100:  # Minimum 100 Naira
            raise HTTPException(status_code=400, detail="Amount must be at least ₦100")

        # Generate unique reference
        reference = generate_payment_reference()

        # Create payment transaction record
        payment_transaction = models.PaymentTransaction(
            user_id=current_user.id,
            reference=reference,
            amount=amount,
            status="pending",
            gateway="paystack",
            payment_method="wallet_topup"
        )

        db.add(payment_transaction)
        db.commit()
        db.refresh(payment_transaction)

        # For now, return a mock Paystack response for testing
        # In production, you would call the real Paystack API here
        mock_authorization_url = f"https://checkout.paystack.com/test_{reference}"

        return {
            "authorization_url": mock_authorization_url,
            "reference": reference,
            "access_code": f"test_access_{reference}"
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error initializing wallet topup: {str(e)}")
        raise HTTPException(status_code=500, detail="Error initializing payment")


# Verify payment (Webhook endpoint)
@router.post("/verify")
async def verify_payment(
        request: Request,
        background_tasks: BackgroundTasks,
        db: Session = Depends(get_db)
):
    """Verify payment - called by Paystack webhook"""
    try:
        # Get the webhook data
        body = await request.json()
        print(f"🔔 Paystack Webhook Received: {body}")

        reference = body["data"]["reference"]

        # For testing, simulate successful payment
        # In production, you would verify with Paystack API

        # Get payment transaction
        payment_transaction = db.query(models.PaymentTransaction).filter(
            models.PaymentTransaction.reference == reference
        ).first()

        if not payment_transaction:
            print(f"❌ Payment transaction not found for reference: {reference}")
            return {"status": "failed", "message": "Transaction not found"}

        # Update payment transaction as successful
        payment_transaction.status = "success"
        payment_transaction.gateway_response = body
        payment_transaction.paid_at = datetime.utcnow()

        # Handle based on payment type
        if payment_transaction.payment_method == "wallet_topup":
            # Update user's wallet
            wallet = db.query(models.Wallet).filter(
                models.Wallet.user_id == payment_transaction.user_id
            ).first()

            if not wallet:
                wallet = models.Wallet(user_id=payment_transaction.user_id, balance=0.0)
                db.add(wallet)

            wallet.balance += payment_transaction.amount
            wallet.updated_at = datetime.utcnow()

            # Create wallet transaction record
            wallet_transaction = models.Transaction(
                wallet_id=wallet.id,
                amount=payment_transaction.amount,
                transaction_type="deposit",
                description=f"Wallet top-up via Paystack - Ref: {reference}",
                metadata={
                    "payment_reference": reference,
                    "gateway": "paystack"
                }
            )
            db.add(wallet_transaction)

            print(f"✅ Wallet top-up successful for user {payment_transaction.user_id}")

        db.commit()
        return {"status": "success", "message": "Payment verified successfully"}

    except Exception as e:
        print(f"❌ Error verifying payment: {str(e)}")
        return {"status": "error", "message": str(e)}


# Check payment status
@router.get("/status/{reference}")
async def check_payment_status(
        reference: str,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Check payment status"""
    try:
        payment_transaction = db.query(models.PaymentTransaction).filter(
            models.PaymentTransaction.reference == reference,
            models.PaymentTransaction.user_id == current_user.id
        ).first()

        if not payment_transaction:
            raise HTTPException(status_code=404, detail="Payment transaction not found")

        return {
            "reference": payment_transaction.reference,
            "amount": payment_transaction.amount,
            "status": payment_transaction.status,
            "paid_at": payment_transaction.paid_at,
            "payment_method": payment_transaction.payment_method
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error checking payment status: {str(e)}")
        raise HTTPException(status_code=500, detail="Error checking payment status")


# Get payment history
@router.get("/history")
async def get_payment_history(
        skip: int = 0,
        limit: int = 20,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get user's payment history"""
    try:
        payments = db.query(models.PaymentTransaction).filter(
            models.PaymentTransaction.user_id == current_user.id
        ).order_by(models.PaymentTransaction.created_at.desc()).offset(skip).limit(limit).all()

        return payments

    except Exception as e:
        print(f"❌ Error getting payment history: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving payment history")


