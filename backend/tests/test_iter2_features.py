# Iteration-2 features: real QR serving, payment settings, payment emails, renewal reminders cron, view counter
# Run serially: pytest -n 0 test_iter2_features.py   (NEVER uploads/replaces the admin QR)
import hashlib
import time
import uuid
from datetime import date, datetime, timedelta, timezone

import pytest
import requests
from dotenv import dotenv_values

from conftest import API

QR_SHA = "a68557a538bf44b9d2b0748f9cd94b1ac5ad39a768ba7a3b05b3159b9d54ea0c"
TODAY = date.today().isoformat()
CRON_SECRET = dotenv_values("/app/backend/.env").get("WEBHOOK_CRON_SECRET")  # never printed


def utr():
    return "TEST" + uuid.uuid4().hex[:10].upper()


def wait_for(fn, secs=15):
    for _ in range(secs * 2):
        v = fn()
        if v:
            return v
        time.sleep(0.5)
    return fn()


@pytest.fixture(scope="module", autouse=True)
def reset(free_user, db):
    u, s = free_user
    for p in s.get(f"{API}/portfolios").json():
        s.delete(f"{API}/portfolios/{p['id']}")
    db.subscriptions.update_many({"user_id": u["id"], "status": "active"}, {"$set": {"status": "test_reset"}})
    yield
    for p in s.get(f"{API}/portfolios").json():
        s.delete(f"{API}/portfolios/{p['id']}")
    db.subscriptions.update_many({"user_id": u["id"], "status": "active"}, {"$set": {"status": "test_reset"}})


# ---------- QR serving (read-only) ----------
class TestQR:
    def test_member_gets_real_qr(self, member):
        r = member.get(f"{API}/checkout/qr", timeout=60)
        assert r.status_code == 200
        assert r.headers["content-type"] == "image/jpeg"
        assert hashlib.sha256(r.content).hexdigest() == QR_SHA

    def test_qr_no_auth(self):
        assert requests.get(f"{API}/checkout/qr").status_code == 401

    def test_admin_settings_qr_meta(self, admin, member):
        d = admin.get(f"{API}/admin/settings").json()
        assert d["payment"]["upi_qr_file_id"] == "5cfafadc-0960-4bc6-8dc3-05c15efd7670"
        assert d["payment"]["qr_file"]["original_filename"] == "scanner of fam.jpeg"
        assert member.get(f"{API}/admin/settings").status_code == 403
        assert member.put(f"{API}/admin/settings/payment", json={"manual_payment_enabled": False}).status_code == 403
        assert member.post(f"{API}/admin/settings/qr", files={"file": ("x.png", b"x", "image/png")}).status_code == 403


# ---------- Payment settings toggle (restored) ----------
class TestPaymentSettings:
    def test_toggle_and_instructions_restore(self, admin, free_user):
        _, s = free_user
        pay = admin.get(f"{API}/admin/settings").json()["payment"]
        orig = {k: pay.get(k) for k in ["payment_instructions", "manual_payment_enabled", "upi_id", "payee_name"]}
        try:
            assert admin.put(f"{API}/admin/settings/payment", json={**orig, "manual_payment_enabled": False,
                                                                     "payment_instructions": "TEST_instr"}).status_code == 200
            cs = s.get(f"{API}/checkout/settings").json()
            assert cs["manual_payment_enabled"] is False and cs["payment_instructions"] == "TEST_instr"
            r = s.post(f"{API}/payments", data={"plan_id": "premium", "transaction_reference": utr(), "payment_date": TODAY})
            assert r.status_code == 400
        finally:
            admin.put(f"{API}/admin/settings/payment", json=orig)
        cs = s.get(f"{API}/checkout/settings").json()
        assert cs["manual_payment_enabled"] is True and cs["payment_instructions"] == orig["payment_instructions"]
        assert admin.get(f"{API}/admin/settings").json()["payment"]["upi_qr_file_id"] == pay["upi_qr_file_id"]


# ---------- Payment emails on approve / reject / refund ----------
class TestPaymentEmails:
    def _pay(self, s, plan="premium"):
        r = s.post(f"{API}/payments", data={"plan_id": plan, "transaction_reference": utr(), "payment_date": TODAY})
        assert r.status_code == 200, r.text
        return r.json()["id"]

    def _note(self, db, uid, title):
        return db.notifications.find_one({"user_id": uid, "title": title}, sort=[("created_at", -1)])

    def test_approve_email(self, admin, free_user, db):
        u, s = free_user
        pid = self._pay(s)
        r = admin.post(f"{API}/admin/payments/{pid}/approve", json={"note": "TEST ok"})
        assert r.status_code == 200 and r.json()["status"] == "approved"
        assert s.get(f"{API}/me").json()["plan"]["id"] == "premium"
        n = wait_for(lambda: (lambda d: d if d and d.get("emailed") else None)(self._note(db, u["id"], "Payment approved")), 20)
        assert n is not None and n["emailed"] is True, f"approve notification not emailed: {self._note(db, u['id'], 'Payment approved')}"
        TestPaymentEmails.approved = pid

    def test_refund_email(self, admin, free_user, db):
        u, s = free_user
        r = admin.post(f"{API}/admin/payments/{TestPaymentEmails.approved}/refund", json={"note": "TEST refund"})
        assert r.status_code == 200 and r.json()["status"] == "refunded"
        assert s.get(f"{API}/me").json()["plan"]["id"] == "free"
        n = wait_for(lambda: (lambda d: d if d and d.get("emailed") else None)(self._note(db, u["id"], "Payment refunded")), 20)
        assert n is not None and n["emailed"] is True

    def test_reject_email(self, admin, free_user, db):
        u, s = free_user
        pid = self._pay(s, "pro")
        assert admin.post(f"{API}/admin/payments/{pid}/reject", json={"note": ""}).status_code == 400
        r = admin.post(f"{API}/admin/payments/{pid}/reject", json={"note": "TEST not received"})
        assert r.status_code == 200 and r.json()["status"] == "rejected"
        n = wait_for(lambda: (lambda d: d if d and d.get("emailed") else None)(self._note(db, u["id"], "Payment could not be verified")), 20)
        assert n is not None and n["emailed"] is True


