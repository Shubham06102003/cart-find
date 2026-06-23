import uuid
from datetime import datetime, timezone
from fastapi import APIRouter, Request, HTTPException
from emergentintegrations.llm.chat import LlmChat, UserMessage

from database import db, EMERGENT_LLM_KEY, logger
from auth import get_current_user

router = APIRouter(prefix="/api")


@router.post("/vendors/{vendor_id}/ai-feedback")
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


@router.get("/vendors/{vendor_id}/ai-feedback-history")
async def get_ai_feedback_history(vendor_id: str, request: Request):
    user = await get_current_user(request)
    vendor = await db.vendors.find_one({"vendor_id": vendor_id, "user_id": user["user_id"]})
    if not vendor:
        raise HTTPException(404, "Vendor not found")
    feedbacks = await db.ai_feedbacks.find({"vendor_id": vendor_id}, {"_id": 0}).sort("created_at", -1).to_list(10)
    return feedbacks
