# app/routers/products.py
from fastapi import APIRouter, HTTPException, Depends, Query, UploadFile, File
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime
import os
import shutil
import uuid

from .. import schemas, models
from ..utils.auth_utils import get_current_user
from ..database import get_db

router = APIRouter()

# Image upload directory
UPLOAD_DIR = "media/products"
os.makedirs(UPLOAD_DIR, exist_ok=True)


# Health check endpoint
@router.get("/health")
async def health_check():
    return {"status": "healthy", "message": "Products API is running"}


# Helper function to get full image URLs
def get_full_image_urls(product_images):
    """Convert relative image paths to full URLs"""
    if not product_images:
        return []

    full_urls = []
    for img in product_images:
        if img.image_url.startswith('http'):
            full_urls.append(img.image_url)
        else:
            # Assuming your backend runs on localhost:8002
            full_urls.append(f"http://localhost:8002{img.image_url}")
    return full_urls


# Get all products with optional filtering - ENHANCED FOR BUYERS
@router.get("/", response_model=List[schemas.ProductResponse])
async def get_products(
        category: Optional[str] = Query(None, description="Filter by category"),
        min_price: Optional[float] = Query(None, description="Minimum price"),
        max_price: Optional[float] = Query(None, description="Maximum price"),
        farmer_id: Optional[int] = Query(None, description="Filter by farmer ID"),
        search: Optional[str] = Query(None, description="Search in product name and description"),
        location: Optional[str] = Query(None, description="Filter by farmer location (city/state)"),
        db: Session = Depends(get_db)
):
    """Get all products with optional filtering - For buyers dashboard"""
    try:
        # Start with available products
        query = db.query(models.Product).filter(models.Product.is_available == True)

        # Apply filters
        if category:
            query = query.filter(models.Product.category.ilike(f"%{category}%"))
        if min_price is not None:
            query = query.filter(models.Product.price >= min_price)
        if max_price is not None:
            query = query.filter(models.Product.price <= max_price)
        if farmer_id:
            query = query.filter(models.Product.farmer_id == farmer_id)
        if search:
            query = query.filter(
                db.or_(
                    models.Product.name.ilike(f"%{search}%"),
                    models.Product.description.ilike(f"%{search}%"),
                    models.Product.category.ilike(f"%{search}%")
                )
            )
        if location:
            query = query.join(models.User).filter(
                db.or_(
                    models.User.city.ilike(f"%{location}%"),
                    models.User.state.ilike(f"%{location}%")
                )
            )

        # Get products with farmer details
        products = query.order_by(models.Product.created_at.desc()).all()

        # ✅ FIXED: Include farmer details with full image URLs
        enhanced_products = []
        for product in products:
            product_dict = {
                "id": product.id,
                "name": product.name,
                "description": product.description,
                "price": product.price,
                "category": product.category,
                "stock_quantity": product.stock_quantity,
                "unit": product.unit,
                "min_order_quantity": product.min_order_quantity,
                "is_available": product.is_available,
                "farmer_id": product.farmer_id,
                "created_at": product.created_at,
                "updated_at": product.updated_at,
                # ✅ FIXED: Return full image URLs for frontend
                "images": get_full_image_urls(product.images),
                "farmer": {
                    "id": product.farmer.id,
                    "first_name": product.farmer.first_name,
                    "last_name": product.farmer.last_name,
                    "email": product.farmer.email,
                    "phone": product.farmer.phone,
                    "farm_name": product.farmer.farm_name,
                    "city": product.farmer.city,
                    "state": product.farmer.state,
                    "address": product.farmer.address,
                    "farm_type": product.farmer.farm_type,
                    "farm_size": product.farmer.farm_size,
                    "years_farming": product.farmer.years_farming,
                    "bio": product.farmer.bio
                } if product.farmer else None
            }
            enhanced_products.append(product_dict)

        return enhanced_products

    except Exception as e:
        print(f"❌ Error getting products: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving products")


# Get single product by ID with farmer details
@router.get("/{product_id}", response_model=schemas.ProductResponse)
async def get_product(product_id: int, db: Session = Depends(get_db)):
    """Get single product by ID with full farmer details"""
    try:
        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.is_available == True
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # ✅ FIXED: Include farmer details with full image URLs
        product_dict = {
            "id": product.id,
            "name": product.name,
            "description": product.description,
            "price": product.price,
            "category": product.category,
            "stock_quantity": product.stock_quantity,
            "unit": product.unit,
            "min_order_quantity": product.min_order_quantity,
            "is_available": product.is_available,
            "farmer_id": product.farmer_id,
            "created_at": product.created_at,
            "updated_at": product.updated_at,
            # ✅ FIXED: Return full image URLs
            "images": get_full_image_urls(product.images),
            "farmer": {
                "id": product.farmer.id,
                "first_name": product.farmer.first_name,
                "last_name": product.farmer.last_name,
                "email": product.farmer.email,
                "phone": product.farmer.phone,
                "farm_name": product.farmer.farm_name,
                "city": product.farmer.city,
                "state": product.farmer.state,
                "address": product.farmer.address,
                "farm_type": product.farmer.farm_type,
                "farm_size": product.farmer.farm_size,
                "years_farming": product.farmer.years_farming,
                "bio": product.farmer.bio
            } if product.farmer else None
        }

        return product_dict

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Error getting product: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving product")