# ---------- Renewal reminders cron ----------
class TestRenewalCron:
    def test_auth(self):
        assert requests.post(f"{API}/cron/renewal-reminders").status_code == 401
        assert requests.post(f"{API}/cron/renewal-reminders", headers={"Authorization": "Bearer wrong"}).status_code == 401

    def test_reminder_once(self, free_user, db):
        assert CRON_SECRET
        u, s = free_user
        sid = "TEST_sub_" + uuid.uuid4().hex[:8]
        exp = datetime.now(timezone.utc) + timedelta(days=2)
        db.subscriptions.insert_one({"id": sid, "user_id": u["id"], "plan_id": "premium", "plan_name": "Premium",
                                     "status": "active", "payment_id": "TEST", "starts_at": (exp - timedelta(days=30)).isoformat(),
                                     "expires_at": exp.isoformat(), "created_at": datetime.now(timezone.utc).isoformat()})
        h = {"Authorization": f"Bearer {CRON_SECRET}"}
        run1 = "TEST_run_" + uuid.uuid4().hex[:8]
        try:
            r = requests.post(f"{API}/cron/renewal-reminders", headers={**h, "X-Webhook-Id": run1}, json={})
            assert r.status_code == 200 and r.json() == {"accepted": True}
            title = f"Your Premium plan ends on {exp.strftime('%d %b %Y')}"
            n = wait_for(lambda: db.notifications.find_one({"user_id": u["id"], "title": title}), 15)
            assert n, "reminder notification not created"
            assert db.subscriptions.find_one({"id": sid})["reminder_sent"] is True
            assert any(x["title"] == title for x in s.get(f"{API}/notifications").json())
            em = wait_for(lambda: (db.notifications.find_one({"id": n["id"]}) or {}).get("emailed"), 20)
            assert em is True, "reminder email not sent"
            # new run id -> no duplicate
            r2 = requests.post(f"{API}/cron/renewal-reminders", headers={**h, "X-Webhook-Id": "TEST_run_" + uuid.uuid4().hex[:8]})
            assert r2.status_code == 200 and r2.json() == {"accepted": True}
            time.sleep(3)
            assert db.notifications.count_documents({"user_id": u["id"], "title": title}) == 1
            # same run id -> duplicate
            r3 = requests.post(f"{API}/cron/renewal-reminders", headers={**h, "X-Webhook-Id": run1})
            assert r3.json() == {"accepted": True, "duplicate": True}
        finally:
            db.subscriptions.delete_one({"id": sid})
            db.cron_runs.delete_many({"run_id": {"$regex": "^TEST_run_"}})


# ---------- Portfolio view counter ----------
class TestViews:
    def test_view_counter(self, free_user, member):
        _, s = free_user
        content = {"personal": {"full_name": "TEST Views", "title": "Dev"}, "about": "x", "skills": [], "projects": []}
        p = s.post(f"{API}/portfolios", json={"title": "TEST_views", "template_id": "student-minimal", "content": content}).json()
        assert "id" in p, p
        uname = "testviews" + uuid.uuid4().hex[:6]
        assert s.post(f"{API}/public/portfolios/{uname}/view").status_code == 404  # not published
        r = s.post(f"{API}/portfolios/{p['id']}/publish", json={"username": uname})
        assert r.status_code == 200, r.text
        c = requests.Session()
        c.headers["User-Agent"] = "TEST-agent-" + uname
        assert c.post(f"{API}/public/portfolios/{uname}/view").json() == {"ok": True}
        assert c.post(f"{API}/public/portfolios/{uname}/view").status_code == 200
        mine = next(x for x in s.get(f"{API}/portfolios").json() if x["id"] == p["id"])
        assert mine["views_7d"] == 1
        assert requests.post(f"{API}/public/portfolios/doesnotexist-xyz/view").status_code == 404
        s.post(f"{API}/portfolios/{p['id']}/unpublish")
        assert requests.post(f"{API}/public/portfolios/{uname}/view").status_code == 404
        # other user cannot read it (resume page data source)
        assert member.get(f"{API}/portfolios/{p['id']}").status_code == 404
