# Portify AI

React frontend (`frontend/`), FastAPI backend (`backend/`), MongoDB and Clerk login.

## Deploy on Render

1. Create a MongoDB Atlas cluster and a Clerk app.
2. In Render choose New > Blueprint and pick this repository. It reads `render.yaml`.
3. Enter the values it asks for (names are listed in `backend/.env.example`).
4. After the first deploy, set `REACT_APP_BACKEND_URL` to the backend address and `CORS_ORIGINS` to the frontend address, then redeploy both.
5. For daily renewal reminders, in GitHub go to Settings > Secrets and variables > Actions:
   add the variable `BACKEND_URL` and the secret `WEBHOOK_CRON_SECRET` (copy it from Render).

## Run locally

    cd backend && pip install -r requirements.txt && cp .env.example .env && uvicorn server:app --port 8000
    cd frontend && cp .env.example .env && yarn install && yarn start

## Tests

With MongoDB running: `cd backend && pytest offline_tests -n 0`