# Search products with advanced filters
@router.get("/search/", response_model=List[schemas.ProductResponse])
async def search_products(
        q: str = Query(..., description="Search query"),
        category: Optional[str] = Query(None),
        min_price: Optional[float] = Query(None),
        max_price: Optional[float] = Query(None),
        location: Optional[str] = Query(None),
        db: Session = Depends(get_db)
):
    """Search products by name, description, category, or farmer location"""
    try:
        query = db.query(models.Product).filter(
            models.Product.is_available == True,
            db.or_(
                models.Product.name.ilike(f"%{q}%"),
                models.Product.description.ilike(f"%{q}%"),
                models.Product.category.ilike(f"%{q}%")
            )
        )

        if category:
            query = query.filter(models.Product.category.ilike(f"%{category}%"))
        if min_price is not None:
            query = query.filter(models.Product.price >= min_price)
        if max_price is not None:
            query = query.filter(models.Product.price <= max_price)
        if location:
            query = query.join(models.User).filter(
                db.or_(
                    models.User.city.ilike(f"%{location}%"),
                    models.User.state.ilike(f"%{location}%")
                )
            )

        products = query.order_by(models.Product.created_at.desc()).all()

        # ✅ FIXED: Include farmer details with full image URLs
        enhanced_products = []
        for product in products:
            product_dict = {
                "id": product.id,
                "name": product.name,
                "description": product.description,
                "price": product.price,
                "category": product.category,
                "stock_quantity": product.stock_quantity,
                "unit": product.unit,
                "min_order_quantity": product.min_order_quantity,
                "is_available": product.is_available,
                "farmer_id": product.farmer_id,
                "created_at": product.created_at,
                "updated_at": product.updated_at,
                # ✅ FIXED: Return full image URLs
                "images": get_full_image_urls(product.images),
                "farmer": {
                    "id": product.farmer.id,
                    "first_name": product.farmer.first_name,
                    "last_name": product.farmer.last_name,
                    "email": product.farmer.email,
                    "phone": product.farmer.phone,
                    "farm_name": product.farmer.farm_name,
                    "city": product.farmer.city,
                    "state": product.farmer.state,
                    "address": product.farmer.address,
                    "farm_type": product.farmer.farm_type,
                    "farm_size": product.farmer.farm_size,
                    "years_farming": product.farmer.years_farming,
                    "bio": product.farmer.bio
                } if product.farmer else None
            }
            enhanced_products.append(product_dict)

        return enhanced_products

    except Exception as e:
        print(f"❌ Error searching products: {str(e)}")
        raise HTTPException(status_code=500, detail="Error searching products")


# Get featured products (most recent or popular)
@router.get("/featured/", response_model=List[schemas.ProductResponse])
async def get_featured_products(
        limit: int = Query(10, description="Number of featured products"),
        db: Session = Depends(get_db)
):
    """Get featured products (most recent)"""
    try:
        products = db.query(models.Product).filter(
            models.Product.is_available == True
        ).order_by(
            models.Product.created_at.desc()
        ).limit(limit).all()

        # ✅ FIXED: Include farmer details with full image URLs
        enhanced_products = []
        for product in products:
            product_dict = {
                "id": product.id,
                "name": product.name,
                "description": product.description,
                "price": product.price,
                "category": product.category,
                "stock_quantity": product.stock_quantity,
                "unit": product.unit,
                "min_order_quantity": product.min_order_quantity,
                "is_available": product.is_available,
                "farmer_id": product.farmer_id,
                "created_at": product.created_at,
                "updated_at": product.updated_at,
                # ✅ FIXED: Return full image URLs
                "images": get_full_image_urls(product.images),
                "farmer": {
                    "id": product.farmer.id,
                    "first_name": product.farmer.first_name,
                    "last_name": product.farmer.last_name,
                    "email": product.farmer.email,
                    "phone": product.farmer.phone,
                    "farm_name": product.farmer.farm_name,
                    "city": product.farmer.city,
                    "state": product.farmer.state
                } if product.farmer else None
            }
            enhanced_products.append(product_dict)

        return enhanced_products

    except Exception as e:
        print(f"❌ Error getting featured products: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving featured products")


