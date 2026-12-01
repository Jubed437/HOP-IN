from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy import create_engine, make_url
from app.core.config import settings


def _with_driver(database_url: str, driver: str):
    url = make_url(database_url)
    if url.get_backend_name() == "postgresql":
        query = dict(url.query)
        if driver == "asyncpg":
            query.pop("channel_binding", None)
            query.pop("sslmode", None)
        return url.set(drivername=f"postgresql+{driver}", query=query)
    return url


sync_database_url = (
    settings.SYNC_DATABASE_URL
    or settings.DATABASE_URL_UNPOOLED
    or settings.DATABASE_URL
)
async_connect_args = (
    {"check_same_thread": False}
    if "sqlite" in settings.DATABASE_URL
    else {"ssl": True}
    if make_url(settings.DATABASE_URL).query.get("sslmode") in {"require", "verify-ca", "verify-full"}
    else {}
)

# Async Engine for high performance FastAPI request handlers
async_engine = create_async_engine(
    _with_driver(settings.DATABASE_URL, "asyncpg"),
    echo=False,
    future=True,
    pool_pre_ping=True,
    pool_recycle=300,
    connect_args=async_connect_args,
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)

# Sync engine for Alembic migrations and synchronous tasks
sync_engine = create_engine(
    _with_driver(sync_database_url, "psycopg2"),
    echo=False,
    pool_pre_ping=True,
    pool_recycle=300,
    connect_args={"check_same_thread": False} if "sqlite" in sync_database_url else {},
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=sync_engine,
)

Base = declarative_base()

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
