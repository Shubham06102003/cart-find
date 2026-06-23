from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

from fastapi import FastAPI, APIRouter, Request, HTTPException, WebSocket, WebSocketDisconnect, Query
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import bcrypt
import jwt
import httpx
import json as json_lib
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
from contextlib import asynccontextmanager
from math import radians, cos, sin, asin, sqrt
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

# Config
JWT_SECRET = os.environ.get("JWT_SECRET", "fallback-secret-change-me")
JWT_ALGORITHM = "HS256"
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ.get("DB_NAME", "street_food_db")
STRIPE_API_KEY = os.environ.get("STRIPE_API_KEY", "")
EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY", "")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# ============ WEBSOCKET MANAGER ============
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for conn in self.active_connections:
            try:
                await conn.send_json(message)
            except Exception:
                pass

ws_manager = ConnectionManager()

# ============ AUTH UTILITIES ============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))

def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "access"
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = None
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"user_id": payload["sub"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# ============ HELPERS ============
def haversine(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * asin(sqrt(a)) * 6371

# ============ PYDANTIC MODELS ============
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

# ============ SEED DATA ============
async def seed_data():
    vendor_count = await db.vendors.count_documents({})
    if vendor_count > 0:
        logger.info("Data already seeded, skipping.")
        return

    logger.info("Seeding demo data...")

    vendors_users = [
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "Sharma Ji Momos", "email": "sharma.momos@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "Vada Pav King", "email": "vadapav.king@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "Raju Chaat Corner", "email": "raju.chaat@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "South Indian Express", "email": "south.indian@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "Biryani Brothers", "email": "biryani.bros@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
        {"user_id": f"vendor_{uuid.uuid4().hex[:12]}", "name": "Fresh Juice Paradise", "email": "fresh.juice@demo.com", "password_hash": hash_password("demo123"), "role": "vendor", "created_at": datetime.now(timezone.utc)},
    ]
    await db.users.insert_many(vendors_users)

    vendor_profiles = [
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[0]["user_id"], "name": "Sharma Ji Momos", "description": "Famous steamed & fried momos since 2005. Best chicken and paneer momos in town!", "images": [], "location": {"type": "Point", "coordinates": [77.2090, 28.6139]}, "latitude": 28.6139, "longitude": 77.2090, "is_active": True, "rating": 4.5, "total_reviews": 128, "total_views": 3500, "created_at": datetime.now(timezone.utc)},
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[1]["user_id"], "name": "Vada Pav King", "description": "Authentic Mumbai-style vada pav with special chutneys. Taste the real street flavor!", "images": [], "location": {"type": "Point", "coordinates": [77.2150, 28.6180]}, "latitude": 28.6180, "longitude": 77.2150, "is_active": True, "rating": 4.3, "total_reviews": 95, "total_views": 2800, "created_at": datetime.now(timezone.utc)},
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[2]["user_id"], "name": "Raju Chaat Corner", "description": "Golgappe, papdi chaat, aloo tikki and more! Fresh ingredients, amazing taste.", "images": [], "location": {"type": "Point", "coordinates": [77.2020, 28.6100]}, "latitude": 28.6100, "longitude": 77.2020, "is_active": True, "rating": 4.7, "total_reviews": 210, "total_views": 5200, "created_at": datetime.now(timezone.utc)},
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[3]["user_id"], "name": "South Indian Express", "description": "Crispy dosa, fluffy idli, steaming sambhar. South Indian comfort food at its best!", "images": [], "location": {"type": "Point", "coordinates": [77.2200, 28.6200]}, "latitude": 28.6200, "longitude": 77.2200, "is_active": True, "rating": 4.4, "total_reviews": 76, "total_views": 1900, "created_at": datetime.now(timezone.utc)},
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[4]["user_id"], "name": "Biryani Brothers", "description": "Dum biryani cooked to perfection. Chicken, mutton & veg options available.", "images": [], "location": {"type": "Point", "coordinates": [77.1980, 28.6080]}, "latitude": 28.6080, "longitude": 77.1980, "is_active": False, "rating": 4.6, "total_reviews": 150, "total_views": 4100, "created_at": datetime.now(timezone.utc)},
        {"vendor_id": f"vnd_{uuid.uuid4().hex[:12]}", "user_id": vendors_users[5]["user_id"], "name": "Fresh Juice Paradise", "description": "100% natural fresh fruit juices and smoothies. No added sugar!", "images": [], "location": {"type": "Point", "coordinates": [77.2110, 28.6160]}, "latitude": 28.6160, "longitude": 77.2110, "is_active": True, "rating": 4.2, "total_reviews": 45, "total_views": 1200, "created_at": datetime.now(timezone.utc)},
    ]
    await db.vendors.insert_many(vendor_profiles)

    menu_items = [
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[0]["vendor_id"], "name": "Steamed Chicken Momos", "price": 80, "category": "momos", "is_veg": False, "description": "Juicy chicken momos steamed to perfection", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[0]["vendor_id"], "name": "Fried Paneer Momos", "price": 90, "category": "momos", "is_veg": True, "description": "Crispy fried momos with paneer filling", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[0]["vendor_id"], "name": "Tandoori Momos", "price": 120, "category": "momos", "is_veg": False, "description": "Spicy tandoori chicken momos with mayo", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[1]["vendor_id"], "name": "Classic Vada Pav", "price": 30, "category": "snack", "is_veg": True, "description": "Mumbai's iconic street food", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[1]["vendor_id"], "name": "Cheese Vada Pav", "price": 50, "category": "snack", "is_veg": True, "description": "Extra cheesy vada pav", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[1]["vendor_id"], "name": "Misal Pav", "price": 60, "category": "snack", "is_veg": True, "description": "Spicy misal with fresh pav", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[2]["vendor_id"], "name": "Golgappe (6 pcs)", "price": 40, "category": "chaat", "is_veg": True, "description": "Crispy puris with tangy water", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[2]["vendor_id"], "name": "Papdi Chaat", "price": 60, "category": "chaat", "is_veg": True, "description": "Loaded papdi with chutneys and curd", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[2]["vendor_id"], "name": "Aloo Tikki", "price": 50, "category": "chaat", "is_veg": True, "description": "Crispy potato tikki with toppings", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[3]["vendor_id"], "name": "Masala Dosa", "price": 70, "category": "south_indian", "is_veg": True, "description": "Crispy dosa with potato masala", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[3]["vendor_id"], "name": "Idli Sambhar (4 pcs)", "price": 50, "category": "south_indian", "is_veg": True, "description": "Soft idlis with hot sambhar and chutneys", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[3]["vendor_id"], "name": "Medu Vada", "price": 40, "category": "south_indian", "is_veg": True, "description": "Crispy urad dal vada", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[4]["vendor_id"], "name": "Chicken Dum Biryani", "price": 180, "category": "biryani", "is_veg": False, "description": "Slow-cooked dum biryani with tender chicken", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[4]["vendor_id"], "name": "Veg Biryani", "price": 140, "category": "biryani", "is_veg": True, "description": "Fragrant veg biryani with mixed vegetables", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[4]["vendor_id"], "name": "Raita", "price": 30, "category": "sides", "is_veg": True, "description": "Cool yogurt raita", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[5]["vendor_id"], "name": "Mango Shake", "price": 60, "category": "drinks", "is_veg": True, "description": "Fresh alphonso mango shake", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[5]["vendor_id"], "name": "Mixed Fruit Juice", "price": 70, "category": "drinks", "is_veg": True, "description": "Blend of seasonal fruits", "image": "", "created_at": datetime.now(timezone.utc)},
        {"item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_profiles[5]["vendor_id"], "name": "Sugarcane Juice", "price": 40, "category": "drinks", "is_veg": True, "description": "Fresh pressed sugarcane juice", "image": "", "created_at": datetime.now(timezone.utc)},
    ]
    await db.menu_items.insert_many(menu_items)

    customer = {
        "user_id": f"user_{uuid.uuid4().hex[:12]}",
        "name": "Demo Customer",
        "email": "customer@demo.com",
        "password_hash": hash_password("demo123"),
        "role": "customer",
        "created_at": datetime.now(timezone.utc)
    }
    await db.users.insert_one(customer)

    # Write test credentials
    creds_path = Path("/app/memory/test_credentials.md")
    creds_path.parent.mkdir(parents=True, exist_ok=True)
    creds_path.write_text(
        "# Test Credentials\n\n"
        "## Customer Account\n"
        "- Email: customer@demo.com\n"
        "- Password: demo123\n"
        "- Role: customer\n\n"
        "## Vendor Accounts\n"
        "- Email: sharma.momos@demo.com | Password: demo123 | Role: vendor\n"
        "- Email: vadapav.king@demo.com | Password: demo123 | Role: vendor\n"
        "- Email: raju.chaat@demo.com | Password: demo123 | Role: vendor\n\n"
        "## Auth Endpoints\n"
        "- POST /api/auth/register\n"
        "- POST /api/auth/login\n"
        "- GET /api/auth/me\n"
        "- POST /api/auth/logout\n"
        "- POST /api/auth/google-session\n"
    )
    logger.info("Demo data seeded successfully!")