# Get products by farmer
@router.get("/farmer/{farmer_id}", response_model=List[schemas.ProductResponse])
async def get_products_by_farmer(
        farmer_id: int,
        db: Session = Depends(get_db)
):
    """Get all products by a specific farmer"""
    try:
        products = db.query(models.Product).filter(
            models.Product.farmer_id == farmer_id,
            models.Product.is_available == True
        ).order_by(models.Product.created_at.desc()).all()

        # ✅ FIXED: Include farmer details with full image URLs
        enhanced_products = []
        for product in products:
            product_dict = {
                "id": product.id,
                "name": product.name,
                "description": product.description,
                "price": product.price,
                "category": product.category,
                "stock_quantity": product.stock_quantity,
                "unit": product.unit,
                "min_order_quantity": product.min_order_quantity,
                "is_available": product.is_available,
                "farmer_id": product.farmer_id,
                "created_at": product.created_at,
                "updated_at": product.updated_at,
                # ✅ FIXED: Return full image URLs
                "images": get_full_image_urls(product.images),
                "farmer": {
                    "id": product.farmer.id,
                    "first_name": product.farmer.first_name,
                    "last_name": product.farmer.last_name,
                    "email": product.farmer.email,
                    "phone": product.farmer.phone,
                    "farm_name": product.farmer.farm_name,
                    "city": product.farmer.city,
                    "state": product.farmer.state
                } if product.farmer else None
            }
            enhanced_products.append(product_dict)

        return enhanced_products

    except Exception as e:
        print(f"❌ Error getting farmer products: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving farmer products")


