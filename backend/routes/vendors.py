import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Request, HTTPException, Query
from math import radians, cos, sin, asin, sqrt

from database import db, logger
from auth import get_current_user
from models import VendorCreateRequest, VendorUpdateRequest, LocationUpdateRequest, AddressUpdateRequest
from websocket_manager import ws_manager

router = APIRouter(prefix="/api")


def haversine(lat1, lon1, lat2, lon2):
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = sin(dlat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    return 2 * asin(sqrt(a)) * 6371


@router.get("/vendors/nearby")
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


@router.get("/vendors/all")
async def get_all_vendors():
    vendors = await db.vendors.find({"is_active": True}, {"_id": 0}).to_list(100)
    return vendors


@router.get("/vendors/my-profile")
async def get_my_vendor_profile(request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]}, {"_id": 0})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor profile not found")
    return vendor


@router.put("/vendors/update-address")
async def update_vendor_address(req: AddressUpdateRequest, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(404, "Vendor profile not found")
    await db.vendors.update_one({"user_id": user["user_id"]}, {"$set": {"address": req.address}})
    return {"message": "Address updated", "address": req.address}


@router.get("/vendors/{vendor_id}")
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


@router.post("/vendors")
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


@router.put("/vendors/{vendor_id}")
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


@router.post("/vendors/update-location")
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


@router.post("/vendors/toggle-active")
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


@router.get("/vendors/{vendor_id}/analytics")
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
