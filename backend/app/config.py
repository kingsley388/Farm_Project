# app/core/config.py
import os
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Paystack Configuration
    PAYSTACK_SECRET_KEY: str = os.getenv("PAYSTACK_SECRET_KEY", "sk_test_f8a7703298ef59c32cc8ed0d897a315b8cac2e98")
    PAYSTACK_PUBLIC_KEY: str = os.getenv("PAYSTACK_PUBLIC_KEY", "pk_test_96363f83eebdf49983d7b074b55f474787dfc099")
    PAYSTACK_BASE_URL: str = "https://api.paystack.co"

    # Application
    BACKEND_URL: str = os.getenv("BACKEND_URL", "http://localhost:8002")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173")


settings = Settings()