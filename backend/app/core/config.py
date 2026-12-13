from pathlib import Path
from typing import List, Optional
from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    PROJECT_NAME: str = "GOHOP Mobility Engine"
    API_V1_STR: str = "/api/v1"
    DEBUG: bool = True
    ENVIRONMENT: str = "development"

    # CORS
    ALLOWED_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "http://localhost:8083",
        "http://127.0.0.1:8083",
        "http://localhost:19000",
        "http://localhost:19006",
        "http://127.0.0.1:19006",
        "http://10.0.2.2:8000",
        "exp://localhost:19000",
    ]

    # JWT Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 525600
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str = "gohop_db"
    
    # Defaults to SQLite if postgres is not yet spun up
    DATABASE_URL: str = "sqlite+aiosqlite:///./gohop.db"
    DATABASE_URL_UNPOOLED: Optional[str] = None
    SYNC_DATABASE_URL: Optional[str] = None

    # Neon Managed Auth
    NEON_AUTH_BASE_URL: Optional[str] = None
    NEON_AUTH_JWKS_URL: Optional[str] = None

    # Services
    PAYMENT_PROVIDER: str = "mock"
    ENABLE_MOCK_LOCATION_BROADCAST: bool = True
    GOOGLE_MAPS_API_KEY: SecretStr = SecretStr("")

    # SMS Gateway (MSG91)
    MSG91_AUTH_KEY: str = ""
    MSG91_TEMPLATE_ID: str = ""
    MSG91_SENDER_ID: str = "GOHOP"

    model_config = SettingsConfigDict(
        env_file=(
            PROJECT_ROOT / ".env.local",
            PROJECT_ROOT / ".env",
            PROJECT_ROOT / "backend" / ".env",
        ),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="allow",
    )

settings = Settings()
