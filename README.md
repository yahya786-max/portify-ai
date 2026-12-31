# Portify AI

Portify AI is a React portfolio builder with a FastAPI backend and MongoDB data store. Authentication is handled by Supabase Auth.

## Project layout

- `frontend/` — React 19 + CRACO application
- `backend/` — FastAPI API and MongoDB integration
- `.github/workflows/deploy.yml` — GitHub Pages frontend deployment

## Backend environment

Set these variables in the backend hosting dashboard:

- `MONGO_URL` — MongoDB Atlas connection string
- `DB_NAME` — MongoDB database name (for example, `portify_ai`)
- `SUPABASE_URL` — Supabase project URL
- `SUPABASE_PUBLISHABLE_KEY` — public Supabase publishable/anon key (used only for compatibility with older JWT signing configurations)
- `APP_ENV` — `live`
- `ADMIN_EMAIL` — comma-separated allowlist of verified admin email addresses
- `CORS_ORIGINS` — exact frontend origin, without a path (for GitHub Pages: `https://yahya786-max.github.io`)
- `EMERGENT_LLM_KEY` — required for AI generation
- `EMERGENT_STORAGE_KEY` — required for image and payment-proof uploads
- `EMERGENT_EMAIL_KEY` — required for outbound email notifications
- `WEBHOOK_CRON_SECRET` — shared secret for the renewal reminder workflow

## Frontend environment

Set these GitHub repository values for the Pages workflow:

- Repository variable `REACT_APP_BACKEND_URL` — deployed backend base URL, without a trailing slash
- Repository secret `REACT_APP_SUPABASE_URL` — Supabase project URL
- Repository secret `REACT_APP_SUPABASE_ANON_KEY` — Supabase publishable/anon key

The frontend is built with `PUBLIC_URL=/portify-ai` for this repository's GitHub Pages project site.

## Supabase Auth configuration

In Supabase Authentication URL Configuration, set the Site URL to `https://yahya786-max.github.io/portify-ai/` and allow the following redirect URLs:

- `https://yahya786-max.github.io/portify-ai/dashboard`
- `https://yahya786-max.github.io/portify-ai/update-password`

Enable email confirmation before allowing users to access protected API routes.

## Run locally

Backend (from `backend/`):

```bash
python -m venv .venv
# activate the virtual environment
pip install -r requirements.txt
uvicorn server:app --reload --host 127.0.0.1 --port 8000
```

Frontend (from `frontend/`):

```bash
npm install --legacy-peer-deps
npm start
```

Set the frontend `.env` values to point to the local API and Supabase project before testing authentication.
