"""API tests against a local MongoDB with fake sign-in and storage; no external services.

Start MongoDB, then run from backend/:  pytest offline_tests -n 0
Uses its own throwaway database, which is dropped before and after the run.
"""
import io
import os
import sys
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from pymongo import MongoClient

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
MONGO_URL = os.environ.get("TEST_MONGO_URL", "mongodb://127.0.0.1:27017")
DB_NAME = "portify_offline_test"
os.environ.update(MONGO_URL=MONGO_URL, DB_NAME=DB_NAME, WEBHOOK_CRON_SECRET="s3cret")
import server  # noqa: E402

USER = {"user_id": "u1"}
server.app.dependency_overrides[server.require_user] = lambda: USER
server.require_user = lambda request: USER
server.put_object = lambda path, data, ct: {"path": path, "size": len(data)}
server._clerk_profile = lambda uid: {"email": f"{uid}@x.com", "full_name": uid, "is_admin": uid == "admin"}


@pytest.fixture(scope="module")
def client():
    MongoClient(MONGO_URL).drop_database(DB_NAME)
    with TestClient(server.app, raise_server_exceptions=False) as c:
        yield c
    MongoClient(MONGO_URL).drop_database(DB_NAME)


def as_user(uid):
    USER["user_id"] = uid


def body(**kw):
    return {"title": "T", "content": {"personal": {"full_name": "Asha"}}, **kw}


def test_public_endpoints(client):
    for path in ["/", "/plans", "/templates", "/config/public", "/sitemap.xml"]:
        assert client.get("/api" + path).status_code == 200, path


def test_portfolio_lifecycle(client):
    as_user("u1")
    pid = client.post("/api/portfolios", json=body()).json()["id"]
    assert client.post("/api/portfolios", json=body()).status_code == 402
    assert client.put(f"/api/portfolios/{pid}", json=body(theme="dark")).json()["theme"] == "dark"
    assert client.post(f"/api/portfolios/{pid}/publish", json={"username": "admin"}).status_code == 400
    assert client.post(f"/api/portfolios/{pid}/publish", json={"username": "asha-dev"}).status_code == 200
    assert client.get("/api/public/portfolios/asha-dev").status_code == 200
    assert client.post("/api/public/portfolios/asha-dev/view").status_code == 200
    assert client.get("/api/portfolios").json()[0]["views_7d"] == 1


def pay(client, utr, date):
    return client.post("/api/payments", data={"plan_id": "pro", "transaction_reference": utr, "payment_date": date})


def test_payment_flow(client):
    as_user("admin")
    png = io.BytesIO(b"\x89PNG fake")
    assert client.post("/api/admin/settings/qr", files={"file": ("q.png", png, "image/png")}).status_code == 200
    as_user("u2")
    p = pay(client, "123456789012", datetime.now(timezone.utc).date().isoformat())
    assert p.status_code == 200, p.text
    as_user("admin")
    assert client.post(f"/api/admin/payments/{p.json()['id']}/approve", json={}).status_code == 200
    as_user("u2")
    assert client.get("/api/me").json()["plan"]["id"] == "pro"


def test_today_in_india_is_not_a_future_date(client, monkeypatch):
    """01:00 IST on 10 March is still 9 March in UTC."""
    monkeypatch.setattr(server, "now", lambda: datetime(2026, 3, 9, 19, 30, tzinfo=timezone.utc))
    as_user("u3")
    r = pay(client, "999999999999", "2026-03-10")
    assert r.status_code == 200, r.text
    tomorrow = (datetime(2026, 3, 10) + timedelta(days=1)).date().isoformat()
    assert pay(client, "888888888888", tomorrow).status_code == 400


def test_cors_does_not_allow_credentials_for_any_site(client):
    r = client.get("/api/plans", headers={"Origin": "https://evil.example", "Cookie": "__session=x"})
    assert r.headers.get("access-control-allow-credentials") != "true"


def test_concurrent_view_is_not_an_error(client, monkeypatch):
    from pymongo.errors import DuplicateKeyError

    async def clash(*a, **k):
        raise DuplicateKeyError("race")
    collection = type(server.db.portfolio_views)
    monkeypatch.setattr(collection, "update_one", clash)
    assert client.post("/api/public/portfolios/asha-dev/view").status_code == 200


def test_clerk_outage_is_503(client, monkeypatch):
    import requests

    def down(uid):
        raise requests.ConnectionError("down")
    monkeypatch.setattr(server, "_clerk_profile", down)
    as_user("brand-new")
    assert client.get("/api/me").status_code == 503


def test_admin_and_support(client):
    as_user("admin")
    for path in ["overview", "users", "users/u1", "portfolios", "templates", "payments", "subscriptions",
                 "ai-usage", "reports", "settings", "support"]:
        assert client.get("/api/admin/" + path).status_code == 200, path
    assert client.put("/api/admin/plans/pro", json={"price": 599}).json()["price"] == 599
    msg = {"name": "A", "email": "a@x.com", "subject": "Hi", "message": "Hello there"}
    assert client.post("/api/support", json=msg).status_code == 200


def test_cron_needs_secret(client):
    assert client.post("/api/cron/renewal-reminders").status_code == 401
    ok = client.post("/api/cron/renewal-reminders", headers={"Authorization": "Bearer s3cret"}, json={})
    assert ok.json()["accepted"] is True