async def create_indexes():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.vendors.create_index("vendor_id", unique=True)
    await db.vendors.create_index("user_id")
    await db.vendors.create_index([("location", "2dsphere")])
    await db.vendors.create_index([("name", "text"), ("description", "text")])
    await db.menu_items.create_index("vendor_id")
    await db.menu_items.create_index("item_id", unique=True)
    await db.menu_items.create_index([("name", "text")])
    await db.reviews.create_index("vendor_id")
    await db.reviews.create_index("review_id", unique=True)
    await db.favorites.create_index([("user_id", 1), ("vendor_id", 1)], unique=True)
    logger.info("Indexes created")

# ============ APP LIFESPAN ============
@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_indexes()
    await seed_data()
    yield
    client.close()

app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")

# ============ AUTH ROUTES ============
@api_router.post("/auth/register")
async def register(req: RegisterRequest):
    email = req.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user_id = f"user_{uuid.uuid4().hex[:12]}"
    user_doc = {
        "user_id": user_id,
        "name": req.name.strip(),
        "email": email,
        "password_hash": hash_password(req.password),
        "role": req.role,
        "created_at": datetime.now(timezone.utc)
    }
    await db.users.insert_one(user_doc)

    if req.role == "vendor":
        vendor_doc = {
            "vendor_id": f"vnd_{uuid.uuid4().hex[:12]}",
            "user_id": user_id,
            "name": req.name.strip(),
            "description": "",
            "images": [],
            "location": {"type": "Point", "coordinates": [0, 0]},
            "latitude": 0,
            "longitude": 0,
            "is_active": False,
            "rating": 0,
            "total_reviews": 0,
            "total_views": 0,
            "created_at": datetime.now(timezone.utc)
        }
        await db.vendors.insert_one(vendor_doc)

    token = create_access_token(user_id, email, req.role)
    return {
        "token": token,
        "user": {"user_id": user_id, "name": req.name.strip(), "email": email, "role": req.role}
    }

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    email = req.email.lower().strip()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not verify_password(req.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user["user_id"], email, user["role"])
    user_data = {k: v for k, v in user.items() if k != "password_hash"}
    return {"token": token, "user": user_data}

