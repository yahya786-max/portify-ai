import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, ConfigDict, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from pymongo.errors import DuplicateKeyError
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

try:
    from backend.clerk_auth import clerk_router, require_user
    from backend.storage import APP_NAME, get_object, put_object
    from backend.emailer import send_email, notice_html
except ModuleNotFoundError:
    from clerk_auth import clerk_router, require_user
    from storage import APP_NAME, get_object, put_object
    from emailer import send_email, notice_html

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
logger = logging.getLogger("portify")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "portfolios": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("updated_at", DESCENDING)], name="user_updated"),
        IndexModel([("username", ASCENDING)], name="username_unique", unique=True,
                   partialFilterExpression={"username": {"$type": "string"}}),
    ],
    "payments": [
        IndexModel([("id", ASCENDING)], name="id", unique=True),
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
        IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created"),
        IndexModel([("transaction_reference", ASCENDING)], name="utr_approved_unique", unique=True,
                   partialFilterExpression={"status": "approved"}),
    ],
    "subscriptions": [IndexModel([("user_id", ASCENDING), ("status", ASCENDING)], name="user_status")],
    "ai_usage": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "portfolio_views": [IndexModel([("portfolio_id", ASCENDING), ("visitor", ASCENDING), ("day", ASCENDING)], name="uniq_visit", unique=True),
                        IndexModel([("portfolio_id", ASCENDING), ("day", ASCENDING)], name="pid_day")],
    "cron_runs": [IndexModel([("run_id", ASCENDING)], name="run_id", unique=True)],
    "files": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
    "ai_locks": [IndexModel([("user_id", ASCENDING)], name="user_id", unique=True)],
    "audit_logs": [IndexModel([("created_at", DESCENDING)], name="created")],
    "notifications": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "support_requests": [IndexModel([("created_at", DESCENDING)], name="created")],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


app = FastAPI(title="Portify AI")
api = APIRouter(prefix="/api")


IST = timezone(timedelta(hours=5, minutes=30))


def now() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: Optional[datetime] = None) -> str:
    return (dt or now()).isoformat()


def nid() -> str:
    return str(uuid.uuid4())


# ---------------- Roles & members ----------------
ROLES = ["admin", "member"]
DEFAULT_ROLE = "member"
RETIRED_ROLES: dict = {}
RANK = {r: len(ROLES) - i for i, r in enumerate(ROLES)}
ENV = "live" if os.environ.get("CLERK_PUBLISHABLE_KEY", "").startswith("pk_live_") else "preview"
IN_ENV = {"env": {"$in": [ENV, None]}}


def effective_role(role) -> str:
    role = RETIRED_ROLES.get(role, role)
    return role if role in ROLES else DEFAULT_ROLE


def _clerk_profile(user_id: str) -> dict:
    admins = {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}
    r = requests.get(f"https://api.clerk.com/v1/users/{user_id}", timeout=10,
                     headers={"Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}", "User-Agent": "emergent-app"})
    r.raise_for_status()
    data = r.json()
    emails = data.get("email_addresses") or []
    primary = next((e["email_address"] for e in emails if e.get("id") == data.get("primary_email_address_id")),
                   emails[0]["email_address"] if emails else "")
    is_admin = any(e["email_address"].lower() in admins and (e.get("verification") or {}).get("status") == "verified" for e in emails)
    name = " ".join(x for x in [data.get("first_name"), data.get("last_name")] if x)
    return {"email": primary.lower(), "full_name": name, "is_admin": is_admin}


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member is None or not member.get("role"):
        try:
            prof = await run_in_threadpool(_clerk_profile, uid)
        except requests.RequestException as exc:
            logger.error("Clerk profile lookup failed: %s", exc)
            raise HTTPException(503, "Sign-in service is temporarily unavailable. Please try again.")
        role = "admin" if prof["is_admin"] else DEFAULT_ROLE
        await db.users.update_one({"user_id": uid, "role": {"$in": [None, ""]}}, {"$set": {"role": role}})
        try:
            member = await db.users.find_one_and_update(
                {"user_id": uid},
                {"$setOnInsert": {"user_id": uid, "role": role, "email": prof["email"], "full_name": prof["full_name"],
                                  "suspended": False, "avatar_file_id": "", "created_at": iso()}},
                upsert=True, projection={"_id": 0}, return_document=ReturnDocument.AFTER)
        except DuplicateKeyError:
            member = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if member.get("env") != ENV:
        await db.users.update_one({"user_id": uid}, {"$set": {"env": ENV}})
    if member.get("suspended"):
        raise HTTPException(403, "Your account is suspended. Contact support.")
    return {**member, "env": ENV, "role": effective_role(member["role"])}


def require_role(*roles: str):
    async def check(member: dict = Depends(current_member)) -> dict:
        if member["role"] not in roles:
            raise HTTPException(403, "Not allowed")
        return member
    return check


admin_only = require_role("admin")


async def optional_member(request: Request) -> Optional[dict]:
    if not (request.headers.get("authorization") or request.cookies.get("__session")):
        return None
    try:
        return await current_member(require_user(request))
    except HTTPException:
        return None


# ---------------- Plans, templates, settings ----------------
DEFAULT_PLANS = [
    {"id": "free", "name": "Free", "price": 0, "currency": "INR", "billing_type": "free", "duration_days": None,
     "ai_limit": 5, "max_portfolios": 1, "premium_templates": False, "remove_branding": False, "can_publish": True,
     "advanced_customization": False, "priority_support": False, "sort": 0, "is_active": True,
     "features": ["1 portfolio", "4 free templates", "Basic customization", "Portify AI branding", "5 AI generations / month"]},
    {"id": "pro", "name": "Pro", "price": 499, "currency": "INR", "billing_type": "one_time", "duration_days": None,
     "ai_limit": 30, "max_portfolios": 3, "premium_templates": True, "remove_branding": True, "can_publish": True,
     "advanced_customization": True, "priority_support": False, "sort": 1, "is_active": True,
     "features": ["Up to 3 portfolios", "All premium templates", "30 AI generations / month", "Remove Portify AI branding", "Portfolio publishing", "More customization"]},
    {"id": "premium", "name": "Premium", "price": 149, "currency": "INR", "billing_type": "monthly", "duration_days": 30,
     "ai_limit": 100, "max_portfolios": 10, "premium_templates": True, "remove_branding": True, "can_publish": True,
     "advanced_customization": True, "priority_support": True, "sort": 2, "is_active": True,
     "features": ["Up to 10 portfolios", "All premium templates", "100 AI generations / month", "Advanced customization", "Priority support", "Premium publishing features"]},
]

