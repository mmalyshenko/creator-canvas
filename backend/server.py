from fastapi import FastAPI, APIRouter, HTTPException, Response, Request, Depends
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'creator_canvas')]

# Create the main app
app = FastAPI()

# Create router with /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    session_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TutorialStep(BaseModel):
    step_number: int
    trace_image_b64: Optional[str] = None  # For Trace Mode (transparent PNG)
    reference_image_b64: Optional[str] = None  # For Look & Draw Mode (opaque JPEG)

class Tutorial(BaseModel):
    tutorial_id: str = Field(default_factory=lambda: f"tut_{uuid.uuid4().hex[:12]}")
    title: str
    description: Optional[str] = None
    is_free: bool = False
    thumbnail_b64: Optional[str] = None
    steps: List[TutorialStep] = []
    created_by: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TutorialCreate(BaseModel):
    title: str
    description: Optional[str] = None
    is_free: bool = False
    thumbnail_b64: Optional[str] = None

class TutorialStepAdd(BaseModel):
    step_number: int
    trace_image_b64: Optional[str] = None
    reference_image_b64: Optional[str] = None

class Drawing(BaseModel):
    drawing_id: str = Field(default_factory=lambda: f"draw_{uuid.uuid4().hex[:12]}")
    user_id: Optional[str] = None  # Can be null for guest drawings
    image_b64: str
    tutorial_id: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DrawingSave(BaseModel):
    image_b64: str
    tutorial_id: Optional[str] = None

# ==================== AUTH HELPERS ====================

async def get_current_user(request: Request) -> Optional[User]:
    """Get current user from session token"""
    session_token = request.cookies.get("session_token")
    
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        return None
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        return None
    
    # Check expiry
    expires_at = session_doc.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        return None
    
    return User(**user_doc)

async def require_auth(request: Request) -> User:
    """Require authenticated user"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ==================== AUTH ENDPOINTS ====================

@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for session_token"""
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    # Call Emergent Auth to get user data
    async with httpx.AsyncClient() as client:
        try:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            if auth_response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            auth_data = auth_response.json()
        except Exception as e:
            logger.error(f"Auth error: {e}")
            raise HTTPException(status_code=401, detail="Authentication failed")
    
    email = auth_data.get("email")
    name = auth_data.get("name")
    picture = auth_data.get("picture")
    session_token = auth_data.get("session_token")
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": email}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        # Update user data
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {"name": name, "picture": picture}}
        )
    else:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        user = User(
            user_id=user_id,
            email=email,
            name=name,
            picture=picture
        )
        await db.users.insert_one(user.model_dump())
    
    # Create session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    session = UserSession(
        user_id=user_id,
        session_token=session_token,
        expires_at=expires_at
    )
    
    # Delete old sessions for this user
    await db.user_sessions.delete_many({"user_id": user_id})
    await db.user_sessions.insert_one(session.model_dump())
    
    # Set cookie
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7 * 24 * 60 * 60
    )
    
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    return user_doc

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current authenticated user"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user.model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout current user"""
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_many({"session_token": session_token})
    
    response.delete_cookie(key="session_token", path="/")
    return {"message": "Logged out"}

# ==================== TUTORIAL ENDPOINTS ====================

@api_router.get("/tutorials")
async def get_tutorials(request: Request):
    """Get all tutorials - free ones visible to all, premium need auth"""
    user = await get_current_user(request)
    
    if user:
        # Authenticated - return all tutorials
        tutorials = await db.tutorials.find({}, {"_id": 0}).to_list(100)
    else:
        # Guest - return only free tutorials
        tutorials = await db.tutorials.find({"is_free": True}, {"_id": 0}).to_list(100)
    
    # Return without full step images for list view
    result = []
    for t in tutorials:
        result.append({
            "tutorial_id": t.get("tutorial_id"),
            "title": t.get("title"),
            "description": t.get("description"),
            "is_free": t.get("is_free", False),
            "thumbnail_b64": t.get("thumbnail_b64"),
            "step_count": len(t.get("steps", [])),
            "created_at": t.get("created_at")
        })
    
    return result