@api_router.post("/auth/google-session")
async def google_session(req: GoogleSessionRequest):
    try:
        async with httpx.AsyncClient() as http_client:
            resp = await http_client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": req.session_id}
            )
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            session_data = resp.json()
    except httpx.RequestError:
        raise HTTPException(status_code=500, detail="Auth service unavailable")

    email = session_data["email"].lower()
    name = session_data.get("name", "")
    picture = session_data.get("picture", "")

    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user:
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user_doc = {
            "user_id": user_id, "name": name, "email": email,
            "password_hash": "", "role": "customer", "picture": picture,
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(user_doc)
        user = {k: v for k, v in user_doc.items() if k != "_id"}
    else:
        user_id = user["user_id"]
        await db.users.update_one({"user_id": user_id}, {"$set": {"name": name or user.get("name", ""), "picture": picture}})

    token = create_access_token(user.get("user_id", user_id), email, user.get("role", "customer"))
    user_data = {k: v for k, v in user.items() if k not in ("password_hash", "_id")}
    return {"token": token, "user": user_data}

@api_router.get("/auth/me")
async def get_me(request: Request):
    return await get_current_user(request)

@api_router.post("/auth/logout")
async def logout():
    return {"message": "Logged out successfully"}

# ============ VENDOR ROUTES ============
@api_router.get("/vendors/nearby")
async def get_nearby_vendors(
    lat: float = Query(default=28.6139),
    lng: float = Query(default=77.2090),
    radius: float = Query(default=10)
):
    radius_meters = radius * 1000
    query = {
        "is_active": True,
        "location": {
            "$nearSphere": {
                "$geometry": {"type": "Point", "coordinates": [lng, lat]},
                "$maxDistance": radius_meters
            }
        }
    }
    vendors = await db.vendors.find(query, {"_id": 0}).to_list(50)
    for v in vendors:
        v["distance_km"] = round(haversine(lat, lng, v.get("latitude", 0), v.get("longitude", 0)), 2)

    vendor_ids = [v["vendor_id"] for v in vendors]
    if vendor_ids:
        await db.vendors.update_many({"vendor_id": {"$in": vendor_ids}}, {"$inc": {"total_views": 1}})
    return vendors

@api_router.get("/vendors/all")
async def get_all_vendors():
    vendors = await db.vendors.find({"is_active": True}, {"_id": 0}).to_list(100)
    return vendors

@api_router.get("/vendors/my-profile")
async def get_my_vendor_profile(request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor profile not found")
    return vendor

@api_router.get("/vendors/{vendor_id}")
async def get_vendor_detail(vendor_id: str):
    vendor = await db.vendors.find_one({"vendor_id": vendor_id}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    await db.vendors.update_one({"vendor_id": vendor_id}, {"$inc": {"total_views": 1}})
    menu = await db.menu_items.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)
    reviews = await db.reviews.find({"vendor_id": vendor_id}, {"_id": 0}).sort("created_at", -1).to_list(50)
    vendor["menu"] = menu
    vendor["reviews"] = reviews
    return vendor

@api_router.post("/vendors")
async def create_vendor(req: VendorCreateRequest, request: Request):
    user = await get_current_user(request)
    existing = await db.vendors.find_one({"user_id": user["user_id"]})
    if existing:
        raise HTTPException(status_code=400, detail="Vendor profile already exists")

    vendor_id = f"vnd_{uuid.uuid4().hex[:12]}"
    vendor_doc = {
        "vendor_id": vendor_id, "user_id": user["user_id"],
        "name": req.name.strip(), "description": req.description,
        "images": [],
        "location": {"type": "Point", "coordinates": [req.longitude, req.latitude]},
        "latitude": req.latitude, "longitude": req.longitude,
        "is_active": False, "rating": 0, "total_reviews": 0, "total_views": 0,
        "created_at": datetime.now(timezone.utc)
    }
    await db.vendors.insert_one(vendor_doc)
    await db.users.update_one({"user_id": user["user_id"]}, {"$set": {"role": "vendor"}})
    vendor_doc.pop("_id", None)
    return vendor_doc

# ============ VENDOR ADDRESS UPDATE ============
class AddressUpdateRequest(BaseModel):
    address: str

@api_router.put("/vendors/update-address")
async def update_vendor_address(req: AddressUpdateRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(404, "Vendor profile not found")
    await db.vendors.update_one({"user_id": user["user_id"]}, {"$set": {"address": req.address}})
    return {"message": "Address updated", "address": req.address}

@api_router.put("/vendors/{vendor_id}")
async def update_vendor(vendor_id: str, req: VendorUpdateRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found or not authorized")
    update = {}
    if req.name is not None:
        update["name"] = req.name
    if req.description is not None:
        update["description"] = req.description
    if req.images is not None:
        update["images"] = req.images
    if update:
        await db.vendors.update_one({"vendor_id": vendor_id}, {"$set": update})
    updated = await db.vendors.find_one({"vendor_id": vendor_id}, {"_id": 0})
    return updated

@api_router.post("/vendors/update-location")
async def update_vendor_location(req: LocationUpdateRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor profile not found")
    await db.vendors.update_one(
        {"user_id": user["user_id"]},
        {"$set": {
            "latitude": req.latitude, "longitude": req.longitude,
            "location": {"type": "Point", "coordinates": [req.longitude, req.latitude]},
            "address": req.address or "",
            "location_updated_at": datetime.now(timezone.utc)
        }}
    )
    await ws_manager.broadcast({
        "type": "vendor_location_update",
        "vendor_id": vendor["vendor_id"],
        "latitude": req.latitude, "longitude": req.longitude
    })
    return {"message": "Location updated", "latitude": req.latitude, "longitude": req.longitude}

@api_router.post("/vendors/toggle-active")
async def toggle_vendor_active(request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor profile not found")
    new_status = not vendor.get("is_active", False)
    await db.vendors.update_one({"user_id": user["user_id"]}, {"$set": {"is_active": new_status}})
    await ws_manager.broadcast({
        "type": "vendor_status_update",
        "vendor_id": vendor["vendor_id"],
        "is_active": new_status
    })
    return {"message": f"Vendor is now {'active' if new_status else 'inactive'}", "is_active": new_status}

@api_router.get("/vendors/{vendor_id}/analytics")
async def get_vendor_analytics(vendor_id: str, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found or not authorized")
    menu_items = await db.menu_items.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)
    reviews = await db.reviews.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)
    rating_dist = {1: 0, 2: 0, 3: 0, 4: 0, 5: 0}
    for r in reviews:
        rating_dist[min(5, max(1, r.get("rating", 5)))] += 1
    return {
        "vendor": vendor,
        "total_views": vendor.get("total_views", 0),
        "total_reviews": len(reviews),
        "average_rating": vendor.get("rating", 0),
        "rating_distribution": rating_dist,
        "menu_items": menu_items,
        "recent_reviews": reviews[:5]
    }

# ============ MENU ROUTES ============
@api_router.get("/vendors/{vendor_id}/menu")
async def get_vendor_menu(vendor_id: str):
    return await db.menu_items.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)

@api_router.post("/vendors/{vendor_id}/menu")
async def add_menu_item(vendor_id: str, req: MenuItemRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found or not authorized")
    item_doc = {
        "item_id": f"item_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_id,
        "name": req.name.strip(), "price": req.price, "category": req.category,
        "is_veg": req.is_veg, "description": req.description or "",
        "image": req.image or "", "created_at": datetime.now(timezone.utc)
    }
    await db.menu_items.insert_one(item_doc)
    item_doc.pop("_id", None)
    return item_doc

@api_router.put("/menu/{item_id}")
async def update_menu_item(item_id: str, req: MenuItemRequest, request: Request):
    user = await get_current_user(request)
    item = await db.menu_items.find_one({"item_id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    vendor = await db.vendors.find_one({"vendor_id": item["vendor_id"], "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.menu_items.update_one({"item_id": item_id}, {"$set": {
        "name": req.name.strip(), "price": req.price, "category": req.category,
        "is_veg": req.is_veg, "description": req.description or "", "image": req.image or ""
    }})
    return await db.menu_items.find_one({"item_id": item_id}, {"_id": 0})

@api_router.delete("/menu/{item_id}")
async def delete_menu_item(item_id: str, request: Request):
    user = await get_current_user(request)
    item = await db.menu_items.find_one({"item_id": item_id})
    if not item:
        raise HTTPException(status_code=404, detail="Menu item not found")
    vendor = await db.vendors.find_one({"vendor_id": item["vendor_id"], "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(status_code=403, detail="Not authorized")
    await db.menu_items.delete_one({"item_id": item_id})
    return {"message": "Item deleted"}

# ============ REVIEW ROUTES ============
@api_router.get("/vendors/{vendor_id}/reviews")
async def get_vendor_reviews(vendor_id: str):
    return await db.reviews.find({"vendor_id": vendor_id}, {"_id": 0}).sort("created_at", -1).to_list(100)

@api_router.post("/vendors/{vendor_id}/reviews")
async def add_review(vendor_id: str, req: ReviewRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    existing = await db.reviews.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]})
    if existing:
        await db.reviews.update_one(
            {"vendor_id": vendor_id, "user_id": user["user_id"]},
            {"$set": {"rating": min(5, max(1, req.rating)), "comment": req.comment, "updated_at": datetime.now(timezone.utc)}}
        )
    else:
        await db.reviews.insert_one({
            "review_id": f"rev_{uuid.uuid4().hex[:12]}", "vendor_id": vendor_id,
            "user_id": user["user_id"], "user_name": user.get("name", "Anonymous"),
            "rating": min(5, max(1, req.rating)), "comment": req.comment,
            "created_at": datetime.now(timezone.utc)
        })
    all_reviews = await db.reviews.find({"vendor_id": vendor_id}).to_list(1000)
    if all_reviews:
        avg = sum(r["rating"] for r in all_reviews) / len(all_reviews)
        await db.vendors.update_one({"vendor_id": vendor_id}, {"$set": {"rating": round(avg, 1), "total_reviews": len(all_reviews)}})
    return {"message": "Review submitted"}

# ============ SEARCH ROUTES ============
@api_router.get("/search")
async def search(q: str = Query(default="")):
    if not q.strip():
        return {"vendors": [], "menu_items": []}
    vendors = await db.vendors.find(
        {"$text": {"$search": q}, "is_active": True},
        {"_id": 0, "score": {"$meta": "textScore"}}
    ).sort([("score", {"$meta": "textScore"})]).to_list(20)
    menu_items = await db.menu_items.find(
        {"$text": {"$search": q}},
        {"_id": 0, "score": {"$meta": "textScore"}}
    ).sort([("score", {"$meta": "textScore"})]).to_list(20)
    if menu_items:
        vids = list(set(i["vendor_id"] for i in menu_items))
        vmap = {}
        for v in await db.vendors.find({"vendor_id": {"$in": vids}}, {"_id": 0}).to_list(100):
            vmap[v["vendor_id"]] = v["name"]
        for i in menu_items:
            i["vendor_name"] = vmap.get(i["vendor_id"], "Unknown")
    return {"vendors": vendors, "menu_items": menu_items}

# ============ FAVORITES ROUTES ============
@api_router.get("/favorites")
async def get_favorites(request: Request):
    user = await get_current_user(request)
    favs = await db.favorites.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(100)
    vids = [f["vendor_id"] for f in favs]
    if not vids:
        return []
    return await db.vendors.find({"vendor_id": {"$in": vids}}, {"_id": 0}).to_list(100)

@api_router.post("/favorites/{vendor_id}")
async def toggle_favorite(vendor_id: str, request: Request):
    user = await get_current_user(request)
    existing = await db.favorites.find_one({"user_id": user["user_id"], "vendor_id": vendor_id})
    if existing:
        await db.favorites.delete_one({"user_id": user["user_id"], "vendor_id": vendor_id})
        return {"favorited": False}
    await db.favorites.insert_one({"user_id": user["user_id"], "vendor_id": vendor_id, "created_at": datetime.now(timezone.utc)})
    return {"favorited": True}

@api_router.get("/favorites/check/{vendor_id}")
async def check_favorite(vendor_id: str, request: Request):
    user = await get_current_user(request)
    existing = await db.favorites.find_one({"user_id": user["user_id"], "vendor_id": vendor_id})
    return {"favorited": bool(existing)}

# ============ WEBSOCKET ============
@api_router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)

# ============ STRIPE PROMOTION ============
PROMOTION_PACKAGES = {"monthly": 499.00}

@api_router.post("/payments/promote")
async def create_promotion_checkout(request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(404, "Vendor not found")

    try:
        body = await request.json()
    except Exception:
        body = {}
    origin_url = body.get("origin_url", "")
    if not origin_url:
        # Derive from request headers as fallback
        origin_header = request.headers.get("origin", "")
        referer = request.headers.get("referer", "")
        if origin_header:
            origin_url = origin_header
        elif referer:
            from urllib.parse import urlparse
            parsed = urlparse(referer)
            origin_url = f"{parsed.scheme}://{parsed.netloc}"
        else:
            host_url = str(request.base_url).rstrip("/")
            origin_url = host_url

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)

    success_url = f"{origin_url}?payment_status=success&session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}?payment_status=cancelled"

    checkout_req = CheckoutSessionRequest(
        amount=PROMOTION_PACKAGES["monthly"],
        currency="inr",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={"vendor_id": vendor["vendor_id"], "user_id": user["user_id"], "type": "vendor_promotion"}
    )
    session = await stripe_checkout.create_checkout_session(checkout_req)

    await db.payment_transactions.insert_one({
        "transaction_id": f"txn_{uuid.uuid4().hex[:12]}",
        "session_id": session.session_id,
        "vendor_id": vendor["vendor_id"],
        "user_id": user["user_id"],
        "amount": PROMOTION_PACKAGES["monthly"],
        "currency": "inr",
        "type": "vendor_promotion",
        "payment_status": "pending",
        "created_at": datetime.now(timezone.utc)
    })
    return {"checkout_url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def check_payment_status(session_id: str, request: Request):
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        raise HTTPException(404, "Transaction not found")
    if txn["payment_status"] == "paid":
        return txn

    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    status = await stripe_checkout.get_checkout_status(session_id)

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {"$set": {"payment_status": status.payment_status, "status": status.status, "updated_at": datetime.now(timezone.utc)}}
    )
    if status.payment_status == "paid":
        existing = await db.payment_transactions.find_one({"session_id": session_id, "promotion_applied": True})
        if not existing:
            promotion_end = datetime.now(timezone.utc) + timedelta(days=30)
            await db.vendors.update_one(
                {"vendor_id": txn["vendor_id"]},
                {"$set": {"is_promoted": True, "promotion_expires_at": promotion_end.isoformat()}}
            )
            await db.payment_transactions.update_one({"session_id": session_id}, {"$set": {"promotion_applied": True}})

    return await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        event = await stripe_checkout.handle_webhook(body, sig)
        if event.payment_status == "paid":
            await db.payment_transactions.update_one(
                {"session_id": event.session_id},
                {"$set": {"payment_status": "paid", "event_id": event.event_id}}
            )
            txn = await db.payment_transactions.find_one({"session_id": event.session_id})
            if txn and txn.get("type") == "vendor_promotion" and not txn.get("promotion_applied"):
                promotion_end = datetime.now(timezone.utc) + timedelta(days=30)
                await db.vendors.update_one(
                    {"vendor_id": txn["vendor_id"]},
                    {"$set": {"is_promoted": True, "promotion_expires_at": promotion_end.isoformat()}}
                )
                await db.payment_transactions.update_one({"session_id": event.session_id}, {"$set": {"promotion_applied": True}})
    except Exception as e:
        logger.error(f"Stripe webhook error: {e}")
    return {"status": "ok"}

# ============ AI FEEDBACK ============
@api_router.post("/vendors/{vendor_id}/ai-feedback")
async def generate_ai_feedback(vendor_id: str, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]}, {"_id": 0})
    if not vendor:
        raise HTTPException(404, "Vendor not found or unauthorized")

    reviews = await db.reviews.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)
    menu = await db.menu_items.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)

    reviews_text = "\n".join([f"- Rating: {r['rating']}/5 - {r.get('comment', 'No comment')}" for r in reviews]) or "No reviews yet"
    menu_text = "\n".join([f"- {m['name']}: Rs.{m['price']} ({'Veg' if m['is_veg'] else 'Non-Veg'})" for m in menu]) or "No menu items"

    prompt = f"""Analyze this street food vendor's business and provide a concise growth report.

VENDOR: {vendor['name']}
DESCRIPTION: {vendor.get('description', 'N/A')}
RATING: {vendor.get('rating', 0)}/5 ({vendor.get('total_reviews', 0)} reviews)
TOTAL VIEWS: {vendor.get('total_views', 0)}
STATUS: {'Active' if vendor.get('is_active') else 'Inactive'}
PROMOTED: {'Yes' if vendor.get('is_promoted') else 'No'}

MENU:
{menu_text}

CUSTOMER REVIEWS:
{reviews_text}

Provide:
1. **Performance Summary** (2-3 sentences)
2. **Strengths** (bullet points)
3. **Areas for Improvement** (actionable suggestions)
4. **Menu Optimization** (pricing, missing items)
5. **Growth Strategy** (attract more customers)
6. **Sentiment Analysis** (from reviews)

Keep it practical for an Indian street food vendor."""

    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"feedback_{vendor_id}_{uuid.uuid4().hex[:8]}",
            system_message="You are an expert Indian street food business consultant. Give concise, actionable advice."
        ).with_model("gemini", "gemini-3-flash-preview")

        response = await chat.send_message(UserMessage(text=prompt))
    except Exception as e:
        error_msg = str(e)
        logger.error(f"AI feedback generation failed: {error_msg}")
        if "budget" in error_msg.lower() or "exceeded" in error_msg.lower():
            raise HTTPException(503, "AI service budget exceeded. Please try again later or add balance to your Universal Key.")
        raise HTTPException(503, f"AI service temporarily unavailable: {error_msg}")

    await db.ai_feedbacks.insert_one({
        "feedback_id": f"fb_{uuid.uuid4().hex[:12]}",
        "vendor_id": vendor_id,
        "feedback": response,
        "created_at": datetime.now(timezone.utc)
    })
    return {"feedback": response}

@api_router.get("/vendors/{vendor_id}/ai-feedback-history")
async def get_ai_feedback_history(vendor_id: str, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    feedbacks = await db.ai_feedbacks.find({"vendor_id": vendor_id}, {"_id": 0}).sort("created_at", -1).to_list(10)
    return feedbacks

# ============ HEALTH CHECK ============
@api_router.get("/health")
async def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