DEFAULT_TEMPLATES = [
    ("student-minimal", "Student Minimal", "Clean single-column layout for students and fresh graduates.", False, "light"),
    ("developer-modern", "Developer Modern", "Code-inspired layout with tech stack chips and project grid.", False, "dark"),
    ("creative-designer", "Creative Designer", "Bold editorial hero and asymmetric project gallery.", True, "creative"),
    ("professional-corporate", "Professional Corporate", "Structured two-column resume style for professionals.", False, "professional"),
    ("freelancer", "Freelancer Portfolio", "Services-first layout with strong contact call-to-action.", True, "light"),
    ("dark-modern", "Dark Modern", "High-contrast dark layout with glowing accents.", True, "dark"),
    ("elegant-personal", "Elegant Personal", "Serif typography and generous whitespace for a personal brand.", True, "minimal"),
    ("academic", "Academic Portfolio", "CV-style layout for researchers and academics.", False, "minimal"),
]
THEMES = ["light", "dark", "minimal", "professional", "creative"]
PORTFOLIO_TYPES = ["student", "web_developer", "software_developer", "graphic_designer", "uiux_designer", "freelancer",
                   "business_professional", "photographer", "content_creator", "other"]
SECTION_KEYS = ["about", "skills", "experience", "projects", "education", "certifications", "achievements", "contact"]

RESERVED = {"www", "api", "app", "admin", "dashboard", "mail", "email", "smtp", "ftp", "blog", "help", "support", "status",
            "portify", "portifyai", "login", "signup", "sign-in", "sign-up", "billing", "pay", "payment", "payments",
            "checkout", "static", "assets", "cdn", "docs", "dev", "test", "staging", "root", "system", "about", "pricing",
            "templates", "contact", "terms", "privacy", "security", "official", "team", "account", "settings"}
BLOCKED_WORDS = {"fuck", "shit", "porn", "sex", "nude", "bitch", "slut", "rape", "nazi", "chutiya", "madarchod", "bhenchod", "randi"}
USERNAME_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$")
UTR_RE = re.compile(r"^[A-Za-z0-9]{6,30}$")


async def seed():
    for p in DEFAULT_PLANS:
        await db.plans.update_one({"id": p["id"]}, {"$setOnInsert": p}, upsert=True)
    for i, (tid, name, desc, prem, theme) in enumerate(DEFAULT_TEMPLATES):
        await db.templates.update_one({"id": tid}, {"$setOnInsert": {
            "id": tid, "name": name, "description": desc, "is_premium": prem, "is_active": True,
            "default_theme": theme, "sort": i, "preview_url": ""}}, upsert=True)
    await db.payment_settings.update_one({"id": "default"}, {"$setOnInsert": {
        "id": "default", "upi_qr_file_id": "", "upi_id": "", "payee_name": "",
        "payment_instructions": "1. Open any UPI app (GPay, PhonePe, Paytm, BHIM).\n2. Scan the QR code and pay the exact amount shown.\n3. Copy the 12-digit UTR / transaction reference from your UPI app.\n4. Submit it below. Your plan activates after our team verifies the payment.",
        "manual_payment_enabled": True, "updated_at": iso()}}, upsert=True)
    await db.platform_settings.update_one({"id": "platform"}, {"$setOnInsert": {
        "id": "platform", "domain": os.environ.get("PLATFORM_DOMAIN", ""), "domain_live": False, "updated_at": iso()}}, upsert=True)


async def get_plan(plan_id: str) -> Optional[dict]:
    return await db.plans.find_one({"id": plan_id}, {"_id": 0})


def month_start() -> str:
    n = now()
    return iso(datetime(n.year, n.month, 1, tzinfo=timezone.utc))


async def entitlement(user_id: str) -> dict:
    n = iso()
    await db.subscriptions.update_many({"user_id": user_id, "status": "active", "expires_at": {"$ne": None, "$lte": n}},
                                       {"$set": {"status": "expired"}})
    plan, sub = None, None
    async for s in db.subscriptions.find({"user_id": user_id, "status": "active"}, {"_id": 0}):
        p = await get_plan(s["plan_id"])
        if p and (plan is None or p["sort"] > plan["sort"]):
            plan, sub = p, s
    if not plan:
        plan = await get_plan("free")
    ai_used = await db.ai_usage.count_documents({"user_id": user_id, "created_at": {"$gte": month_start()}})
    portfolios = await db.portfolios.count_documents({"user_id": user_id})
    return {"plan": plan, "subscription": sub, "ai_used": ai_used, "portfolio_count": portfolios}


async def audit(admin_id: str, action: str, target_id: str, details: dict):
    await db.audit_logs.insert_one({"id": nid(), "admin_id": admin_id, "action": action, "target_id": target_id,
                                    "details": details, "created_at": iso()})


async def _email_user(user_id: str, title: str, message: str, key: str):
    u = await db.users.find_one({"user_id": user_id}, {"_id": 0, "email": 1, "full_name": 1})
    if not u or not u.get("email"):
        return
    try:
        await send_email(to=[u["email"]], subject=f"{title} — Portify AI", html=notice_html(u.get("full_name", ""), title, message),
                         idempotency_key=key)
        await db.notifications.update_one({"id": key}, {"$set": {"emailed": True}})
    except Exception as e:
        logger.warning("Notification email failed for %s: %s", key, getattr(e, "detail", e))


_bg_tasks: set = set()


def run_bg(coro):
    task = asyncio.create_task(coro)
    _bg_tasks.add(task)
    task.add_done_callback(_bg_tasks.discard)


async def notify(user_id: str, title: str, message: str, email: bool = False):
    note_id = nid()
    await db.notifications.insert_one({"id": note_id, "user_id": user_id, "title": title, "message": message,
                                       "read": False, "email_wanted": email, "emailed": False, "created_at": iso()})
    if email:
        run_bg(_email_user(user_id, title, message, note_id))


async def retry_failed_emails(limit: int = 8):
    since = iso(now() - timedelta(days=3))
    pending = await db.notifications.find({"email_wanted": True, "emailed": False, "created_at": {"$gte": since}},
                                          {"_id": 0}).sort("created_at", 1).to_list(limit)
    for n in pending:
        await _email_user(n["user_id"], n["title"], n["message"], n["id"])


# ---------------- Files ----------------
IMAGE_TYPES = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp", "gif": "image/gif"}
MAX_IMAGE = 5 * 1024 * 1024


async def save_image(file: UploadFile, owner_id: str, kind: str, is_public: bool) -> dict:
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty file")
    if len(data) > MAX_IMAGE:
        raise HTTPException(413, "Image must be under 5 MB")
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else ""
    if ext not in IMAGE_TYPES or (file.content_type or "") not in IMAGE_TYPES.values():
        raise HTTPException(400, "Only JPG, PNG, WEBP or GIF images are allowed")
    path = f"{APP_NAME}/{kind}/{owner_id}/{uuid.uuid4()}.{ext}"
    try:
        result = await run_in_threadpool(put_object, path, data, IMAGE_TYPES[ext])
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 500
        raise HTTPException(503 if code >= 500 else 400, f"File storage error ({code}). Try again later.")
    except RuntimeError:
        raise HTTPException(503, "File storage is not configured")
    rec = {"id": nid(), "owner_id": owner_id, "storage_path": result["path"], "original_filename": file.filename,
           "content_type": IMAGE_TYPES[ext], "size": result.get("size", len(data)), "kind": kind,
           "is_public": is_public, "is_deleted": False, "created_at": iso()}
    await db.files.insert_one(rec.copy())
    return rec