@api_router.get("/tutorials/{tutorial_id}")
async def get_tutorial(tutorial_id: str, request: Request):
    """Get a specific tutorial with all steps"""
    tutorial = await db.tutorials.find_one({"tutorial_id": tutorial_id}, {"_id": 0})
    
    if not tutorial:
        raise HTTPException(status_code=404, detail="Tutorial not found")
    
    # If not free, require auth
    if not tutorial.get("is_free", False):
        user = await get_current_user(request)
        if not user:
            raise HTTPException(status_code=401, detail="Authentication required for this tutorial")
    
    return tutorial

@api_router.post("/tutorials")
async def create_tutorial(tutorial_data: TutorialCreate, request: Request):
    """Create a new tutorial (requires auth)"""
    user = await require_auth(request)
    
    tutorial = Tutorial(
        title=tutorial_data.title,
        description=tutorial_data.description,
        is_free=tutorial_data.is_free,
        thumbnail_b64=tutorial_data.thumbnail_b64,
        created_by=user.user_id
    )
    
    await db.tutorials.insert_one(tutorial.model_dump())
    return tutorial.model_dump()

@api_router.post("/tutorials/{tutorial_id}/steps")
async def add_tutorial_step(tutorial_id: str, step_data: TutorialStepAdd, request: Request):
    """Add a step to a tutorial (requires auth)"""
    user = await require_auth(request)
    
    tutorial = await db.tutorials.find_one({"tutorial_id": tutorial_id}, {"_id": 0})
    if not tutorial:
        raise HTTPException(status_code=404, detail="Tutorial not found")
    
    step = TutorialStep(
        step_number=step_data.step_number,
        trace_image_b64=step_data.trace_image_b64,
        reference_image_b64=step_data.reference_image_b64
    )
    
    await db.tutorials.update_one(
        {"tutorial_id": tutorial_id},
        {
            "$push": {"steps": step.model_dump()},
            "$set": {"updated_at": datetime.now(timezone.utc)}
        }
    )
    
    return {"message": "Step added", "step_number": step.step_number}

@api_router.delete("/tutorials/{tutorial_id}")
async def delete_tutorial(tutorial_id: str, request: Request):
    """Delete a tutorial (requires auth)"""
    user = await require_auth(request)
    
    result = await db.tutorials.delete_one({"tutorial_id": tutorial_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tutorial not found")
    
    return {"message": "Tutorial deleted"}

# ==================== DRAWING ENDPOINTS ====================

@api_router.post("/drawings")
async def save_drawing(drawing_data: DrawingSave, request: Request):
    """Save a drawing"""
    user = await get_current_user(request)
    
    drawing = Drawing(
        user_id=user.user_id if user else None,
        image_b64=drawing_data.image_b64,
        tutorial_id=drawing_data.tutorial_id
    )
    
    await db.drawings.insert_one(drawing.model_dump())
    return {"drawing_id": drawing.drawing_id, "message": "Drawing saved"}

@api_router.get("/drawings")
async def get_my_drawings(request: Request):
    """Get current user's drawings (requires auth)"""
    user = await require_auth(request)
    
    drawings = await db.drawings.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(50)
    
    return drawings

# ==================== HEALTH CHECK ====================

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# ==================== SEED DATA ====================

@api_router.post("/seed-lizard-tutorial")
async def seed_lizard_tutorial():
    """Seed the Monitor Lizard tutorial"""
    # Check if already exists
    existing = await db.tutorials.find_one({"title": "How to Draw a Monitor Lizard"})
    if existing:
        return {"message": "Tutorial already exists", "tutorial_id": existing.get("tutorial_id")}
    
    # Read the base64 image
    try:
        with open('/tmp/monitor_lizard_b64.txt', 'r') as f:
            lizard_b64 = f.read()
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="Lizard image not found. Please upload first.")
    
    tutorial = Tutorial(
        title="How to Draw a Monitor Lizard",
        description="Learn to draw a cool monitor lizard step by step!",
        is_free=True,
        thumbnail_b64=lizard_b64,
        steps=[
            TutorialStep(
                step_number=1,
                trace_image_b64=lizard_b64,
                reference_image_b64=lizard_b64
            )
        ]
    )
    
    await db.tutorials.insert_one(tutorial.model_dump())
    return {"message": "Tutorial seeded", "tutorial_id": tutorial.tutorial_id}

# Include router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
