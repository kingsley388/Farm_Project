# app/main.py
import sys
from pathlib import Path
from fastapi import FastAPI, Request, status, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from passlib.context import CryptContext
import logging
import uvicorn
import traceback
# In your main.py
# app/main.py
from fastapi import FastAPI
from app.routers import auth, products, orders, wallet, payouts, payments  # Make sure payments is imported

app = FastAPI()

# Include all routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(products.router, prefix="/api/products", tags=["Products"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(wallet.router, prefix="/api/wallet", tags=["Wallet"])
app.include_router(payouts.router, prefix="/api/payouts", tags=["Payouts"])
app.include_router(payments.router, prefix="/api/payments", tags=["Payments"])  # Add this line

# Include payment router

# Add the backend directory to Python path to fix imports when running directly
backend_dir = Path(__file__).parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Security setup
SECRET_KEY = "your-secret-key-change-in-production"
ALGORITHM = "HS256"
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

from app.database import engine, Base
from app.routers import auth, products, orders, wallet, payouts

# Create tables
Base.metadata.create_all(bind=engine)

# ✅ CREATE ONLY ONE FastAPI APP
app = FastAPI(
    title="FarmConnect API",
    description="Nigerian Agricultural Marketplace Backend",
    version="1.0.0"
)

# ✅ CORS MIDDLEWARE - SIMPLIFIED AND ONLY ONCE
origins = [
    "http://localhost:5173",   # for Vite
    "http://127.0.0.1:5173",
    "http://localhost:3000",   # for React dev server
    "http://127.0.0.1:3000",
    "http://localhost:5174",   # Vite alternate port
    "http://127.0.0.1:5174",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# ✅ MOUNT STATIC FILES FOR IMAGE UPLOADS - THIS IS CRITICAL FOR IMAGES
app.mount("/media", StaticFiles(directory="media"), name="media")

# ✅ GLOBAL EXCEPTION HANDLER
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Global exception handler"""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error", "error": str(exc)}
    )

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    """Handle HTTP exceptions"""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail}
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handle validation errors"""
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": exc.errors(), "body": exc.body}
    )

# ✅ INCLUDE ROUTERS
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(products.router, prefix="/api/products", tags=["Products"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(wallet.router, prefix="/api/wallet", tags=["Wallet"])
app.include_router(payouts.router, prefix="/api/payouts", tags=["Payouts"])

# ✅ HEALTH CHECK ENDPOINTS
@app.get("/")
async def root():
    return {"message": "FarmConnect API is running on port 8002!"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "port": 8002}

@app.get("/api/health")
async def api_health_check():
    return {"status": "healthy", "message": "FarmConnect API is running on port 8002"}

# ✅ ADD THIS TO RUN ON PORT 8002
if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8002, reload=True)