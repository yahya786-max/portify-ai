# Portify AI backend regression suite (run serially: pytest -n 0 /app/backend/tests/test_portify_api.py)
import uuid
from datetime import date, timedelta

import pytest
import requests

from conftest import API, png_bytes


def utr():
    return "TEST" + uuid.uuid4().hex[:10].upper()


TODAY = date.today().isoformat()
CONTENT = {"personal": {"full_name": "TEST Free User", "title": "Web Developer", "location": "Pune",
                        "email": "testfree@example.com", "intro": "I build websites"},
           "about": "i build react apps", "skills": [{"name": "React"}, {"name": "Python"}],
           "projects": [{"name": "Todo app", "description": "react todo", "tech": "React"}]}


@pytest.fixture(scope="module", autouse=True)
def reset_free_user(free_user, db):
    """Reset only the TEST free user's own state so the suite is rerunnable."""
    u, s = free_user
    for p in s.get(f"{API}/portfolios").json():
        s.delete(f"{API}/portfolios/{p['id']}")
    db.subscriptions.update_many({"user_id": u["id"], "status": "active"}, {"$set": {"status": "test_reset"}})
    db.ai_usage.delete_many({"user_id": u["id"]})
    yield
    for p in s.get(f"{API}/portfolios").json():
        s.delete(f"{API}/portfolios/{p['id']}")
    db.subscriptions.update_many({"user_id": u["id"], "status": "active"}, {"$set": {"status": "test_reset"}})
    db.users.update_one({"user_id": u["id"]}, {"$set": {"suspended": False}})


# ---------- Public endpoints ----------
class TestPublic:
    def test_root(self):
        assert requests.get(f"{API}/").json()["ok"] is True

    def test_plans(self):
        plans = {p["id"]: p for p in requests.get(f"{API}/plans").json()}
        assert set(plans) >= {"free", "pro", "premium"}
        assert plans["free"]["price"] == 0 and plans["pro"]["price"] == 499 and plans["premium"]["price"] == 149

    def test_templates(self):
        t = requests.get(f"{API}/templates").json()
        assert len(t) == 8
        assert sum(1 for x in t if x["is_premium"]) == 4

    def test_support_submit_and_validation(self):
        r = requests.post(f"{API}/support", json={"name": "TEST_user", "email": "t@example.com", "category": "general",
                                                  "subject": "TEST subject", "message": "TEST hello there"})
        assert r.status_code == 200 and r.json()["ok"]
        assert requests.post(f"{API}/support", json={"name": "x", "email": "bad", "subject": "s", "message": "m"}).status_code == 422

    def test_public_unknown_portfolio(self):
        assert requests.get(f"{API}/public/portfolios/no-such-user-xyz").status_code == 404


# ---------- Auth & RBAC ----------
class TestSecurity:
    def test_no_token_401(self):
        for path in ["/me", "/portfolios", "/payments", "/admin/overview", "/checkout/qr"]:
            assert requests.get(f"{API}{path}").status_code == 401, path

    def test_bad_token_401(self):
        assert requests.get(f"{API}/me", headers={"Authorization": "Bearer abc.def.ghi"}).status_code == 401

    def test_member_admin_403(self, member):
        for path in ["/admin/overview", "/admin/users", "/admin/payments", "/admin/settings", "/admin/reports",
                     "/admin/ai-usage", "/admin/subscriptions", "/admin/support", "/admin/templates", "/admin/portfolios"]:
            assert member.get(f"{API}{path}").status_code == 403, path
        assert member.post(f"{API}/admin/payments/x/approve", json={}).status_code == 403
        assert member.put(f"{API}/admin/plans/pro", json={"price": 1}).status_code == 403

    def test_role_in_body_ignored(self, member):
        me = member.get(f"{API}/me").json()
        member.put(f"{API}/me", json={"full_name": me["user"].get("full_name", ""), "role": "admin",
                                      "avatar_file_id": me["user"].get("avatar_file_id", "")})
        assert member.get(f"{API}/me").json()["user"]["role"] == "member"
        assert member.get(f"{API}/admin/overview").status_code == 403

    def test_admin_access(self, admin):
        d = admin.get(f"{API}/admin/overview").json()
        for k in ["total_users", "pending_payments", "verified_revenue", "ai_generations_month"]:
            assert k in d


