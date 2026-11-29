from datetime import datetime, timedelta, timezone
import asyncio
import time
from typing import Any, Optional, Union
import httpx
import jwt as pyjwt
from jwt import PyJWK, PyJWTError
from jose import jwt, JWTError
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
_jwks_cache: dict[str, Any] = {"expires_at": 0.0, "keys": []}
_jwks_lock = asyncio.Lock()

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)

def create_access_token(subject: Union[str, Any], role: str, expires_delta: Optional[timedelta] = None) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {
        "exp": expire,
        "sub": str(subject),
        "role": role,
        "type": "access",
    }
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def create_refresh_token(subject: Union[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        
    to_encode = {
        "exp": expire,
        "sub": str(subject),
        "type": "refresh",
    }
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])

bearer_scheme = HTTPBearer(auto_error=False)

async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme), db: AsyncSession = None):
    """Decodes JWT and returns the user_id and role. Import db via endpoint dependency."""
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    try:
        payload = decode_token(credentials.credentials)
        user_id: str = payload.get("sub")
        role: str = payload.get("role", "passenger")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        return {"user_id": user_id, "role": role}
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

def _legacy_get_current_user_dep():
    """Returns a FastAPI dependency that extracts user_id + role from JWT Bearer token."""
    async def _dep(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)):
        if not credentials:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
        try:
            payload = decode_token(credentials.credentials)
            user_id: str = payload.get("sub")
            role: str = payload.get("role", "passenger")
            if not user_id:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
            return {"user_id": user_id, "role": role}
        except JWTError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    return _dep


async def verify_neon_auth_token(token: str) -> dict[str, Any]:
    if not settings.NEON_AUTH_BASE_URL or not settings.NEON_AUTH_JWKS_URL:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Neon Auth is not configured",
        )

    try:
        header = pyjwt.get_unverified_header(token)
    except PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc
    key_id = header.get("kid")
    if not key_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token has no signing key")

    if _jwks_cache["expires_at"] <= time.monotonic():
        async with _jwks_lock:
            if _jwks_cache["expires_at"] <= time.monotonic():
                try:
                    async with httpx.AsyncClient(timeout=5.0) as client:
                        response = await client.get(settings.NEON_AUTH_JWKS_URL)
                        response.raise_for_status()
                        keys = response.json().get("keys", [])
                except (httpx.HTTPError, ValueError) as exc:
                    raise HTTPException(
                        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                        detail="Could not retrieve Neon Auth signing keys",
                    ) from exc
                _jwks_cache.update(keys=keys, expires_at=time.monotonic() + 300)

    signing_key = next((key for key in _jwks_cache["keys"] if key.get("kid") == key_id), None)
    if not signing_key:
        _jwks_cache["expires_at"] = 0.0
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unknown token signing key")

    try:
        key = PyJWK.from_dict(signing_key).key
        return pyjwt.decode(
            token,
            key,
            algorithms=["EdDSA"],
            issuer=settings.NEON_AUTH_BASE_URL,
            options={"verify_aud": False},
        )
    except (PyJWTError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired Neon Auth token") from exc


async def get_neon_auth_identity(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
) -> dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    return await verify_neon_auth_token(credentials.credentials)


def get_current_user_dep():
    """Resolve legacy app tokens and Neon Auth tokens to GOHOP user records."""
    async def _dep(
        credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
        db: AsyncSession = Depends(get_db),
    ):
        if not credentials:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

        try:
            unverified = jwt.get_unverified_claims(credentials.credentials)
        except JWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token") from exc

        if unverified.get("iss"):
            identity = await verify_neon_auth_token(credentials.credentials)
            email = identity.get("email")
            if not email:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Neon Auth token has no email")
            result = await db.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()
            if not user:
                raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account profile is not initialized")
            return {"user_id": user.id, "role": user.role}

        try:
            payload = decode_token(credentials.credentials)
        except JWTError as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token") from exc
        user_id = payload.get("sub")
        if not user_id:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        return {"user_id": user_id, "role": payload.get("role", "passenger")}

    return _dep
