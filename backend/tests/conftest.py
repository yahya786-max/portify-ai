# Shared fixtures: Clerk test users/tokens (dev instance), Mongo handle, API base URL
import io
import json
import os
import subprocess
import urllib.parse
import urllib.request

import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient


def _frontend_url():
    for line in open("/app/frontend/.env"):
        if line.startswith("REACT_APP_BACKEND_URL="):
            return line.split("=", 1)[1].strip().strip('"').rstrip("/")


BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or _frontend_url()).rstrip("/")
API = f"{BASE_URL}/api"


def _secret(name):
    if os.environ.get(name):
        return os.environ[name]
    for pid in subprocess.run(["pgrep", "-f", "uvicorn"], capture_output=True, text=True).stdout.split():
        try:
            for kv in open(f"/proc/{pid}/environ", "rb").read().split(b"\0"):
                if kv.startswith(name.encode() + b"="):
                    return kv.split(b"=", 1)[1].decode()
        except OSError:
            pass
    return dotenv_values("/app/backend/.env").get(name)


SK = _secret("CLERK_SECRET_KEY")


def bapi(path, body=None):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, None if body is None else json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json",
                                          "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))


def clerk_user(name):
    email = f"{name}+clerk_test@example.com"
    found = bapi("/users?" + urllib.parse.urlencode({"email_address": email}))
    return found[0] if found else bapi("/users", {"email_address": [email], "password": "Test-pass-12345!",
                                                   "skip_password_checks": True, "first_name": name.title()})


def clerk_token(u):
    s = bapi("/sessions", {"user_id": u["id"]})
    return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]


def png_bytes(color="white", size=(40, 40)):
    from PIL import Image
    b = io.BytesIO()
    Image.new("RGB", size, color).save(b, "PNG")
    return b.getvalue()


@pytest.fixture(scope="session")
def db():
    env = dotenv_values("/app/backend/.env")
    return MongoClient(env["MONGO_URL"])[env["DB_NAME"]]


def _session(tok):
    s = requests.Session()
    s.headers.update({"Authorization": f"Bearer {tok}"})
    return s


@pytest.fixture(scope="session")
def admin_user():
    return clerk_user("admin")


@pytest.fixture(scope="session")
def member_user():
    return clerk_user("member")


@pytest.fixture(scope="session")
def admin(admin_user):
    return _session(clerk_token(admin_user))


@pytest.fixture(scope="session")
def member(member_user):
    return _session(clerk_token(member_user))


@pytest.fixture(scope="session")
def free_user(db):
    """Fresh TEST free-plan user (testfree+clerk_test). Re-used across runs; ensured member role."""
    u = clerk_user("testfree")
    s = _session(clerk_token(u))
    s.get(f"{API}/me")
    db.users.update_one({"user_id": u["id"]}, {"$set": {"role": "member", "env": "preview", "suspended": False}})
    return u, s