# ---------- Portfolios, publishing, AI on free plan ----------
class TestFreePortfolio:
    state = {}

    def test_create_and_limit(self, free_user):
        _, s = free_user
        r = s.post(f"{API}/portfolios", json={"title": "TEST_P", "template_id": "student-minimal", "theme": "light",
                                              "portfolio_type": "web_developer", "content": CONTENT})
        assert r.status_code == 200, r.text
        self.state["pid"] = r.json()["id"]
        assert s.get(f"{API}/portfolios/{self.state['pid']}").json()["content"]["personal"]["full_name"] == "TEST Free User"
        assert s.post(f"{API}/portfolios", json={"title": "TEST_P2"}).status_code == 402

    def test_premium_template_blocked(self, free_user):
        _, s = free_user
        r = s.put(f"{API}/portfolios/{self.state['pid']}", json={"template_id": "dark-modern", "content": CONTENT})
        assert r.status_code == 402

    def test_update_persists(self, free_user):
        _, s = free_user
        r = s.put(f"{API}/portfolios/{self.state['pid']}", json={"title": "TEST_P", "template_id": "academic", "theme": "dark",
                                                                 "portfolio_type": "web_developer", "content": {**CONTENT, "headline": "TEST headline"},
                                                                 "sections": [{"key": "skills", "visible": False}]})
        assert r.status_code == 200
        d = s.get(f"{API}/portfolios/{self.state['pid']}").json()
        assert d["template_id"] == "academic" and d["theme"] == "dark" and d["content"]["headline"] == "TEST headline"
        assert d["sections"][0] == {"key": "skills", "visible": False} and len(d["sections"]) == 8

    def test_isolation(self, member):
        pid = self.state["pid"]
        assert member.get(f"{API}/portfolios/{pid}").status_code == 404
        assert member.put(f"{API}/portfolios/{pid}", json={"content": CONTENT}).status_code == 404
        assert member.delete(f"{API}/portfolios/{pid}").status_code == 404
        assert member.post(f"{API}/portfolios/{pid}/publish", json={"username": "hijack-test"}).status_code == 404

    def test_username_check(self, free_user):
        _, s = free_user
        assert "reserved" in s.get(f"{API}/usernames/check", params={"username": "admin"}).json()["reason"].lower()
        assert s.get(f"{API}/usernames/check", params={"username": "rahultest"}).json()["reason"] == "Already taken"
        assert s.get(f"{API}/usernames/check", params={"username": "-ab"}).json()["available"] is False
        assert s.get(f"{API}/usernames/check", params={"username": "fuckyou1"}).json()["available"] is False

    def test_publish_flow(self, free_user):
        _, s = free_user
        pid = self.state["pid"]
        assert s.post(f"{API}/portfolios/{pid}/publish", json={"username": "rahultest"}).status_code == 409
        assert s.post(f"{API}/portfolios/{pid}/publish", json={"username": "admin"}).status_code == 400
        name = "test-free-" + uuid.uuid4().hex[:6]
        r = s.post(f"{API}/portfolios/{pid}/publish", json={"username": name})
        assert r.status_code == 200 and r.json()["status"] == "published"
        pub = requests.get(f"{API}/public/portfolios/{name}")
        assert pub.status_code == 200 and pub.json()["show_branding"] is True
        assert "user_id" not in pub.json()
        assert s.post(f"{API}/portfolios/{pid}/unpublish").json()["status"] == "draft"
        assert requests.get(f"{API}/public/portfolios/{name}").status_code == 404

    def test_ai_generate_counter(self, free_user):
        _, s = free_user
        before = s.get(f"{API}/me").json()["ai_used"]
        r = s.post(f"{API}/portfolios/{self.state['pid']}/generate", timeout=150)
        assert r.status_code == 200, r.text
        g = r.json()["generated"]
        assert isinstance(g["headline"], str) and g["headline"]
        assert s.get(f"{API}/me").json()["ai_used"] == before + 1

    def test_ai_limit_402(self, free_user, db):
        u, s = free_user
        # simulate usage up to limit (only for TEST user) instead of burning AI credits
        used = s.get(f"{API}/me").json()["ai_used"]
        from datetime import datetime, timezone
        ts = datetime.now(timezone.utc).isoformat()
        db.ai_usage.insert_many([{"id": f"TEST_{i}", "user_id": u["id"], "usage_type": "test", "created_at": ts}
                                 for i in range(5 - used)])
        assert s.post(f"{API}/portfolios/{self.state['pid']}/generate", timeout=60).status_code == 402
        db.ai_usage.delete_many({"user_id": u["id"], "usage_type": "test"})

    def test_suspend_blocks(self, admin, free_user):
        u, s = free_user
        assert admin.patch(f"{API}/admin/users/{u['id']}/suspend", json={"suspended": True}).status_code == 200
        assert s.get(f"{API}/me").status_code == 403
        assert admin.patch(f"{API}/admin/users/{u['id']}/suspend", json={"suspended": False}).status_code == 200
        assert s.get(f"{API}/me").status_code == 200


