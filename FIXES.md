# Fixes

## Backend
- Payments dated "today" in India were rejected between midnight and 5:30 AM.
- Any website could make cookie-authenticated requests to the API (open CORS with credentials).
- Two parallel visits from one visitor, or a Clerk outage, caused a 500 error.
- Parallel requests could exceed the monthly AI limit.
- requirements.txt: added httpx and the package index for emergentintegrations.

## Frontend
- React 19.0.0 did not satisfy Clerk's peer requirement (now 19.0.3).
- A missing REACT_APP_BACKEND_URL produced "undefined/api" addresses.
- The create wizard stayed broken after its draft portfolio was deleted, and drafts were shared between accounts on one browser.
- The editor lost the last edit if you left before autosave ran.
- Failed requests on several pages are now handled.

## Deployment
- Replaced the GitHub Pages workflow (it could not build this project) with render.yaml.
- .env files were not listed in .gitignore.

## Tests
Start MongoDB, then in backend/: pytest offline_tests -n 0
