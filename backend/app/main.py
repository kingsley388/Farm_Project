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

from app.routers import auth, products, orders, wallet, payouts, payments
from app.database import engine, Base

# ✅ Create only ONE FastAPI instance
app = FastAPI(
    title="FarmConnect API",
    description="Nigerian Agricultural Marketplace Backend",
    version="1.0.0"
)

# ✅ Allow frontend origins (React / Vite dev servers)
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
]

# ✅ Add CORS middleware (MUST be before including routers)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,          # only allow these URLs
    allow_credentials=True,
    allow_methods=["*"],            # allow all HTTP methods
    allow_headers=["*"],            # allow all headers
)

# ✅ Mount static files (for uploaded images)
app.mount("/media", StaticFiles(directory="media"), name="media")

# ✅ Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ✅ Security setup
SECRET_KEY = "your-secret-key-change-in-production"
ALGORITHM = "HS256"
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# ✅ Ensure DB tables exist
Base.metadata.create_all(bind=engine)

# ✅ Exception handlers
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error", "error": str(exc)}
    )

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": exc.errors(), "body": exc.body}
    )

# ✅ Include routers (AFTER CORS)
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(products.router, prefix="/api/products", tags=["Products"])
app.include_router(orders.router, prefix="/api/orders", tags=["Orders"])
app.include_router(wallet.router, prefix="/api/wallet", tags=["Wallet"])
app.include_router(payouts.router, prefix="/api/payouts", tags=["Payouts"])
app.include_router(payments.router, prefix="/api/payments", tags=["Payments"])

# ✅ Health check endpoints
@app.get("/")
async def root():
    return {"message": "FarmConnect API is running on port 8002!"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "port": 8002}

@app.get("/api/health")
async def api_health_check():
    return {"status": "healthy", "message": "FarmConnect API is running on port 8002"}

# ✅ Run server
if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8002, reload=True)
