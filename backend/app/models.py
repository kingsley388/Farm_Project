# app/models.py
from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, Text, JSON, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from datetime import datetime
import uuid

# Import Base from database to ensure we use the same Base instance
from app.database import Base


def generate_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), nullable=False)
    username = Column(String(50), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    address = Column(Text, nullable=False)
    city = Column(String(100), nullable=False)
    state = Column(String(100), nullable=False)
    country = Column(String(100), default="Nigeria")
    role = Column(String(20), nullable=False)
    user_type = Column(String(20), nullable=False)

    # Farmer-specific fields
    farm_name = Column(String(255), nullable=True)
    farm_size = Column(String(100), nullable=True)
    farm_type = Column(String(100), nullable=True)
    years_farming = Column(Integer, nullable=True)

    # Business-specific fields
    business_name = Column(String(255), nullable=True)
    business_type = Column(String(100), nullable=True)
    business_reg_number = Column(String(100), nullable=True)

    # Profile fields
    bio = Column(Text, nullable=True)
    location = Column(String(255), nullable=True)
    profile_photo = Column(String(500), nullable=True)
    farm_photo = Column(String(500), nullable=True)

    # Status fields
    is_verified = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    products = relationship("Product", foreign_keys="Product.farmer_id", back_populates="farmer")
    orders_as_customer = relationship("Order", foreign_keys="Order.customer_id", back_populates="customer")
    reviews_as_user = relationship("Review", foreign_keys="Review.user_id", back_populates="user")
    reviews_as_farmer = relationship("Review", foreign_keys="Review.farmer_id", back_populates="farmer")
    farmer_profile = relationship("FarmerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    business_profile = relationship("BusinessProfile", back_populates="user", uselist=False,
                                    cascade="all, delete-orphan")
    wallet = relationship("Wallet", back_populates="user", uselist=False, cascade="all, delete-orphan")
    farmer_earnings = relationship("FarmerEarning", back_populates="farmer")
    payment_transactions = relationship("PaymentTransaction", back_populates="user")
    order_notifications = relationship("OrderNotification", foreign_keys="OrderNotification.farmer_id",
                                       back_populates="farmer")


class FarmerProfile(Base):
    __tablename__ = "farmer_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    farm_name = Column(String(255), nullable=False)
    farm_size = Column(String(100), nullable=False)
    farm_type = Column(String(100), nullable=False)
    years_farming = Column(Integer, nullable=True)
    certification = Column(JSON, nullable=True)
    farm_description = Column(Text, nullable=True)
    farm_photo = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="farmer_profile")


class BusinessProfile(Base):
    __tablename__ = "business_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    business_name = Column(String(255), nullable=False)
    business_type = Column(String(100), nullable=False)
    business_reg_number = Column(String(100), nullable=False)
    business_description = Column(Text, nullable=True)
    business_logo = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", back_populates="business_profile")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    price = Column(Float, nullable=False)
    category = Column(String(100), nullable=False)
    stock_quantity = Column(Integer, nullable=False)
    unit = Column(String(50), nullable=False)
    min_order_quantity = Column(Integer, default=1)
    is_available = Column(Boolean, default=True)
    farmer_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)

    # Relationships
    farmer = relationship("User", back_populates="products")
    images = relationship("ProductImage", back_populates="product", cascade="all, delete-orphan")
    order_items = relationship("OrderItem", back_populates="product")
    reviews = relationship("Review", back_populates="product")


