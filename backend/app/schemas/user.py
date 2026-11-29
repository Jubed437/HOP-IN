from typing import Optional, List
from pydantic import BaseModel, ConfigDict, field_validator

VALID_ROLES = {"passenger", "driver", "admin"}

class UserBase(BaseModel):
    phone: Optional[str] = None
    email: Optional[str] = None
    role: str = "passenger"

class UserCreate(UserBase):
    full_name: str
    password: Optional[str] = None

class UserProfileSchema(BaseModel):
    full_name: str
    avatar_url: Optional[str] = None
    gender: Optional[str] = None
    rating: float = 5.0
    total_rides: int = 0
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class UserResponse(BaseModel):
    id: str
    phone: Optional[str] = None
    email: Optional[str] = None
    role: str
    is_active: bool
    is_verified: bool
    profile: Optional[UserProfileSchema] = None

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

class OtpSendRequest(BaseModel):
    phone: str

class OtpVerifyRequest(BaseModel):
    phone: str
    otp: str

class DemoLoginRequest(BaseModel):
    role: str

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        if v not in VALID_ROLES:
            raise ValueError(f"role must be one of {VALID_ROLES}")
        return v

class NeonSessionRequest(BaseModel):
    name: str
    role: str = "passenger"
    phone: Optional[str] = None
