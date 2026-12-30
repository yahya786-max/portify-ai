import os, json, urllib.parse, urllib.request, subprocess, io, sys
import requests
from pymongo import MongoClient

def secret(name):
    if os.environ.get(name): return os.environ[name]
    for pid in subprocess.run(["pgrep", "-f", "uvicorn"], capture_output=True, text=True).stdout.split():
        try:
            for kv in open(f"/proc/{pid}/environ", "rb").read().split(b"\0"):
                if kv.startswith(name.encode() + b"="): return kv.split(b"=", 1)[1].decode()
        except OSError: pass
    for line in open("/app/backend/.env"):
        if line.startswith(name + "="): return line.split("=", 1)[1].strip().strip('"')
SK = secret("CLERK_SECRET_KEY")
def bapi(path, body=None):
    req = urllib.request.Request("https://api.clerk.com/v1" + path, None if body is None else json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + SK, "Content-Type": "application/json", "User-Agent": "emergent-test"})
    return json.load(urllib.request.urlopen(req))
def test_user(name):
    email = f"{name}+clerk_test@example.com"
    found = bapi("/users?" + urllib.parse.urlencode({"email_address": email}))
    return found[0] if found else bapi("/users", {"email_address": [email], "password": "Test-pass-12345!", "skip_password_checks": True, "first_name": name.title()})
def token(u):
    s = bapi("/sessions", {"user_id": u["id"]})
    return bapi(f"/sessions/{s['id']}/tokens", {"expires_in_seconds": 3600})["jwt"]

A = "http://localhost:8001/api"
admin, member = test_user("admin"), test_user("member")
ta, tm = token(admin), token(member)
H = lambda t: {"Authorization": f"Bearer {t}"}
print("me member", requests.get(f"{A}/me", headers=H(tm)).json()["plan"]["id"])
requests.get(f"{A}/me", headers=H(ta))
env = dict(l.strip().split("=", 1) for l in open("/app/backend/.env") if l.startswith(("MONGO_URL", "DB_NAME")))
db = MongoClient(env["MONGO_URL"].strip('"'))[env["DB_NAME"].strip('"')]
db.users.update_one({"user_id": admin["id"]}, {"$set": {"role": "admin", "env": "preview"}})
db.users.update_one({"user_id": member["id"]}, {"$set": {"role": "member", "env": "preview"}})
print("member->admin", requests.get(f"{A}/admin/overview", headers=H(tm)).status_code)
print("admin overview", requests.get(f"{A}/admin/overview", headers=H(ta)).json())
if "--full" in sys.argv:
    from PIL import Image
    b = io.BytesIO(); Image.new("RGB", (300, 300), "white").save(b, "PNG")
    r = requests.post(f"{A}/admin/settings/qr", headers=H(ta), files={"file": ("qr.png", b.getvalue(), "image/png")}); print("qr", r.status_code, r.text[:100])
    for p in requests.get(f"{A}/portfolios", headers=H(tm)).json():
        requests.delete(f"{A}/portfolios/{p['id']}", headers=H(tm))
    content = {"personal": {"full_name": "Rahul Test", "title": "Web Developer", "location": "Pune", "email": "rahul@example.com", "intro": "I make websites"},
               "about": "i build react apps and like ui", "skills": [{"name": "React"}, {"name": "Python"}],
               "projects": [{"name": "Todo app", "description": "react todo with local storage", "tech": "React"}]}
    r = requests.post(f"{A}/portfolios", headers=H(tm), json={"title": "T", "template_id": "student-minimal", "theme": "light", "portfolio_type": "web_developer", "content": content}); print("create", r.status_code)
    pid = r.json()["id"]
    print("2nd create (limit)", requests.post(f"{A}/portfolios", headers=H(tm), json={"title": "T2"}).status_code)
    print("premium tpl", requests.put(f"{A}/portfolios/{pid}", headers=H(tm), json={"template_id": "dark-modern", "content": content}).status_code)
    r = requests.post(f"{A}/portfolios/{pid}/generate", headers=H(tm), timeout=120); print("generate", r.status_code, r.text[:600])
    print("check reserved", requests.get(f"{A}/usernames/check", params={"username": "admin"}, headers=H(tm)).json())
    r = requests.post(f"{A}/portfolios/{pid}/publish", headers=H(tm), json={"username": "rahultest"}); print("publish", r.status_code)
    print("public", requests.get(f"{A}/public/portfolios/rahultest").json().get("show_branding"))
    r = requests.post(f"{A}/payments", headers=H(tm), data={"plan_id": "pro", "transaction_reference": "123456789012", "payment_date": "2026-12-29"}); print("pay", r.status_code, r.text[:200])
    print("dup pay", requests.post(f"{A}/payments", headers=H(tm), data={"plan_id": "pro", "transaction_reference": "123456789012", "payment_date": "2026-12-29"}).status_code)
    pay_id = r.json().get("id")
    print("member approve", requests.post(f"{A}/admin/payments/{pay_id}/approve", headers=H(tm), json={}).status_code)
    r = requests.post(f"{A}/admin/payments/{pay_id}/approve", headers=H(ta), json={"note": "ok"}); print("approve", r.status_code)
    print("re-approve", requests.post(f"{A}/admin/payments/{pay_id}/approve", headers=H(ta), json={}).status_code)
    print("plan after", requests.get(f"{A}/me", headers=H(tm)).json()["plan"]["id"])
    print("public branding", requests.get(f"{A}/public/portfolios/rahultest").json().get("show_branding"))
