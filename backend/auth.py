import uuid
import bcrypt
import jwt
import httpx
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Request, HTTPException

from database import db, JWT_SECRET, JWT_ALGORITHM, logger
from models import RegisterRequest, LoginRequest, GoogleSessionRequest

router = APIRouter(prefix="/api/auth")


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


# ============ AUTH ROUTES ============
@router.post("/register")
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


@router.post("/login")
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


@router.post("/google-session")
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


@router.get("/me")
async def get_me(request: Request):
    return await get_current_user(request)


@router.post("/logout")
async def logout():
    return {"message": "Logged out successfully"}
