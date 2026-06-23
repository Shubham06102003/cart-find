import uuid
from datetime import datetime, timezone, timedelta
from urllib.parse import urlparse
from fastapi import APIRouter, Request, HTTPException
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

from database import db, STRIPE_API_KEY, logger
from auth import get_current_user

router = APIRouter(prefix="/api")

PROMOTION_PACKAGES = {"monthly": 499.00}


@router.post("/payments/promote")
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
        origin_header = request.headers.get("origin", "")
        referer = request.headers.get("referer", "")
        if origin_header:
            origin_url = origin_header
        elif referer:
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


@router.get("/payments/status/{session_id}")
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


@router.post("/webhook/stripe")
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
