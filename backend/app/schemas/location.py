from typing import Annotated, Optional

from pydantic import BaseModel, StringConstraints


class GeocodeRequest(BaseModel):
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=512)]


class GeocodeResponse(BaseModel):
    address: str
    lat: float
    lng: float
    city: Optional[str] = None
    postal_code: Optional[str] = None