async def stream_file(rec: dict) -> Response:
    try:
        data, _ = await run_in_threadpool(get_object, rec["storage_path"])
    except Exception:
        raise HTTPException(404, "File not available")
    return Response(content=data, media_type=rec["content_type"],
                    headers={"Cache-Control": "public, max-age=86400" if rec["is_public"] else "private, no-store"})


@api.post("/uploads")
async def upload_image(kind: str = Form(...), file: UploadFile = File(...), member: dict = Depends(current_member)):
    if kind not in ("avatar", "project"):
        raise HTTPException(400, "Invalid upload type")
    rec = await save_image(file, member["user_id"], kind, is_public=True)
    return {"id": rec["id"], "url": f"/api/files/{rec['id']}"}


@api.get("/files/{file_id}")
async def get_file(file_id: str, request: Request):
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "File not found")
    if not rec["is_public"]:
        member = await current_member(require_user(request))
        if member["role"] != "admin" and member["user_id"] != rec["owner_id"]:
            raise HTTPException(404, "File not found")
    return await stream_file(rec)


# ---------------- Me / profile ----------------
class ProfileIn(BaseModel):
    full_name: str = Field("", max_length=100)
    avatar_file_id: str = Field("", max_length=64)


@api.get("/me")
async def me(member: dict = Depends(current_member)):
    ent = await entitlement(member["user_id"])
    unread = await db.notifications.count_documents({"user_id": member["user_id"], "read": False})
    return {"user": member, **ent, "unread_notifications": unread}


@api.put("/me")
async def update_me(body: ProfileIn, member: dict = Depends(current_member)):
    await db.users.update_one({"user_id": member["user_id"]},
                              {"$set": {"full_name": body.full_name.strip(), "avatar_file_id": body.avatar_file_id}})
    return {"ok": True}