class ProductImage(Base):
    __tablename__ = "product_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    image_url = Column(String(500), nullable=False)
    is_primary = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    product = relationship("Product", back_populates="images")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(50), unique=True, index=True, nullable=False)
    customer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    total_amount = Column(Float, nullable=False)
    status = Column(String(50),
                    default="pending_approval")  # pending_approval, accepted, rejected, delivered, completed
    payment_status = Column(String(50), default="pending")  # pending, paid, failed, refunded
    payment_method = Column(String(50), default="wallet")
    delivery_type = Column(String(50), default="standard")
    delivery_address = Column(Text, nullable=False)
    rejection_reason = Column(Text, nullable=True)

    # Timestamps
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    accepted_at = Column(DateTime, nullable=True)
    delivered_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Payment fields
    payment_transaction_id = Column(Integer, ForeignKey("payment_transactions.id"), nullable=True)
    paid_at = Column(DateTime, nullable=True)

    # Relationships
    customer = relationship("User", foreign_keys=[customer_id], back_populates="orders_as_customer")
    order_items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    notifications = relationship("OrderNotification", back_populates="order", cascade="all, delete-orphan")
    payment_transaction = relationship("PaymentTransaction", back_populates="order",
                                       foreign_keys=[payment_transaction_id])
    farmer_earnings = relationship("FarmerEarning", back_populates="order")
    transactions = relationship("Transaction", back_populates="order")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)
    delivery_status = Column(String(50), default="pending")  # pending, delivered
    delivered_at = Column(DateTime, nullable=True)

    # Relationships
    order = relationship("Order", back_populates="order_items")
    product = relationship("Product", back_populates="order_items")
    farmer_earnings = relationship("FarmerEarning", back_populates="order_item")


class OrderNotification(Base):
    __tablename__ = "order_notifications"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(50), default="pending")  # pending, accepted, rejected
    rejection_reason = Column(Text, nullable=True)
    notification_type = Column(String(50), default="new_order")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    responded_at = Column(DateTime, nullable=True)

    # Relationships
    order = relationship("Order", back_populates="notifications")
    farmer = relationship("User", back_populates="order_notifications")


class PaymentTransaction(Base):
    __tablename__ = "payment_transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=True)
    reference = Column(String(100), unique=True, index=True, nullable=False)  # Paystack reference
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="NGN")
    status = Column(String(50), default="pending")  # pending, success, failed
    gateway = Column(String(50), default="paystack")
    gateway_response = Column(JSON, nullable=True)
    payment_method = Column(String(50), nullable=True)
    paid_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="payment_transactions")
    order = relationship("Order", back_populates="payment_transaction")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text, nullable=True)
    is_approved = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user = relationship("User", foreign_keys=[user_id], back_populates="reviews_as_user")
    farmer = relationship("User", foreign_keys=[farmer_id], back_populates="reviews_as_farmer")
    product = relationship("Product", back_populates="reviews")


class Wallet(Base):
    __tablename__ = "wallets"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    balance = Column(Float, default=0.0)
    total_earnings = Column(Float, default=0.0)
    pending_withdrawal = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    # Relationships
    user = relationship("User", back_populates="wallet")
    transactions = relationship("Transaction", back_populates="wallet", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    wallet_id = Column(Integer, ForeignKey("wallets.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=True)
    amount = Column(Float, nullable=False)
    transaction_type = Column(String(50), nullable=False)  # deposit, withdrawal, purchase, commission, payout
    status = Column(String(50), default="completed")  # pending, completed, failed
    description = Column(Text, nullable=True)
    transaction_metadata = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Relationships
    wallet = relationship("Wallet", back_populates="transactions")
    order = relationship("Order", back_populates="transactions")


class FarmerEarning(Base):
    __tablename__ = "farmer_earnings"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False)
    order_item_id = Column(Integer, ForeignKey("order_items.id", ondelete="CASCADE"), nullable=False)
    gross_amount = Column(Float, nullable=False)
    commission_percentage = Column(Float, default=5.0)
    commission_amount = Column(Float, nullable=False)
    net_amount = Column(Float, nullable=False)
    payout_status = Column(String(50), default="pending")  # pending, processed
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    processed_at = Column(DateTime, nullable=True)

    # Relationships
    farmer = relationship("User", back_populates="farmer_earnings")
    order = relationship("Order", back_populates="farmer_earnings")
    order_item = relationship("OrderItem", back_populates="farmer_earnings")