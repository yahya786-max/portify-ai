# Writes a fresh Clerk sign-in ticket for a test user to /tmp/clerk_ticket_<name> (never printed)
import sys
sys.path.insert(0, "/app/backend/tests")
from conftest import bapi, clerk_user

for name in sys.argv[1:]:
    u = clerk_user(name)
    t = bapi("/sign_in_tokens", {"user_id": u["id"], "expires_in_seconds": 900})["token"]
    open(f"/tmp/clerk_ticket_{name}", "w").write(t)
    print("ticket written for", name)
