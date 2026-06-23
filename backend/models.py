from pydantic import BaseModel, Field
from typing import List, Optional


class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str
    role: str = "customer"


class LoginRequest(BaseModel):
    email: str
    password: str


class GoogleSessionRequest(BaseModel):
    session_id: str


class VendorCreateRequest(BaseModel):
    name: str
    description: str = ""
    latitude: float = 0.0
    longitude: float = 0.0


class VendorUpdateRequest(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    images: Optional[List[str]] = None


class LocationUpdateRequest(BaseModel):
    latitude: float
    longitude: float
    address: Optional[str] = None


class AddressUpdateRequest(BaseModel):
    address: str


class MenuItemRequest(BaseModel):
    name: str
    price: float
    category: str = "snack"
    is_veg: bool = True
    image: Optional[str] = ""
    description: Optional[str] = ""


class ReviewRequest(BaseModel):
    rating: int
    comment: str = ""
