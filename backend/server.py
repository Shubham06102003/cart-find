from database import db, client, logger, seed_data, create_indexes
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from starlette.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from websocket_manager import ws_manager

# Import route modules
from auth import router as auth_router
from routes.vendors import router as vendors_router
from routes.menu import router as menu_router
from routes.social import router as social_router
from routes.payments import router as payments_router
from routes.ai_feedback import router as ai_feedback_router


# ============ WEBSOCKET ROUTE ============
from fastapi import APIRouter
ws_router = APIRouter(prefix="/api")

@ws_router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)


# ============ HEALTH CHECK ============
health_router = APIRouter(prefix="/api")

@health_router.get("/health")
async def health():
    return {"status": "ok", "timestamp": datetime.now(timezone.utc).isoformat()}


# ============ APP LIFESPAN ============
@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_indexes()
    await seed_data()
    yield
    client.close()


app = FastAPI(lifespan=lifespan)

# Include all routers
app.include_router(auth_router)
app.include_router(vendors_router)
app.include_router(menu_router)
app.include_router(social_router)
app.include_router(payments_router)
app.include_router(ai_feedback_router)
app.include_router(ws_router)
app.include_router(health_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
