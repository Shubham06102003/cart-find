import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Request, HTTPException

from database import db
from auth import get_current_user
from models import MenuItemRequest

router = APIRouter(prefix="/api")


@router.get("/vendors/{vendor_id}/menu")
async def get_vendor_menu(vendor_id: str):
    return await db.menu_items.find({"vendor_id": vendor_id}, {"_id": 0}).to_list(100)


@router.post("/vendors/{vendor_id}/menu")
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


@router.put("/menu/{item_id}")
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


@router.delete("/menu/{item_id}")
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
