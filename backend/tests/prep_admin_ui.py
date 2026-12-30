# Prepares a second pending payment for the TEST free user and prints pending payment ids (UI admin test helper)
import sys, uuid, json
from datetime import date
sys.path.insert(0, "/app/backend/tests")
import requests
from conftest import API, clerk_user, clerk_token

u = clerk_user("testfree")
h = {"Authorization": "Bearer " + clerk_token(u)}
ref = "TESTREJ" + uuid.uuid4().hex[:8].upper()
r = requests.post(f"{API}/payments", headers=h, data={"plan_id": "pro", "transaction_reference": ref, "payment_date": date.today().isoformat()})
ui_utr = open("/tmp/ui_utr.txt").read().strip()
pays = requests.get(f"{API}/payments", headers=h).json()
out = {p["transaction_reference"]: p["id"] for p in pays if p["status"] == "pending"}
print(json.dumps({"ui": out.get(ui_utr), "rej": out.get(ref), "me_plan": requests.get(f"{API}/me", headers=h).json()["plan"]["id"]}))
