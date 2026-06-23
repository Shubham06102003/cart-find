from dotenv import load_dotenv
from pathlib import Path
import os
import logging
import uuid
import bcrypt
from datetime import datetime, timezone
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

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


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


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