@router.post("/", response_model=schemas.ProductResponse)
async def create_product(
        product_data: schemas.ProductCreate,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    try:
        print(f"👨‍🌾 Creating product for farmer: {current_user.email}")
        print(f"📦 Product data received: {product_data.dict()}")

        # ✅ Create the product itself
        product = models.Product(
            name=product_data.name,
            description=product_data.description,
            price=product_data.price,
            category=product_data.category,
            unit=product_data.unit,
            stock_quantity=product_data.stock_quantity,
            farmer_id=current_user.id,
            is_available=True,
            min_order_quantity=product_data.min_order_quantity or 1
        )

        db.add(product)
        db.commit()
        db.refresh(product)  # This ensures we get the database-generated timestamps

        # ✅ Add images (if any)
        if product_data.images:
            for img_url in product_data.images:
                db_image = models.ProductImage(
                    image_url=img_url,
                    product_id=product.id
                )
                db.add(db_image)
            db.commit()
            db.refresh(product)  # Refresh again to include images

        print(f"✅ Product created successfully: {product.name}")
        return product

    except Exception as e:
        db.rollback()
        print(f"❌ Error creating product: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error creating product: {str(e)}"
        )


@router.put("/{product_id}", response_model=schemas.ProductResponse)
async def update_product(
        product_id: int,
        product_data: schemas.ProductUpdate,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Update product (Farmer only)"""
    try:
        if current_user.role != "farmer":
            raise HTTPException(status_code=403, detail="Only farmers can update products")

        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.farmer_id == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # Update only provided fields
        update_data = product_data.dict(exclude_unset=True)
        for field, value in update_data.items():
            if hasattr(product, field):
                setattr(product, field, value)

        product.updated_at = datetime.utcnow()  # ✅ Update timestamp
        db.commit()
        db.refresh(product)

        return product

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error updating product: {str(e)}")
        raise HTTPException(status_code=500, detail="Error updating product")


# Delete product (Farmer only)
@router.delete("/{product_id}")
async def delete_product(
        product_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Delete product (Farmer only)"""
    try:
        if current_user.role != "farmer":
            raise HTTPException(status_code=403, detail="Only farmers can delete products")

        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.farmer_id == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # Soft delete
        product.is_available = False
        product.updated_at = datetime.utcnow()
        db.commit()

        return {"message": "Product deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error deleting product: {str(e)}")
        raise HTTPException(status_code=500, detail="Error deleting product")


# Get product categories
@router.get("/categories/list")
async def get_categories(db: Session = Depends(get_db)):
    """Get all product categories"""
    try:
        categories = db.query(models.Product.category).distinct().all()
        return [category[0] for category in categories if category[0]]

    except Exception as e:
        print(f"❌ Error getting categories: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving categories")


# Get product statistics
@router.get("/stats/summary")
async def get_product_stats(db: Session = Depends(get_db)):
    """Get product statistics for dashboard"""
    try:
        total_products = db.query(models.Product).filter(
            models.Product.is_available == True
        ).count()

        total_categories = db.query(models.Product.category).distinct().count()

        # Get products by category
        categories_count = db.query(
            models.Product.category,
            db.func.count(models.Product.id)
        ).filter(
            models.Product.is_available == True
        ).group_by(models.Product.category).all()

        return {
            "total_products": total_products,
            "total_categories": total_categories,
            "categories": [
                {"category": category, "count": count}
                for category, count in categories_count
            ]
        }

    except Exception as e:
        print(f"❌ Error getting product stats: {str(e)}")
        raise HTTPException(status_code=500, detail="Error retrieving product statistics")


# ✅ UPLOAD MULTIPLE IMAGES - FIXED
@router.post("/{product_id}/upload-images")
async def upload_product_images(
        product_id: int,
        files: List[UploadFile] = File(...),
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Upload multiple product images"""
    try:
        print(f"📸 Uploading {len(files)} images for product {product_id} by user {current_user.email}")

        # Check if product exists and belongs to current user
        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.farmer_id == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        allowed_types = ["image/jpeg", "image/png", "image/webp", "image/jpg"]
        max_file_size = 10 * 1024 * 1024  # 10MB
        image_urls = []

        for file in files:
            # Validate file type
            if file.content_type not in allowed_types:
                print(f"❌ Invalid file type: {file.content_type}")
                continue  # Skip invalid files instead of throwing error

            # Validate file size
            file.file.seek(0, 2)  # Seek to end
            file_size = file.file.tell()
            file.file.seek(0)  # Reset to beginning

            if file_size > max_file_size:
                print(f"❌ File too large: {file.filename}")
                continue  # Skip files that are too large

            # Generate unique filename
            file_extension = file.filename.split('.')[-1]
            filename = f"{product_id}_{uuid.uuid4()}.{file_extension}"
            file_path = os.path.join(UPLOAD_DIR, filename)

            # Save file
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)

            # ✅ FIX: Create proper URL for frontend access
            image_url = f"/media/products/{filename}"

            # Create ProductImage record
            product_image = models.ProductImage(
                product_id=product.id,
                image_url=image_url
            )
            db.add(product_image)
            image_urls.append(image_url)

        db.commit()

        print(f"✅ Successfully uploaded {len(image_urls)} images for product {product_id}")
        return {
            "message": f"Successfully uploaded {len(image_urls)} images",
            "image_urls": image_urls
        }

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error uploading images: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error uploading images: {str(e)}")


# ✅ DELETE SPECIFIC IMAGE
@router.delete("/{product_id}/images/{image_id}")
async def delete_product_image(
        product_id: int,
        image_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Delete specific product image"""
    try:
        # Check if product exists and belongs to current user
        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.farmer_id == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # Find the specific image
        product_image = db.query(models.ProductImage).filter(
            models.ProductImage.id == image_id,
            models.ProductImage.product_id == product_id
        ).first()

        if not product_image:
            raise HTTPException(status_code=404, detail="Image not found")

        # Delete file from storage
        if product_image.image_url:
            # Remove the /media/ prefix to get the actual file path
            file_path = product_image.image_url.replace("/media/", "")
            full_path = os.path.join("media", file_path)
            if os.path.exists(full_path):
                os.remove(full_path)

        # Delete image record from database
        db.delete(product_image)
        db.commit()

        return {"message": "Image deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error deleting image: {str(e)}")
        raise HTTPException(status_code=500, detail="Error deleting image")


# ✅ DELETE ALL PRODUCT IMAGES
@router.delete("/{product_id}/images")
async def delete_all_product_images(
        product_id: int,
        db: Session = Depends(get_db),
        current_user: models.User = Depends(get_current_user)
):
    """Delete all product images"""
    try:
        product = db.query(models.Product).filter(
            models.Product.id == product_id,
            models.Product.farmer_id == current_user.id
        ).first()

        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # Get all product images
        product_images = db.query(models.ProductImage).filter(
            models.ProductImage.product_id == product_id
        ).all()

        # Delete files from storage
        for product_image in product_images:
            if product_image.image_url:
                # Remove the /media/ prefix to get the actual file path
                file_path = product_image.image_url.replace("/media/", "")
                full_path = os.path.join("media", file_path)
                if os.path.exists(full_path):
                    os.remove(full_path)

        # Delete all image records from database
        db.query(models.ProductImage).filter(
            models.ProductImage.product_id == product_id
        ).delete()

        db.commit()

        return {"message": "All images deleted successfully"}

    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        print(f"❌ Error deleting images: {str(e)}")
        raise HTTPException(status_code=500, detail="Error deleting images")