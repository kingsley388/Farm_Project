# app/routers/orders.py
from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import uuid

from .. import schemas, models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()

# app/routers/orders.py
from fastapi import APIRouter, HTTPException, Depends, status, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import uuid

from .. import schemas, models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()


# Create new order with notification to farmers
# Update your create_order function in orders.py

@router.post("/", response_model=schemas.OrderResponse)
async def create_order(
        order_data: schemas.OrderCreate,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Create a new order with wallet payment"""

    if current_user.role != "buyer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only buyers can create orders"
        )

    try:
        # Validate items
        if not order_data.items or len(order_data.items) == 0:
            raise HTTPException(status_code=400, detail="Order must contain at least one item")

        # Generate order number
        order_number = f"ORD-{datetime.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

        total_amount = 0
        order_items = []
        product_updates = []
        farmer_notifications = set()
        farmer_earnings_data = []  # Track earnings for each farmer

        # Validate products and calculate total
        for item in order_data.items:
            if item.quantity <= 0:
                raise HTTPException(status_code=400, detail="Quantity must be greater than 0")

            product = db.query(models.Product).filter(
                models.Product.id == item.product_id,
                models.Product.is_available == True
            ).first()

            if not product:
                raise HTTPException(status_code=404, detail=f"Product {item.product_id} not found")

            if product.stock_quantity < item.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Not enough stock for {product.name}. Available: {product.stock_quantity}"
                )

            # Calculate item total and farmer earnings (with 5% commission)
            item_total = product.price * item.quantity
            total_amount += item_total

            # Calculate farmer earnings for this item
            commission_percentage = 5.0  # 5% commission
            commission_amount = (item_total * commission_percentage) / 100
            farmer_net_amount = item_total - commission_amount

            farmer_earnings_data.append({
                'farmer_id': product.farmer_id,
                'product_id': product.id,
                'gross_amount': item_total,
                'commission_amount': commission_amount,
                'net_amount': farmer_net_amount,
                'quantity': item.quantity
            })

            # Create order item
            order_item = models.OrderItem(
                product_id=item.product_id,
                quantity=item.quantity,
                unit_price=product.price,
                total_price=item_total
            )
            order_items.append(order_item)

            # Track updates and notifications
            product_updates.append({'product': product, 'quantity': item.quantity})
            farmer_notifications.add(product.farmer_id)

        # Validate total amount
        if total_amount <= 0:
            raise HTTPException(status_code=400, detail="Order total must be greater than 0")

        # Check buyer's wallet balance
        buyer_wallet = db.query(models.Wallet).filter(
            models.Wallet.user_id == current_user.id
        ).first()

        if not buyer_wallet or buyer_wallet.balance < total_amount:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient wallet balance. Required: ${total_amount:.2f}, Available: ${buyer_wallet.balance if buyer_wallet else 0:.2f}"
            )

        # Create order
        order = models.Order(
            order_number=order_number,
            customer_id=current_user.id,
            total_amount=total_amount,
            status="pending_approval",
            payment_status="pending",
            delivery_type=order_data.delivery_type,
            delivery_address=order_data.delivery_address,
            payment_method="wallet"
        )

        db.add(order)
        db.commit()
        db.refresh(order)

        # Add order items
        for order_item in order_items:
            order_item.order_id = order.id
            db.add(order_item)

        # Create farmer notifications
        for farmer_id in farmer_notifications:
            notification = models.OrderNotification(
                order_id=order.id,
                farmer_id=farmer_id,
                status="pending",
                notification_type="new_order"
            )
            db.add(notification)

        # Create farmer earnings records
        for earning_data in farmer_earnings_data:
            # Find the corresponding order item
            order_item = next((item for item in order_items if item.product_id == earning_data['product_id']), None)

            if order_item:
                farmer_earning = models.FarmerEarning(
                    farmer_id=earning_data['farmer_id'],
                    order_id=order.id,
                    order_item_id=order_item.id,
                    gross_amount=earning_data['gross_amount'],
                    commission_amount=earning_data['commission_amount'],
                    net_amount=earning_data['net_amount']
                )
                db.add(farmer_earning)

        # Update product stock
        for update in product_updates:
            product = update['product']
            quantity = update['quantity']
            product.stock_quantity -= quantity
            if product.stock_quantity <= 0:
                product.is_available = False
                product.stock_quantity = 0

        # Process payment - deduct from buyer's wallet
        buyer_wallet.balance -= total_amount
        buyer_wallet.updated_at = datetime.utcnow()

        # Create transaction record for purchase
        purchase_transaction = models.Transaction(
            wallet_id=buyer_wallet.id,
            order_id=order.id,
            amount=-total_amount,  # Negative for deduction
            transaction_type="purchase",
            description=f"Order payment: {order_number}",
            metadata={"order_number": order_number}
        )
        db.add(purchase_transaction)

        # Update order payment status
        order.payment_status = "paid"
        order.paid_at = datetime.utcnow()
        order.transaction_id = purchase_transaction.id

        db.commit()
        db.refresh(order)

        print(f"✅ Order created and paid: {order_number} for ${total_amount:.2f}")

        return order

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error creating order: {str(e)}")
        raise HTTPException(status_code=500, detail="Error creating order")
# Farmer accepts order
@router.post("/{order_id}/accept")
async def farmer_accept_order(
        order_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Farmer accepts the order"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can accept orders")

    try:
        # Check if farmer has products in this order
        farmer_order_items = db.query(models.OrderItem).join(models.Product).filter(
            models.OrderItem.order_id == order_id,
            models.Product.farmer_id == current_user.id
        ).all()

        if not farmer_order_items:
            raise HTTPException(status_code=403, detail="No products found from your farm in this order")

        order = db.query(models.Order).filter(models.Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.status != "pending_approval":
            raise HTTPException(status_code=400, detail="Order is not pending approval")

        # Update farmer's notification status
        notification = db.query(models.OrderNotification).filter(
            models.OrderNotification.order_id == order_id,
            models.OrderNotification.farmer_id == current_user.id
        ).first()

        if notification:
            notification.status = "accepted"
            notification.responded_at = datetime.utcnow()

        # Check if all farmers have accepted
        pending_notifications = db.query(models.OrderNotification).filter(
            models.OrderNotification.order_id == order_id,
            models.OrderNotification.status == "pending"
        ).count()

        if pending_notifications == 0:
            # All farmers accepted, update order status
            order.status = "accepted"
            order.accepted_at = datetime.utcnow()

        db.commit()

        return {
            "message": "Order accepted successfully",
            "order_id": order_id,
            "order_status": order.status
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error accepting order: {str(e)}")
        raise HTTPException(status_code=500, detail="Error accepting order")


# Farmer rejects order with reason
@router.post("/{order_id}/reject")
async def farmer_reject_order(
        order_id: int,
        rejection_data: dict,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Farmer rejects the order with a reason"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can reject orders")

    try:
        rejection_reason = rejection_data.get("reason", "").strip()
        if not rejection_reason:
            raise HTTPException(status_code=400, detail="Rejection reason is required")

        # Check if farmer has products in this order
        farmer_order_items = db.query(models.OrderItem).join(models.Product).filter(
            models.OrderItem.order_id == order_id,
            models.Product.farmer_id == current_user.id
        ).all()

        if not farmer_order_items:
            raise HTTPException(status_code=403, detail="No products found from your farm in this order")

        order = db.query(models.Order).filter(models.Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.status != "pending_approval":
            raise HTTPException(status_code=400, detail="Order is not pending approval")

        # Update farmer's notification status with rejection reason
        notification = db.query(models.OrderNotification).filter(
            models.OrderNotification.order_id == order_id,
            models.OrderNotification.farmer_id == current_user.id
        ).first()

        if notification:
            notification.status = "rejected"
            notification.rejection_reason = rejection_reason
            notification.responded_at = datetime.utcnow()

        # Update order status to rejected
        order.status = "rejected"
        order.rejection_reason = f"Rejected by farmer {current_user.farm_name}: {rejection_reason}"

        # Restore product quantities for this farmer's products
        for order_item in farmer_order_items:
            product = db.query(models.Product).filter(
                models.Product.id == order_item.product_id
            ).first()
            if product:
                product.stock_quantity += order_item.quantity
                if not product.is_available:
                    product.is_available = True

        db.commit()

        return {
            "message": "Order rejected successfully",
            "order_id": order_id,
            "rejection_reason": rejection_reason
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error rejecting order: {str(e)}")
        raise HTTPException(status_code=500, detail="Error rejecting order")


# Farmer marks order as delivered
@router.post("/{order_id}/deliver")
async def farmer_deliver_order(
        order_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Farmer marks order as delivered"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can mark orders as delivered")

    try:
        # Check if farmer has products in this order
        farmer_order_items = db.query(models.OrderItem).join(models.Product).filter(
            models.OrderItem.order_id == order_id,
            models.Product.farmer_id == current_user.id
        ).all()

        if not farmer_order_items:
            raise HTTPException(status_code=403, detail="No products found from your farm in this order")

        order = db.query(models.Order).filter(models.Order.id == order_id).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.status != "accepted":
            raise HTTPException(status_code=400, detail="Order must be accepted before delivery")

        # Update delivery status for this farmer's products
        for order_item in farmer_order_items:
            order_item.delivery_status = "delivered"
            order_item.delivered_at = datetime.utcnow()

        # Check if all items are delivered
        pending_deliveries = db.query(models.OrderItem).filter(
            models.OrderItem.order_id == order_id,
            models.OrderItem.delivery_status != "delivered"
        ).count()

        if pending_deliveries == 0:
            order.status = "delivered"
            order.delivered_at = datetime.utcnow()

        db.commit()

        return {
            "message": "Order marked as delivered successfully",
            "order_id": order_id,
            "order_status": order.status
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error marking order as delivered: {str(e)}")
        raise HTTPException(status_code=500, detail="Error updating delivery status")


# Buyer confirms receipt of order
@router.post("/{order_id}/confirm-receipt")
async def buyer_confirm_receipt(
        order_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Buyer confirms receipt of order"""
    if current_user.role != "buyer":
        raise HTTPException(status_code=403, detail="Only buyers can confirm receipt")

    try:
        order = db.query(models.Order).filter(
            models.Order.id == order_id,
            models.Order.customer_id == current_user.id
        ).first()

        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.status != "delivered":
            raise HTTPException(status_code=400, detail="Order must be delivered before confirming receipt")

        # Update order status
        order.status = "completed"
        order.completed_at = datetime.utcnow()
        order.payment_status = "paid"  # Assuming payment is confirmed upon receipt

        db.commit()

        return {
            "message": "Order receipt confirmed successfully",
            "order_id": order_id,
            "order_status": order.status
        }

    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error confirming receipt: {str(e)}")
        raise HTTPException(status_code=500, detail="Error confirming receipt")


# Get pending orders for farmer (notifications)
@router.get("/farmer/pending-orders", response_model=List[schemas.OrderResponse])
async def get_farmer_pending_orders(
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get pending orders waiting for farmer approval"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can access this endpoint")

    try:
        orders = db.query(models.Order).join(models.OrderItem).join(models.Product).filter(
            models.Product.farmer_id == current_user.id,
            models.Order.status == "pending_approval"
        ).distinct().all()

        return orders

    except Exception as e:
        print(f"❌ Error getting pending orders: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving pending orders")


# Update your existing farmer orders endpoint to include new statuses
@router.get("/farmer/orders", response_model=List[schemas.OrderResponse])
async def get_farmer_orders(
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get all orders for farmer's products with proper data"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can access this endpoint")

    try:
        orders = db.query(models.Order).join(models.OrderItem).join(models.Product).filter(
            models.Product.farmer_id == current_user.id
        ).distinct().all()

        return orders

    except Exception as e:
        print(f"❌ Error getting farmer orders: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving orders")

# Get buyer's orders
@router.get("/my-orders", response_model=List[schemas.OrderResponse])
async def get_my_orders(
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get current user's orders"""
    try:
        print(f"🛒 Getting orders for buyer: {current_user.email} (ID: {current_user.id})")

        orders = db.query(models.Order).filter(
            models.Order.customer_id == current_user.id
        ).order_by(models.Order.created_at.desc()).all()

        print(f"📦 Found {len(orders)} orders for buyer {current_user.id}")
        return orders

    except Exception as e:
        print(f"❌ Error getting orders: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving orders")

# Enhanced farmer orders endpoint
@router.get("/farmer/orders", response_model=List[schemas.OrderResponse])
async def get_farmer_orders(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all orders for farmer's products with proper data"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can access this endpoint")

    try:
        # Get orders that contain farmer's products
        orders = db.query(models.Order).join(models.OrderItem).join(models.Product).filter(
            models.Product.farmer_id == current_user.id
        ).distinct().all()

        # Eager load relationships to avoid N+1 queries
        for order in orders:
            db.refresh(order, ['customer', 'order_items'])

        return orders

    except Exception as e:
        print(f"❌ Error getting farmer orders: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving orders")# Get single order
@router.get("/{order_id}", response_model=schemas.OrderResponse)
async def get_order(
        order_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get specific order"""
    try:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()

        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        # Check if user is buyer or farmer who owns products in this order
        if current_user.role == "buyer" and order.customer_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to view this order")

        if current_user.role == "farmer":
            # Check if farmer has products in this order
            farmer_products_in_order = db.query(models.OrderItem).join(models.Product).filter(
                models.OrderItem.order_id == order_id,
                models.Product.farmer_id == current_user.id
            ).first()

            if not farmer_products_in_order:
                raise HTTPException(status_code=403, detail="Not authorized to view this order")

        return order

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error getting order: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving order")


# Add these to your existing orders.py

# Get order statistics for farmer dashboard
@router.get("/farmer/statistics")
async def get_farmer_order_statistics(
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get order statistics for farmer dashboard"""
    if current_user.role != "farmer":
        raise HTTPException(status_code=403, detail="Only farmers can access this endpoint")

    try:
        # Total orders count
        total_orders = db.query(models.Order).join(models.OrderItem).join(models.Product).filter(
            models.Product.farmer_id == current_user.id
        ).distinct().count()

        # Pending orders count
        pending_orders = db.query(models.Order).join(models.OrderItem).join(models.Product).filter(
            models.Product.farmer_id == current_user.id,
            models.Order.status == "pending"
        ).distinct().count()

        # Total revenue
        total_revenue_result = db.query(db.func.sum(models.Order.total_amount)).join(
            models.OrderItem
        ).join(models.Product).filter(
            models.Product.farmer_id == current_user.id,
            models.Order.status.in_(["delivered", "shipped"])
        ).scalar()

        total_revenue = total_revenue_result or 0

        return {
            "total_orders": total_orders,
            "pending_orders": pending_orders,
            "total_revenue": total_revenue,
            "recent_orders_count": pending_orders  # You can customize this
        }

    except Exception as e:
        print(f"❌ Error getting farmer statistics: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving statistics")


# Update payment status
@router.patch("/{order_id}/payment-status")
async def update_payment_status(
        order_id: int,
        payment_data: dict,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Update order payment status (for admin/farmer)"""
    try:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()

        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        new_payment_status = payment_data.get("payment_status")
        if not new_payment_status:
            raise HTTPException(status_code=400, detail="Payment status is required")

        valid_payment_statuses = ["pending", "paid", "failed", "refunded"]
        if new_payment_status not in valid_payment_statuses:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid payment status. Must be one of: {', '.join(valid_payment_statuses)}"
            )

        # Only farmers (who have products in order) or admin can update payment status
        if current_user.role == "farmer":
            farmer_products_in_order = db.query(models.OrderItem).join(models.Product).filter(
                models.OrderItem.order_id == order_id,
                models.Product.farmer_id == current_user.id
            ).first()

            if not farmer_products_in_order:
                raise HTTPException(status_code=403, detail="Not authorized to update payment status")

        order.payment_status = new_payment_status
        db.commit()

        return {
            "message": "Payment status updated successfully",
            "order_id": order.id,
            "new_payment_status": new_payment_status
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error updating payment status: {str(e)}")
        raise HTTPException(status_code=500, detail="Error updating payment status")


# Get orders with pagination
@router.get("/", response_model=List[schemas.OrderResponse])
async def get_orders(
        skip: int = 0,
        limit: int = 20,
        status: Optional[str] = None,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Get orders with pagination and filtering (for admin)"""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can access all orders")

    try:
        query = db.query(models.Order)

        if status:
            query = query.filter(models.Order.status == status)

        orders = query.order_by(models.Order.created_at.desc()).offset(skip).limit(limit).all()

        return orders

    except Exception as e:
        print(f"❌ Error getting orders: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving orders")
# Update order status
@router.patch("/{order_id}/status")
async def update_order_status(
        order_id: int,
        status_data: dict,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Update order status"""
    try:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()

        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        new_status = status_data.get("status")
        if not new_status:
            raise HTTPException(status_code=400, detail="Status is required")

        valid_statuses = ["pending", "confirmed", "shipped", "delivered", "cancelled"]
        if new_status not in valid_statuses:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status. Must be one of: {', '.join(valid_statuses)}"
            )

        # Authorization checks
        if current_user.role == "buyer":
            # Buyers can only cancel their own pending orders
            if order.customer_id != current_user.id:
                raise HTTPException(status_code=403, detail="Not authorized to update this order")

            if new_status != "cancelled" or order.status != "pending":
                raise HTTPException(
                    status_code=403,
                    detail="Buyers can only cancel pending orders"
                )

        elif current_user.role == "farmer":
            # Farmers can update status for orders containing their products
            farmer_products_in_order = db.query(models.OrderItem).join(models.Product).filter(
                models.OrderItem.order_id == order_id,
                models.Product.farmer_id == current_user.id
            ).first()

            if not farmer_products_in_order:
                raise HTTPException(
                    status_code=403,
                    detail="Not authorized to update this order"
                )

        order.status = new_status
        db.commit()

        return {
            "message": "Order status updated successfully",
            "order_id": order.id,
            "new_status": new_status
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error updating order status: {str(e)}")
        raise HTTPException(status_code=500, detail="Error updating order status")


# Cancel order
@router.post("/{order_id}/cancel")
async def cancel_order(
        order_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Cancel an order"""
    try:
        order = db.query(models.Order).filter(models.Order.id == order_id).first()

        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.customer_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to cancel this order")

        if order.status not in ["pending", "confirmed"]:
            raise HTTPException(
                status_code=400,
                detail="Order can only be cancelled when pending or confirmed"
            )

        # Restore product quantities
        for order_item in order.order_items:
            product = db.query(models.Product).filter(
                models.Product.id == order_item.product_id
            ).first()

            if product:
                product.stock_quantity += order_item.quantity
                if not product.is_available:
                    product.is_available = True

        order.status = "cancelled"
        db.commit()

        return {"message": "Order cancelled successfully", "order_id": order_id}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error cancelling order: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error cancelling order: {str(e)}"
        )


# Debug endpoint to check farmer orders
@router.get("/debug/farmer-orders-test")
async def debug_farmer_orders_test(
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Debug endpoint to test farmer orders without schema validation"""
    try:
        print(f"🐛 DEBUG: Testing farmer orders for user: {current_user.email}")

        if current_user.role != "farmer":
            return {"error": "User is not a farmer"}

        # Simple test response
        return {
            "farmer_id": current_user.id,
            "farmer_name": current_user.farm_name,
            "message": "Farmer orders endpoint is working",
            "test_orders": [
                {
                    "id": 1,
                    "order_number": "TEST-001",
                    "status": "pending",
                    "total_amount": 5000.0,
                    "buyer_name": "Test Buyer"
                }
            ]
        }

    except Exception as e:
        return {"error": str(e)}