# ---------- Object storage uploads ----------
class TestUploads:
    def test_upload_and_read(self, free_user, db):
        _, s = free_user
        data = png_bytes("red")
        r = s.post(f"{API}/uploads", data={"kind": "avatar"}, files={"file": ("a.png", data, "image/png")}, timeout=60)
        assert r.status_code == 200, r.text
        body = r.json()
        assert "storage_path" not in body
        rec = db.files.find_one({"id": body["id"]})
        assert rec["storage_path"].startswith("portify-ai/") and rec["owner_id"] and rec["is_deleted"] is False
        g = requests.get(f"{API}/files/{body['id']}", timeout=60)
        assert g.status_code == 200 and g.content == data and g.headers["content-type"].startswith("image/png")

    def test_reject_pdf_and_oversize(self, free_user):
        _, s = free_user
        assert s.post(f"{API}/uploads", data={"kind": "avatar"}, files={"file": ("a.pdf", b"%PDF-1.4 x", "application/pdf")}).status_code == 400
        big = b"\x89PNG" + b"0" * (5 * 1024 * 1024 + 10)
        assert s.post(f"{API}/uploads", data={"kind": "avatar"}, files={"file": ("b.png", big, "image/png")}, timeout=90).status_code == 413
        assert s.post(f"{API}/uploads", data={"kind": "evil"}, files={"file": ("a.png", png_bytes(), "image/png")}).status_code == 400


# ---------- Manual UPI payments + admin verification ----------
class TestPayments:
    state = {}

    def test_checkout_settings(self, free_user):
        _, s = free_user
        d = s.get(f"{API}/checkout/settings").json()
        assert d["has_qr"] is True and d["manual_payment_enabled"] is True
        q = s.get(f"{API}/checkout/qr")
        assert q.status_code == 200 and q.headers["content-type"].startswith("image/")

    def test_submit_validation(self, free_user):
        _, s = free_user
        assert s.post(f"{API}/payments", data={"plan_id": "premium", "transaction_reference": "12-3", "payment_date": TODAY}).status_code == 400
        fut = (date.today() + timedelta(days=3)).isoformat()
        assert s.post(f"{API}/payments", data={"plan_id": "premium", "transaction_reference": utr(), "payment_date": fut}).status_code == 400
        assert s.post(f"{API}/payments", data={"plan_id": "free", "transaction_reference": utr(), "payment_date": TODAY}).status_code == 400

    def test_submit_pending_with_screenshot(self, free_user):
        _, s = free_user
        ref = utr()
        r = s.post(f"{API}/payments", data={"plan_id": "premium", "transaction_reference": ref, "payment_date": TODAY},
                   files={"screenshot": ("proof.png", png_bytes("blue"), "image/png")}, timeout=60)
        assert r.status_code == 200, r.text
        p = r.json()
        assert p["status"] == "pending" and p["amount"] == 149 and p["proof_file_id"]
        self.state.update(pay=p["id"], utr=ref, proof=p["proof_file_id"])
        assert any(x["id"] == p["id"] and x["status"] == "pending" for x in s.get(f"{API}/payments").json())
        assert s.get(f"{API}/me").json()["plan"]["id"] == "free"  # not activated client-side
        assert s.post(f"{API}/payments", data={"plan_id": "premium", "transaction_reference": ref, "payment_date": TODAY}).status_code == 409

    def test_proof_access(self, free_user, member, admin):
        _, s = free_user
        fid = self.state["proof"]
        assert requests.get(f"{API}/files/{fid}").status_code == 401
        assert member.get(f"{API}/files/{fid}").status_code == 404
        assert s.get(f"{API}/files/{fid}").status_code == 200
        assert admin.get(f"{API}/files/{fid}").status_code == 200

    def test_admin_list_and_reject_needs_note(self, admin):
        pend = admin.get(f"{API}/admin/payments", params={"status": "pending"}).json()
        p = next(x for x in pend if x["id"] == self.state["pay"])
        assert p["customer_email"] == "testfree+clerk_test@example.com"
        assert admin.post(f"{API}/admin/payments/{p['id']}/reject", json={"note": ""}).status_code == 400

    def test_approve_activates(self, admin, free_user, member):
        _, s = free_user
        assert member.post(f"{API}/admin/payments/{self.state['pay']}/approve", json={}).status_code == 403
        r = admin.post(f"{API}/admin/payments/{self.state['pay']}/approve", json={"note": "TEST ok"})
        assert r.status_code == 200 and r.json()["status"] == "approved"
        me = s.get(f"{API}/me").json()
        assert me["plan"]["id"] == "premium" and me["subscription"]["expires_at"]
        assert any(n["title"] == "Payment approved" for n in s.get(f"{API}/notifications").json())
        assert admin.post(f"{API}/admin/payments/{self.state['pay']}/approve", json={}).status_code == 409

    def test_reject_other_payment(self, admin, free_user):
        _, s = free_user
        r = s.post(f"{API}/payments", data={"plan_id": "pro", "transaction_reference": utr(), "payment_date": TODAY})
        pid = r.json()["id"]
        r = admin.post(f"{API}/admin/payments/{pid}/reject", json={"note": "TEST not received"})
        assert r.status_code == 200 and r.json()["status"] == "rejected"
        assert s.get(f"{API}/me").json()["plan"]["id"] == "premium"

    def test_refund_cancels(self, admin, free_user, db):
        u, s = free_user
        r = admin.post(f"{API}/admin/payments/{self.state['pay']}/refund", json={"note": "TEST refund"})
        assert r.status_code == 200 and r.json()["status"] == "refunded"
        assert db.subscriptions.find_one({"payment_id": self.state["pay"]})["status"] == "cancelled"
        assert s.get(f"{API}/me").json()["plan"]["id"] == "free"

    def test_refund_restores_previous_plan(self, admin, free_user):
        """Pro (lifetime) then Premium; refunding Premium should leave user on Pro (expected business behaviour)."""
        _, s = free_user
        ids = []
        for plan in ("pro", "premium"):
            pid = s.post(f"{API}/payments", data={"plan_id": plan, "transaction_reference": utr(), "payment_date": TODAY}).json()["id"]
            assert admin.post(f"{API}/admin/payments/{pid}/approve", json={}).status_code == 200
            ids.append(pid)
        assert s.get(f"{API}/me").json()["plan"]["id"] == "premium"
        admin.post(f"{API}/admin/payments/{ids[1]}/refund", json={"note": "TEST"})
        assert s.get(f"{API}/me").json()["plan"]["id"] == "pro", "Refunding Premium dropped the user's paid lifetime Pro plan"


