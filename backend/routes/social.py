import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Request, HTTPException, Query

from database import db
from auth import get_current_user
from models import ReviewRequest

router = APIRouter(prefix="/api")


# ============ REVIEWS ============
@router.get("/vendors/{vendor_id}/reviews")
async def get_vendor_reviews(vendor_id: str):
    return await db.reviews.find({"vendor_id": vendor_id}, {"_id": 0}).sort("created_at", -1).to_list(100)


@router.post("/vendors/{vendor_id}/reviews")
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


# ============ SEARCH ============
@router.get("/search")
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


# ============ FAVORITES ============
@router.get("/favorites")
async def get_favorites(request: Request):
    user = await get_current_user(request)
    favs = await db.favorites.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(100)
    vids = [f["vendor_id"] for f in favs]
    if not vids:
        return []
    return await db.vendors.find({"vendor_id": {"$in": vids}}, {"_id": 0}).to_list(100)


@router.post("/favorites/{vendor_id}")
async def toggle_favorite(vendor_id: str, request: Request):
    user = await get_current_user(request)
    existing = await db.favorites.find_one({"user_id": user["user_id"], "vendor_id": vendor_id})
    if existing:
        await db.favorites.delete_one({"user_id": user["user_id"], "vendor_id": vendor_id})
        return {"favorited": False}
    await db.favorites.insert_one({"user_id": user["user_id"], "vendor_id": vendor_id, "created_at": datetime.now(timezone.utc)})
    return {"favorited": True}


@router.get("/favorites/check/{vendor_id}")
async def check_favorite(vendor_id: str, request: Request):
    user = await get_current_user(request)
    existing = await db.favorites.find_one({"user_id": user["user_id"], "vendor_id": vendor_id})
    return {"favorited": bool(existing)}