@api.get("/notifications")
async def notifications(member: dict = Depends(current_member)):
    return await db.notifications.find({"user_id": member["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)


@api.post("/notifications/read")
async def read_notifications(member: dict = Depends(current_member)):
    await db.notifications.update_many({"user_id": member["user_id"], "read": False}, {"$set": {"read": True}})
    return {"ok": True}


# ---------------- Public config ----------------
@api.get("/")
async def root():
    return {"app": "Portify AI", "ok": True}


@api.get("/config/public")
async def public_config():
    s = await db.platform_settings.find_one({"id": "platform"}, {"_id": 0})
    return {"domain": s.get("domain", ""), "domain_live": bool(s.get("domain_live"))}


@api.get("/plans")
async def list_plans():
    return await db.plans.find({"is_active": True}, {"_id": 0}).sort("sort", 1).to_list(20)


@api.get("/templates")
async def list_templates():
    return await db.templates.find({"is_active": True}, {"_id": 0}).sort("sort", 1).to_list(50)


# ---------------- Portfolios ----------------
class M(BaseModel):
    model_config = ConfigDict(extra="ignore")


class Personal(M):
    full_name: str = Field("", max_length=120)
    title: str = Field("", max_length=160)
    location: str = Field("", max_length=120)
    email: str = Field("", max_length=160)
    phone: str = Field("", max_length=40)
    photo_id: str = Field("", max_length=64)
    intro: str = Field("", max_length=1500)


class Skill(M):
    name: str = Field("", max_length=80)
    description: str = Field("", max_length=600)


class Education(M):
    institution: str = Field("", max_length=200)
    degree: str = Field("", max_length=200)
    start: str = Field("", max_length=40)
    end: str = Field("", max_length=40)
    description: str = Field("", max_length=1500)


class Experience(M):
    company: str = Field("", max_length=200)
    role: str = Field("", max_length=200)
    start: str = Field("", max_length=40)
    end: str = Field("", max_length=40)
    description: str = Field("", max_length=2000)


class Project(M):
    name: str = Field("", max_length=200)
    description: str = Field("", max_length=2000)
    tech: str = Field("", max_length=300)
    link: str = Field("", max_length=300)
    image_id: str = Field("", max_length=64)


class Cert(M):
    name: str = Field("", max_length=200)
    issuer: str = Field("", max_length=200)
    year: str = Field("", max_length=20)


class Achievement(M):
    title: str = Field("", max_length=200)
    description: str = Field("", max_length=1000)


class Socials(M):
    linkedin: str = Field("", max_length=300)
    github: str = Field("", max_length=300)
    twitter: str = Field("", max_length=300)
    instagram: str = Field("", max_length=300)
    dribbble: str = Field("", max_length=300)
    behance: str = Field("", max_length=300)
    youtube: str = Field("", max_length=300)
    website: str = Field("", max_length=300)


class Content(M):
    personal: Personal = Personal()
    headline: str = Field("", max_length=300)
    about: str = Field("", max_length=4000)
    summary: str = Field("", max_length=2000)
    contact_text: str = Field("", max_length=1000)
    skills: List[Skill] = Field(default_factory=list, max_length=60)
    education: List[Education] = Field(default_factory=list, max_length=20)
    experience: List[Experience] = Field(default_factory=list, max_length=30)
    projects: List[Project] = Field(default_factory=list, max_length=30)
    certifications: List[Cert] = Field(default_factory=list, max_length=30)
    achievements: List[Achievement] = Field(default_factory=list, max_length=30)
    languages: List[str] = Field(default_factory=list, max_length=20)
    socials: Socials = Socials()


class Section(M):
    key: str
    visible: bool = True


class PortfolioIn(M):
    title: str = Field("My Portfolio", max_length=120)
    template_id: str = "student-minimal"
    theme: str = "light"
    portfolio_type: str = "other"
    content: Content = Content()
    sections: Optional[List[Section]] = None
    seo_title: str = Field("", max_length=120)
    seo_description: str = Field("", max_length=300)


def default_sections():
    return [{"key": k, "visible": True} for k in SECTION_KEYS]


def clean_sections(sections: Optional[List[Section]]) -> list:
    if not sections:
        return default_sections()
    seen, out = set(), []
    for s in sections:
        if s.key in SECTION_KEYS and s.key not in seen:
            seen.add(s.key)
            out.append({"key": s.key, "visible": s.visible})
    out += [{"key": k, "visible": True} for k in SECTION_KEYS if k not in seen]
    return out


async def validate_design(body: PortfolioIn, plan: dict):
    tpl = await db.templates.find_one({"id": body.template_id, "is_active": True}, {"_id": 0})
    if not tpl:
        raise HTTPException(400, "Unknown template")
    if tpl["is_premium"] and not plan.get("premium_templates"):
        raise HTTPException(402, f"'{tpl['name']}' is a premium template. Upgrade your plan to use it.")
    if body.theme not in THEMES:
        raise HTTPException(400, "Unknown theme")
    if body.portfolio_type not in PORTFOLIO_TYPES:
        raise HTTPException(400, "Unknown portfolio type")


async def own_portfolio(pid: str, user_id: str) -> dict:
    doc = await db.portfolios.find_one({"id": pid, "user_id": user_id}, {"_id": 0})
    if not doc:
        raise HTTPException(404, "Portfolio not found")
    return doc


@api.get("/portfolios")
async def my_portfolios(member: dict = Depends(current_member)):
    docs = await db.portfolios.find({"user_id": member["user_id"]}, {"_id": 0}).sort("updated_at", -1).to_list(100)
    since = (now() - timedelta(days=6)).date().isoformat()
    counts = await db.portfolio_views.aggregate([
        {"$match": {"portfolio_id": {"$in": [d["id"] for d in docs]}, "day": {"$gte": since}}},
        {"$group": {"_id": "$portfolio_id", "n": {"$sum": 1}}}]).to_list(200)
    by_id = {c["_id"]: c["n"] for c in counts}
    for d in docs:
        d["views_7d"] = by_id.get(d["id"], 0)
    return docs


@api.post("/portfolios")
async def create_portfolio(body: PortfolioIn, member: dict = Depends(current_member)):
    ent = await entitlement(member["user_id"])
    if ent["portfolio_count"] >= ent["plan"]["max_portfolios"]:
        raise HTTPException(402, f"Your {ent['plan']['name']} plan allows {ent['plan']['max_portfolios']} portfolio(s). Upgrade to create more.")
    await validate_design(body, ent["plan"])
    doc = {"id": nid(), "user_id": member["user_id"], **body.model_dump(exclude={"sections"}),
           "sections": clean_sections(body.sections), "username": None, "status": "draft",
           "created_at": iso(), "updated_at": iso(), "published_at": None}
    await db.portfolios.insert_one(doc.copy())
    return doc


@api.get("/portfolios/{pid}")
async def get_portfolio(pid: str, member: dict = Depends(current_member)):
    return await own_portfolio(pid, member["user_id"])


@api.put("/portfolios/{pid}")
async def update_portfolio(pid: str, body: PortfolioIn, member: dict = Depends(current_member)):
    cur = await own_portfolio(pid, member["user_id"])
    ent = await entitlement(member["user_id"])
    # Already-chosen premium templates stay editable after a downgrade; only new choices and publishing are gated.
    await validate_design(body, ent["plan"] if body.template_id != cur["template_id"] else {**ent["plan"], "premium_templates": True})
    upd = {**body.model_dump(exclude={"sections"}), "sections": clean_sections(body.sections), "updated_at": iso()}
    await db.portfolios.update_one({"id": pid, "user_id": member["user_id"]}, {"$set": upd})
    return await own_portfolio(pid, member["user_id"])


@api.delete("/portfolios/{pid}")
async def delete_portfolio(pid: str, member: dict = Depends(current_member)):
    res = await db.portfolios.delete_one({"id": pid, "user_id": member["user_id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Portfolio not found")
    return {"ok": True}


def username_problem(u: str) -> Optional[str]:
    if not USERNAME_RE.match(u):
        return "Use 3-30 lowercase letters, numbers or hyphens (no hyphen at start/end)."
    if u in RESERVED:
        return "This name is reserved."
    if any(w in u for w in BLOCKED_WORDS):
        return "This name is not allowed."
    return None


@api.get("/usernames/check")
async def check_username(username: str, portfolio_id: str = "", member: dict = Depends(current_member)):
    u = username.strip().lower()
    problem = username_problem(u)
    if problem:
        return {"available": False, "reason": problem}
    taken = await db.portfolios.find_one({"username": u, "id": {"$ne": portfolio_id}}, {"_id": 0, "id": 1})
    return {"available": not taken, "reason": "Already taken" if taken else ""}


class PublishIn(BaseModel):
    username: str


@api.post("/portfolios/{pid}/publish")
async def publish(pid: str, body: PublishIn, member: dict = Depends(current_member)):
    doc = await own_portfolio(pid, member["user_id"])
    ent = await entitlement(member["user_id"])
    if not ent["plan"].get("can_publish"):
        raise HTTPException(402, "Publishing is not included in your plan. Upgrade to publish.")
    tpl = await db.templates.find_one({"id": doc["template_id"]}, {"_id": 0})
    if tpl and tpl["is_premium"] and not ent["plan"].get("premium_templates"):
        raise HTTPException(402, "This portfolio uses a premium template. Upgrade or switch template to publish.")
    u = body.username.strip().lower()
    problem = username_problem(u)
    if problem:
        raise HTTPException(400, problem)
    if not (doc["content"]["personal"].get("full_name") or "").strip():
        raise HTTPException(400, "Add your full name before publishing.")
    try:
        await db.portfolios.update_one({"id": pid}, {"$set": {"username": u, "status": "published",
                                                              "published_at": iso(), "updated_at": iso()}})
    except DuplicateKeyError:
        raise HTTPException(409, "That username is already taken.")
    return await own_portfolio(pid, member["user_id"])


@api.post("/portfolios/{pid}/unpublish")
async def unpublish(pid: str, member: dict = Depends(current_member)):
    await own_portfolio(pid, member["user_id"])
    await db.portfolios.update_one({"id": pid}, {"$set": {"status": "draft", "updated_at": iso()}})
    return await own_portfolio(pid, member["user_id"])


@api.get("/public/portfolios/{username}")
async def public_portfolio(username: str):
    doc = await db.portfolios.find_one({"username": username.lower(), "status": "published"},
                                       {"_id": 0, "user_id": 1, "title": 1, "template_id": 1, "theme": 1, "content": 1,
                                        "sections": 1, "seo_title": 1, "seo_description": 1, "username": 1, "updated_at": 1})
    if not doc:
        raise HTTPException(404, "Portfolio not found")
    owner = await db.users.find_one({"user_id": doc["user_id"]}, {"_id": 0, "suspended": 1})
    if owner and owner.get("suspended"):
        raise HTTPException(404, "Portfolio not found")
    ent = await entitlement(doc.pop("user_id"))
    content = doc["content"]
    content["personal"]["phone"] = content["personal"].get("phone", "")
    return {**doc, "show_branding": not ent["plan"].get("remove_branding")}


VIEW_SALT = os.environ.get("WEBHOOK_CRON_SECRET", "")


@api.post("/public/portfolios/{username}/view")
async def record_view(username: str, request: Request):
    doc = await db.portfolios.find_one({"username": username.lower(), "status": "published"}, {"_id": 0, "id": 1})
    if not doc:
        raise HTTPException(404, "Portfolio not found")
    day = now().date().isoformat()
    ip = (request.headers.get("x-forwarded-for") or (request.client.host if request.client else "")).split(",")[-1].strip()
    visitor = hashlib.sha256(f"{VIEW_SALT}|{ip}|{request.headers.get('user-agent', '')}|{day}".encode()).hexdigest()
    with suppress(DuplicateKeyError):  # the same visitor's parallel request already counted it
        await db.portfolio_views.update_one({"portfolio_id": doc["id"], "visitor": visitor, "day": day},
                                            {"$setOnInsert": {"created_at": iso()}}, upsert=True)
    return {"ok": True}


@api.get("/sitemap.xml")
async def sitemap():
    s = await db.platform_settings.find_one({"id": "platform"}, {"_id": 0})
    docs = await db.portfolios.find({"status": "published"}, {"_id": 0, "username": 1, "updated_at": 1}).to_list(5000)
    domain = s.get("domain") if s.get("domain_live") else ""
    urls = "".join(f"<url><loc>https://{d['username']}.{domain}/</loc><lastmod>{d['updated_at'][:10]}</lastmod></url>"
                   for d in docs) if domain else ""
    return Response(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>',
                    media_type="application/xml")


# ---------------- AI generation ----------------
AI_SYSTEM = """You are a professional portfolio copywriter. You write polished, truthful portfolio text.
STRICT RULES:
- Use ONLY facts present in the user's data. Never invent employers, degrees, certifications, achievements, metrics, dates, clients or projects.
- You may rephrase, polish and expand on details the user gave, but do not add new claims.
- If a field has too little information, return an empty string for it.
- Return ONLY a JSON object, no markdown, matching exactly:
{"headline": str, "intro": str, "about": str, "summary": str, "contact_text": str,
 "skills": [{"index": int, "description": str}], "projects": [{"index": int, "description": str}],
 "education": [{"index": int, "description": str}], "experience": [{"index": int, "description": str}]}
- "index" refers to the position of the item in the user's list. Only include indexes that exist.
- headline <= 15 words, intro <= 40 words, about 60-140 words, summary <= 50 words, contact_text <= 30 words, each description <= 60 words."""


class IdxText(M):
    index: int
    description: str = Field("", max_length=1500)


class AIResult(M):
    headline: str = Field("", max_length=300)
    intro: str = Field("", max_length=1500)
    about: str = Field("", max_length=4000)
    summary: str = Field("", max_length=2000)
    contact_text: str = Field("", max_length=1000)
    skills: List[IdxText] = Field(default_factory=list)
    projects: List[IdxText] = Field(default_factory=list)
    education: List[IdxText] = Field(default_factory=list)
    experience: List[IdxText] = Field(default_factory=list)


def parse_ai_json(text: str) -> AIResult:
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ValueError("no json")
    return AIResult.model_validate(json.loads(text[start:end + 1]))


async def call_llm(prompt: str) -> str:
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    chat = LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=nid(), system_message=AI_SYSTEM) \
        .with_model("anthropic", "claude-sonnet-5-5")
    return await chat.send_message(UserMessage(text=prompt))


@api.post("/portfolios/{pid}/generate")
async def generate(pid: str, member: dict = Depends(current_member)):
    doc = await own_portfolio(pid, member["user_id"])
    if not os.environ.get("EMERGENT_LLM_KEY"):
        raise HTTPException(503, "AI generation is not configured on the server (missing AI key).")
    try:
        await db.ai_locks.insert_one({"user_id": member["user_id"], "at": iso()})
    except DuplicateKeyError:
        raise HTTPException(429, "A generation is already running. Please wait.")
    c = doc["content"]
    prompt = f"Portfolio type: {doc['portfolio_type']}\nTheme: {doc['theme']}\nUSER DATA (JSON):\n" + json.dumps(c, ensure_ascii=False)
    try:
        # Read usage while holding the lock, so parallel requests cannot exceed the limit.
        ent = await entitlement(member["user_id"])
        if ent["ai_used"] >= ent["plan"]["ai_limit"]:
            raise HTTPException(402, f"You have used all {ent['plan']['ai_limit']} AI generations for this month on the {ent['plan']['name']} plan.")
        result = None
        for _ in range(2):
            raw = await call_llm(prompt)
            try:
                result = parse_ai_json(raw)
                break
            except Exception:
                prompt += "\n\nYour previous reply was not valid JSON. Reply with the JSON object only."
        if result is None:
            raise HTTPException(502, "The AI returned an invalid response. Your data is safe - please try again.")
        await db.ai_usage.insert_one({"id": nid(), "user_id": member["user_id"], "usage_type": "portfolio_generation",
                                      "portfolio_id": pid, "created_at": iso()})
    except HTTPException:
        raise
    except Exception as e:
        msg = str(e)
        logger.error("AI generation failed: %s", msg[:300])
        if "budget" in msg.lower() or "402" in msg:
            raise HTTPException(502, "AI budget exhausted on the platform key. The site owner must top up the Universal Key balance.")
        raise HTTPException(502, "AI generation failed. Your information is safe - please try again.")
    finally:
        await db.ai_locks.delete_many({"user_id": member["user_id"]})
    return {"generated": result.model_dump()}


# ---------------- Checkout & payments ----------------
@api.get("/checkout/settings")
async def checkout_settings(member: dict = Depends(current_member)):
    s = await db.payment_settings.find_one({"id": "default"}, {"_id": 0})
    return {"has_qr": bool(s.get("upi_qr_file_id")), "upi_id": s.get("upi_id", ""), "payee_name": s.get("payee_name", ""),
            "payment_instructions": s.get("payment_instructions", ""), "manual_payment_enabled": s.get("manual_payment_enabled", False)}


@api.get("/checkout/qr")
async def checkout_qr(request: Request):
    await current_member(require_user(request))
    s = await db.payment_settings.find_one({"id": "default"}, {"_id": 0})
    rec = await db.files.find_one({"id": s.get("upi_qr_file_id") or "-", "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "Payment QR has not been configured yet")
    return await stream_file(rec)


@api.post("/payments")
async def submit_payment(plan_id: str = Form(...), transaction_reference: str = Form(...), payment_date: str = Form(...),
                         screenshot: Optional[UploadFile] = File(None), member: dict = Depends(current_member)):
    s = await db.payment_settings.find_one({"id": "default"}, {"_id": 0})
    if not s.get("manual_payment_enabled"):
        raise HTTPException(400, "Manual UPI payments are currently disabled.")
    if not s.get("upi_qr_file_id"):
        raise HTTPException(400, "Payment QR is not configured yet. Please try later.")
    plan = await get_plan(plan_id)
    if not plan or not plan["is_active"] or plan["price"] <= 0:
        raise HTTPException(400, "Invalid plan")
    utr = transaction_reference.strip().upper()
    if not UTR_RE.match(utr):
        raise HTTPException(400, "Enter a valid UTR / transaction reference (6-30 letters or digits).")
    try:
        pd = datetime.fromisoformat(payment_date).date()
    except ValueError:
        raise HTTPException(400, "Invalid payment date")
    today = now().astimezone(IST).date()
    if pd > today or pd < today - timedelta(days=60):
        raise HTTPException(400, "Payment date must be within the last 60 days.")
    if await db.payments.find_one({"transaction_reference": utr, "status": {"$in": ["pending", "approved"]}}):
        raise HTTPException(409, "This transaction reference has already been submitted.")
    proof_id = ""
    if screenshot is not None and screenshot.filename:
        proof_id = (await save_image(screenshot, member["user_id"], "payment_proof", is_public=False))["id"]
    doc = {"id": nid(), "user_id": member["user_id"], "plan_id": plan_id, "plan_name": plan["name"],
           "amount": plan["price"], "currency": plan["currency"], "payment_method": "manual_upi",
           "transaction_reference": utr, "payment_date": pd.isoformat(), "proof_file_id": proof_id,
           "status": "pending", "admin_note": "", "verified_by": None, "verified_at": None, "created_at": iso()}
    await db.payments.insert_one(doc.copy())
    return doc


@api.get("/payments")
async def my_payments(member: dict = Depends(current_member)):
    return await db.payments.find({"user_id": member["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)


# ---------------- Support ----------------
class SupportIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=160)
    category: str = Field("general", pattern=r"^(general|payment|account|publishing|portfolio)$")
    subject: str = Field(..., min_length=2, max_length=160)
    message: str = Field(..., min_length=5, max_length=4000)


@api.post("/support")
async def support(body: SupportIn, request: Request):
    member = await optional_member(request)
    doc = {"id": nid(), "user_id": member["user_id"] if member else None, **body.model_dump(),
           "status": "open", "created_at": iso()}
    await db.support_requests.insert_one(doc.copy())
    return {"ok": True, "id": doc["id"]}


@api.get("/support/mine")
async def my_support(member: dict = Depends(current_member)):
    return await db.support_requests.find({"user_id": member["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(50)


# ---------------- Admin ----------------
@api.get("/admin/overview")
async def admin_overview(admin: dict = Depends(admin_only)):
    rev = await db.payments.aggregate([{"$match": {"status": "approved"}},
                                       {"$group": {"_id": None, "total": {"$sum": "$amount"}}}]).to_list(1)
    return {
        "total_users": await db.users.count_documents(IN_ENV),
        "total_portfolios": await db.portfolios.count_documents({}),
        "published_portfolios": await db.portfolios.count_documents({"status": "published"}),
        "pending_payments": await db.payments.count_documents({"status": "pending"}),
        "approved_payments": await db.payments.count_documents({"status": "approved"}),
        "verified_revenue": rev[0]["total"] if rev else 0,
        "active_subscriptions": await db.subscriptions.count_documents({"status": "active", "$or": [{"expires_at": None}, {"expires_at": {"$gt": iso()}}]}),
        "ai_generations_total": await db.ai_usage.count_documents({}),
        "ai_generations_month": await db.ai_usage.count_documents({"created_at": {"$gte": month_start()}}),
    }


@api.get("/admin/users")
async def admin_users(q: str = "", admin: dict = Depends(admin_only)):
    filt = dict(IN_ENV)
    if q:
        filt["$or"] = [{"email": {"$regex": re.escape(q), "$options": "i"}}, {"full_name": {"$regex": re.escape(q), "$options": "i"}}]
    users = await db.users.find(filt, {"_id": 0}).sort("created_at", -1).to_list(500)
    for u in users:
        u["role"] = effective_role(u.get("role"))
        ent = await entitlement(u["user_id"])
        u["plan_name"] = ent["plan"]["name"]
        u["portfolio_count"] = ent["portfolio_count"]
    return {"users": users, "roles": [r for r in ROLES if RANK[r] <= RANK[admin["role"]]]}


async def env_user(uid: str) -> dict:
    u = await db.users.find_one({"user_id": uid, **IN_ENV}, {"_id": 0})
    if not u:
        raise HTTPException(404, "User not found")
    return u


@api.get("/admin/users/{uid}")
async def admin_user_detail(uid: str, admin: dict = Depends(admin_only)):
    u = await env_user(uid)
    u["role"] = effective_role(u.get("role"))
    return {"user": u, **(await entitlement(uid)),
            "portfolios": await db.portfolios.find({"user_id": uid}, {"_id": 0, "content": 0}).to_list(100),
            "payments": await db.payments.find({"user_id": uid}, {"_id": 0}).sort("created_at", -1).to_list(100)}


class RoleIn(BaseModel):
    role: str


@api.patch("/admin/users/{uid}/role")
async def admin_set_role(uid: str, body: RoleIn, admin: dict = Depends(admin_only)):
    if body.role not in ROLES or RANK[body.role] > RANK[admin["role"]]:
        raise HTTPException(400, "Invalid role")
    u = await env_user(uid)
    if effective_role(u.get("role")) == "admin" and body.role != "admin":
        if await db.users.count_documents({"role": "admin", **IN_ENV}) <= 1:
            raise HTTPException(409, "At least one admin must remain")
    await db.users.update_one({"user_id": uid}, {"$set": {"role": body.role}})
    await audit(admin["user_id"], "user.role", uid, {"role": body.role})
    return {"ok": True}


class SuspendIn(BaseModel):
    suspended: bool


@api.patch("/admin/users/{uid}/suspend")
async def admin_suspend(uid: str, body: SuspendIn, admin: dict = Depends(admin_only)):
    if uid == admin["user_id"]:
        raise HTTPException(400, "You cannot suspend yourself")
    await env_user(uid)
    await db.users.update_one({"user_id": uid}, {"$set": {"suspended": body.suspended}})
    await audit(admin["user_id"], "user.suspend" if body.suspended else "user.unsuspend", uid, {})
    return {"ok": True}


@api.get("/admin/portfolios")
async def admin_portfolios(status: str = "", admin: dict = Depends(admin_only)):
    filt = {"status": status} if status else {}
    docs = await db.portfolios.find(filt, {"_id": 0, "content.personal.full_name": 1, "id": 1, "title": 1, "username": 1,
                                           "template_id": 1, "status": 1, "user_id": 1, "updated_at": 1}).sort("updated_at", -1).to_list(500)
    emails = {u["user_id"]: u.get("email") for u in await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1}).to_list(5000)}
    for d in docs:
        d["owner_email"] = emails.get(d["user_id"], "")
    return docs


@api.post("/admin/portfolios/{pid}/unpublish")
async def admin_unpublish(pid: str, admin: dict = Depends(admin_only)):
    res = await db.portfolios.update_one({"id": pid}, {"$set": {"status": "draft"}})
    if not res.matched_count:
        raise HTTPException(404, "Not found")
    await audit(admin["user_id"], "portfolio.unpublish", pid, {})
    return {"ok": True}


@api.get("/admin/templates")
async def admin_templates(admin: dict = Depends(admin_only)):
    return await db.templates.find({}, {"_id": 0}).sort("sort", 1).to_list(50)


class TemplatePatch(BaseModel):
    is_premium: Optional[bool] = None
    is_active: Optional[bool] = None
    description: Optional[str] = Field(None, max_length=300)


@api.patch("/admin/templates/{tid}")
async def admin_template_patch(tid: str, body: TemplatePatch, admin: dict = Depends(admin_only)):
    upd = body.model_dump(exclude_none=True)
    res = await db.templates.update_one({"id": tid}, {"$set": upd})
    if not res.matched_count:
        raise HTTPException(404, "Not found")
    await audit(admin["user_id"], "template.update", tid, upd)
    return {"ok": True}


@api.get("/admin/payments")
async def admin_payments(status: str = "", admin: dict = Depends(admin_only)):
    filt = {"status": status} if status else {}
    pays = await db.payments.find(filt, {"_id": 0}).sort("created_at", -1).to_list(500)
    users = {u["user_id"]: u for u in await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1, "full_name": 1}).to_list(5000)}
    admins = users
    for p in pays:
        u = users.get(p["user_id"], {})
        p["customer_email"], p["customer_name"] = u.get("email", ""), u.get("full_name", "")
        p["verified_by_email"] = admins.get(p.get("verified_by") or "", {}).get("email", "")
        p["duplicate_utr_count"] = await db.payments.count_documents({"transaction_reference": p["transaction_reference"]}) - 1
    return pays


class NoteIn(BaseModel):
    note: str = Field("", max_length=1000)


async def transition(pid: str, from_status: str, to_status: str, admin: dict, note: str) -> dict:
    p = await db.payments.find_one({"id": pid}, {"_id": 0})
    if not p:
        raise HTTPException(404, "Payment not found")
    if p["status"] != from_status:
        raise HTTPException(409, f"Payment is {p['status']}, expected {from_status}")
    try:
        updated = await db.payments.find_one_and_update(
            {"id": pid, "status": from_status},
            {"$set": {"status": to_status, "admin_note": note or p.get("admin_note", ""), "verified_by": admin["user_id"],
                      "verified_at": iso()}},
            projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    except DuplicateKeyError:
        raise HTTPException(409, "Another payment with this UTR is already approved.")
    if not updated:
        raise HTTPException(409, "Payment was changed by someone else. Refresh.")
    return updated


@api.post("/admin/payments/{pid}/approve")
async def approve_payment(pid: str, body: NoteIn, admin: dict = Depends(admin_only)):
    p = await db.payments.find_one({"id": pid}, {"_id": 0})
    if p and await db.payments.find_one({"transaction_reference": p["transaction_reference"], "status": "approved", "id": {"$ne": pid}}):
        raise HTTPException(409, "Another payment with this UTR is already approved.")
    p = await transition(pid, "pending", "approved", admin, body.note)
    plan = await get_plan(p["plan_id"])
    start = now()
    current = await db.subscriptions.find_one({"user_id": p["user_id"], "status": "active", "plan_id": plan["id"],
                                               "expires_at": {"$ne": None, "$gt": iso()}}, {"_id": 0})
    if current and plan.get("duration_days"):
        start = datetime.fromisoformat(current["expires_at"])
    await db.subscriptions.update_many({"user_id": p["user_id"], "status": "active", "plan_id": plan["id"]}, {"$set": {"status": "replaced"}})
    sub = {"id": nid(), "user_id": p["user_id"], "plan_id": plan["id"], "plan_name": plan["name"], "status": "active",
           "payment_id": pid, "starts_at": iso(),
           "expires_at": iso(start + timedelta(days=plan["duration_days"])) if plan.get("duration_days") else None,
           "created_at": iso()}
    await db.subscriptions.insert_one(sub.copy())
    await audit(admin["user_id"], "payment.approve", pid, {"utr": p["transaction_reference"], "amount": p["amount"], "plan": plan["id"]})
    await notify(p["user_id"], "Payment approved", f"Your payment for {plan['name']} (₹{p['amount']}) was verified. Your plan is now active.", email=True)
    return p


@api.post("/admin/payments/{pid}/reject")
async def reject_payment(pid: str, body: NoteIn, admin: dict = Depends(admin_only)):
    if not body.note.strip():
        raise HTTPException(400, "Add a note explaining the rejection")
    p = await transition(pid, "pending", "rejected", admin, body.note)
    await audit(admin["user_id"], "payment.reject", pid, {"utr": p["transaction_reference"], "note": body.note})
    await notify(p["user_id"], "Payment could not be verified", f"Your payment ({p['transaction_reference']}) was rejected: {body.note}", email=True)
    return p


@api.post("/admin/payments/{pid}/refund")
async def refund_payment(pid: str, body: NoteIn, admin: dict = Depends(admin_only)):
    p = await transition(pid, "approved", "refunded", admin, body.note)
    await db.subscriptions.update_many({"payment_id": pid, "status": "active"}, {"$set": {"status": "cancelled"}})
    await audit(admin["user_id"], "payment.refund", pid, {"note": body.note})
    await notify(p["user_id"], "Payment refunded", f"Your payment ({p['transaction_reference']}) was marked refunded. The related plan was cancelled.", email=True)
    return p


@api.patch("/admin/payments/{pid}/note")
async def payment_note(pid: str, body: NoteIn, admin: dict = Depends(admin_only)):
    res = await db.payments.update_one({"id": pid}, {"$set": {"admin_note": body.note}})
    if not res.matched_count:
        raise HTTPException(404, "Payment not found")
    await audit(admin["user_id"], "payment.note", pid, {"note": body.note})
    return {"ok": True}


@api.get("/admin/subscriptions")
async def admin_subs(admin: dict = Depends(admin_only)):
    subs = await db.subscriptions.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    emails = {u["user_id"]: u.get("email") for u in await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1}).to_list(5000)}
    for s in subs:
        s["email"] = emails.get(s["user_id"], "")
    return subs


@api.get("/admin/ai-usage")
async def admin_ai(admin: dict = Depends(admin_only)):
    top = await db.ai_usage.aggregate([{"$match": {"created_at": {"$gte": month_start()}}},
                                       {"$group": {"_id": "$user_id", "count": {"$sum": 1}}},
                                       {"$sort": {"count": -1}}, {"$limit": 20}]).to_list(20)
    emails = {u["user_id"]: u.get("email") for u in await db.users.find({}, {"_id": 0, "user_id": 1, "email": 1}).to_list(5000)}
    recent = await db.ai_usage.find({}, {"_id": 0}).sort("created_at", -1).to_list(50)
    for r in recent:
        r["email"] = emails.get(r["user_id"], "")
    return {"total": await db.ai_usage.count_documents({}),
            "month": await db.ai_usage.count_documents({"created_at": {"$gte": month_start()}}),
            "top_users": [{"email": emails.get(t["_id"], ""), "count": t["count"]} for t in top], "recent": recent}


@api.get("/admin/reports")
async def admin_reports(admin: dict = Depends(admin_only)):
    rev = await db.payments.aggregate([{"$match": {"status": "approved"}},
                                       {"$group": {"_id": {"$substr": ["$verified_at", 0, 7]}, "revenue": {"$sum": "$amount"}, "count": {"$sum": 1}}},
                                       {"$sort": {"_id": 1}}]).to_list(36)
    signups = await db.users.aggregate([{"$match": IN_ENV}, {"$group": {"_id": {"$substr": ["$created_at", 0, 7]}, "count": {"$sum": 1}}},
                                        {"$sort": {"_id": 1}}]).to_list(36)
    by_status = await db.payments.aggregate([{"$group": {"_id": "$status", "count": {"$sum": 1}}}]).to_list(10)
    return {"revenue_by_month": [{"month": r["_id"], "revenue": r["revenue"], "count": r["count"]} for r in rev],
            "signups_by_month": [{"month": s["_id"], "count": s["count"]} for s in signups],
            "payments_by_status": {s["_id"]: s["count"] for s in by_status},
            "audit_logs": await db.audit_logs.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)}


@api.get("/admin/settings")
async def admin_settings(admin: dict = Depends(admin_only)):
    pay = await db.payment_settings.find_one({"id": "default"}, {"_id": 0})
    pay["qr_file"] = await db.files.find_one({"id": pay.get("upi_qr_file_id") or "-"}, {"_id": 0, "original_filename": 1, "size": 1, "created_at": 1, "content_type": 1})
    return {"payment": pay,
            "platform": await db.platform_settings.find_one({"id": "platform"}, {"_id": 0}),
            "plans": await db.plans.find({}, {"_id": 0}).sort("sort", 1).to_list(20)}


class PaymentSettingsIn(BaseModel):
    payment_instructions: str = Field("", max_length=3000)
    manual_payment_enabled: bool = True
    upi_id: str = Field("", max_length=100)
    payee_name: str = Field("", max_length=100)


@api.put("/admin/settings/payment")
async def admin_payment_settings(body: PaymentSettingsIn, admin: dict = Depends(admin_only)):
    await db.payment_settings.update_one({"id": "default"}, {"$set": {**body.model_dump(), "updated_at": iso()}})
    await audit(admin["user_id"], "settings.payment", "default", body.model_dump())
    return {"ok": True}


@api.post("/admin/settings/qr")
async def admin_upload_qr(file: UploadFile = File(...), admin: dict = Depends(admin_only)):
    rec = await save_image(file, admin["user_id"], "payment_qr", is_public=False)
    await db.payment_settings.update_one({"id": "default"}, {"$set": {"upi_qr_file_id": rec["id"], "updated_at": iso()}})
    await audit(admin["user_id"], "settings.qr", rec["id"], {"filename": file.filename})
    return {"ok": True, "file_id": rec["id"]}


class PlatformIn(BaseModel):
    domain: str = Field("", max_length=120, pattern=r"^$|^[a-z0-9.-]+\.[a-z]{2,}$")
    domain_live: bool = False


@api.put("/admin/settings/platform")
async def admin_platform(body: PlatformIn, admin: dict = Depends(admin_only)):
    await db.platform_settings.update_one({"id": "platform"}, {"$set": {**body.model_dump(), "updated_at": iso()}})
    await audit(admin["user_id"], "settings.platform", "platform", body.model_dump())
    return {"ok": True}


class PlanIn(BaseModel):
    model_config = ConfigDict(extra="ignore", strict=True)
    name: Optional[str] = Field(None, min_length=1, max_length=40)
    price: Optional[int] = Field(None, ge=0, le=1000000)
    features: Optional[List[str]] = Field(None, max_length=20)
    ai_limit: Optional[int] = Field(None, ge=0, le=100000)
    max_portfolios: Optional[int] = Field(None, ge=0, le=1000)
    duration_days: Optional[int] = Field(None, ge=1, le=3650)
    premium_templates: Optional[bool] = None
    remove_branding: Optional[bool] = None
    can_publish: Optional[bool] = None
    advanced_customization: Optional[bool] = None
    priority_support: Optional[bool] = None
    is_active: Optional[bool] = None


@api.put("/admin/plans/{plan_id}")
async def admin_plan(plan_id: str, body: PlanIn, admin: dict = Depends(admin_only)):
    upd = body.model_dump(exclude_none=True)
    if plan_id == "free":
        upd.pop("price", None)
        upd.pop("is_active", None)
    res = await db.plans.update_one({"id": plan_id}, {"$set": upd})
    if not res.matched_count:
        raise HTTPException(404, "Plan not found")
    await audit(admin["user_id"], "plan.update", plan_id, upd)
    return await get_plan(plan_id)


@api.get("/admin/support")
async def admin_support(admin: dict = Depends(admin_only)):
    return await db.support_requests.find({}, {"_id": 0}).sort("created_at", -1).to_list(300)


class SupportStatus(BaseModel):
    status: str = Field(..., pattern=r"^(open|in_progress|closed)$")


@api.patch("/admin/support/{sid}")
async def admin_support_status(sid: str, body: SupportStatus, admin: dict = Depends(admin_only)):
    res = await db.support_requests.update_one({"id": sid}, {"$set": {"status": body.status}})
    if not res.matched_count:
        raise HTTPException(404, "Not found")
    await audit(admin["user_id"], "support.status", sid, {"status": body.status})
    return {"ok": True}


REMINDER_DAYS = 3


async def send_renewal_reminders() -> int:
    n = now()
    sent = 0
    async for s in db.subscriptions.find({"status": "active", "expires_at": {"$ne": None, "$gt": iso(n), "$lte": iso(n + timedelta(days=REMINDER_DAYS))},
                                          "reminder_sent": {"$ne": True}}, {"_id": 0}):
        claimed = await db.subscriptions.update_one({"id": s["id"], "reminder_sent": {"$ne": True}}, {"$set": {"reminder_sent": True}})
        if not claimed.modified_count:
            continue
        exp = datetime.fromisoformat(s["expires_at"]).strftime("%d %b %Y")
        await notify(s["user_id"], f"Your {s['plan_name']} plan ends on {exp}",
                     f"Your {s['plan_name']} access ends on {exp}. Payments are manual UPI transfers and are never auto-debited, "
                     "so to keep your premium features, open Subscription in your dashboard and pay again. Your plan is extended once our team verifies the payment.",
                     email=True)
        sent += 1
    return sent


@api.post("/cron/renewal-reminders")
async def cron_renewal_reminders(request: Request):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    secret = os.environ.get("WEBHOOK_CRON_SECRET", "")
    auth = request.headers.get("authorization", "")
    if not secret or not auth.startswith("Bearer ") or not hmac.compare_digest(auth[7:], secret):
        raise HTTPException(401, "Unauthorized")
    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        raise HTTPException(400, "Invalid body")
    run_id = request.headers.get("x-webhook-id") or body.get("run_id") or nid()
    try:
        await db.cron_runs.insert_one({"run_id": run_id, "job": "renewal-reminders", "created_at": iso()})
    except DuplicateKeyError:
        return {"accepted": True, "duplicate": True}
    async def job():
        await send_renewal_reminders()
        await retry_failed_emails()
    run_bg(job())
    return {"accepted": True}


app.include_router(api)
app.include_router(clerk_router)

CORS_ORIGINS = [o.strip().rstrip("/") for o in os.environ.get('CORS_ORIGINS', '*').split(',') if o.strip()]

app.add_middleware(
    CORSMiddleware,
    # Cookies are only shared with origins you list explicitly, never with "any site".
    allow_credentials="*" not in CORS_ORIGINS,
    allow_origins=CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')


@app.on_event("startup")
async def startup():
    app.state.index_task = asyncio.create_task(ensure_indexes())
    await seed()
    await db.ai_locks.delete_many({})
    for old, new in RETIRED_ROLES.items():
        await db.users.update_many({"role": old}, {"$set": {"role": new}})


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
