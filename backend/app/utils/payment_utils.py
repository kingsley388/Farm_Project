import os
import uuid
import aiohttp
from typing import Dict, Any


class PaystackPayment:
    def __init__(self):
        self.secret_key = os.getenv("PAYSTACK_SECRET_KEY", "sk_test_your_secret_key")
        self.base_url = "https://api.paystack.co"

    async def initialize_transaction(self, email: str, amount: float, reference: str, metadata: Dict = None) -> Dict[
        str, Any]:
        """Initialize Paystack transaction"""
        try:
            url = f"{self.base_url}/transaction/initialize"
            headers = {
                "Authorization": f"Bearer {self.secret_key}",
                "Content-Type": "application/json"
            }

            data = {
                "email": email,
                "amount": int(amount * 100),  # Convert to kobo
                "reference": reference,
                "metadata": metadata or {}
            }

            async with aiohttp.ClientSession() as session:
                async with session.post(url, json=data, headers=headers) as response:
                    result = await response.json()

                    if result.get("status"):
                        return {
                            "success": True,
                            "authorization_url": result["data"]["authorization_url"],
                            "access_code": result["data"]["access_code"],
                            "reference": reference
                        }
                    else:
                        return {
                            "success": False,
                            "message": result.get("message", "Failed to initialize payment")
                        }

        except Exception as e:
            return {
                "success": False,
                "message": f"Error initializing payment: {str(e)}"
            }

    async def verify_transaction(self, reference: str) -> Dict[str, Any]:
        """Verify Paystack transaction"""
        try:
            url = f"{self.base_url}/transaction/verify/{reference}"
            headers = {
                "Authorization": f"Bearer {self.secret_key}",
                "Content-Type": "application/json"
            }

            async with aiohttp.ClientSession() as session:
                async with session.get(url, headers=headers) as response:
                    result = await response.json()

                    if result.get("status") and result["data"]["status"] == "success":
                        return {
                            "success": True,
                            "status": "success",
                            "data": result["data"]
                        }
                    else:
                        return {
                            "success": False,
                            "status": result["data"].get("status", "failed"),
                            "message": result.get("message", "Payment verification failed")
                        }

        except Exception as e:
            return {
                "success": False,
                "status": "error",
                "message": f"Error verifying payment: {str(e)}"
            }


def generate_payment_reference():
    """Generate unique payment reference"""
    return f"PAY-{uuid.uuid4().hex[:10].upper()}"