# ---------- Admin settings / plans / templates ----------
class TestAdminSettings:
    def test_plan_price_edit_reflects(self, admin):
        orig = admin.get(f"{API}/admin/settings").json()
        prem = next(p for p in orig["plans"] if p["id"] == "premium")
        try:
            assert admin.put(f"{API}/admin/plans/premium", json={"price": 151}).json()["price"] == 151
            assert next(p for p in requests.get(f"{API}/plans").json() if p["id"] == "premium")["price"] == 151
            assert admin.put(f"{API}/admin/plans/premium", json={"price": -1}).status_code in (400, 422)
        finally:
            admin.put(f"{API}/admin/plans/premium", json={"price": prem["price"]})
        assert admin.put(f"{API}/admin/plans/free", json={"price": 99}).json()["price"] == 0

    def test_template_toggle(self, admin):
        t = next(x for x in admin.get(f"{API}/admin/templates").json() if x["id"] == "academic")
        try:
            admin.patch(f"{API}/admin/templates/academic", json={"is_premium": not t["is_premium"]})
            assert next(x for x in requests.get(f"{API}/templates").json() if x["id"] == "academic")["is_premium"] != t["is_premium"]
        finally:
            admin.patch(f"{API}/admin/templates/academic", json={"is_premium": t["is_premium"]})

    def test_settings_resave(self, admin):
        s = admin.get(f"{API}/admin/settings").json()
        pay, plat = s["payment"], s["platform"]
        assert admin.put(f"{API}/admin/settings/payment", json={k: pay.get(k) for k in ["payment_instructions", "manual_payment_enabled", "upi_id", "payee_name"]}).status_code == 200
        assert admin.put(f"{API}/admin/settings/platform", json={"domain": "Bad Domain!", "domain_live": False}).status_code == 422
        assert admin.put(f"{API}/admin/settings/platform", json={"domain": plat.get("domain", ""), "domain_live": plat.get("domain_live", False)}).status_code == 200

    def test_role_guards(self, admin, admin_user, db):
        assert admin.patch(f"{API}/admin/users/{admin_user['id']}/role", json={"role": "superuser"}).status_code == 400
        assert admin.patch(f"{API}/admin/users/{admin_user['id']}/suspend", json={"suspended": True}).status_code == 400
        if db.users.count_documents({"role": "admin", "env": {"$in": ["preview", None]}}) == 1:
            assert admin.patch(f"{API}/admin/users/{admin_user['id']}/role", json={"role": "member"}).status_code == 409

    def test_other_env_user_hidden(self, admin, db):
        db.users.insert_one({"user_id": "TEST_other_env", "role": "admin", "env": "other", "email": "o@example.com"})
        try:
            ids = [u["user_id"] for u in admin.get(f"{API}/admin/users").json()["users"]]
            assert "TEST_other_env" not in ids
            assert admin.patch(f"{API}/admin/users/TEST_other_env/role", json={"role": "member"}).status_code == 404
        finally:
            db.users.delete_one({"user_id": "TEST_other_env"})
