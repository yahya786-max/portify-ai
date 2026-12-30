# Cleans up data owned by the TEST free user (testfree+clerk_test) and support requests created by this suite
import sys
sys.path.insert(0, "/app/backend/tests")
import requests
from dotenv import dotenv_values
from pymongo import MongoClient
from conftest import API, clerk_user, clerk_token

u = clerk_user("testfree")
h = {"Authorization": "Bearer " + clerk_token(u)}
for p in requests.get(f"{API}/portfolios", headers=h).json():
    requests.delete(f"{API}/portfolios/{p['id']}", headers=h)
env = dotenv_values("/app/backend/.env")
db = MongoClient(env["MONGO_URL"])[env["DB_NAME"]]
uid = u["id"]
print("payments", db.payments.delete_many({"user_id": uid}).deleted_count)
print("subs", db.subscriptions.delete_many({"user_id": uid}).deleted_count)
print("notifs", db.notifications.delete_many({"user_id": uid}).deleted_count)
print("ai", db.ai_usage.delete_many({"user_id": uid}).deleted_count)
print("support", db.support_requests.delete_many({"$or": [{"name": "TEST_user", "email": "t@example.com"},
                                                            {"name": "TEST_UI", "email": "testui@example.com"}]}).deleted_count)
print("plan now", requests.get(f"{API}/me", headers=h).json()["plan"]["id"])
