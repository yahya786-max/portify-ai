# Portify AI — PRD

## Original problem statement
Portify AI — AI-powered portfolio builder SaaS for India (students, freelancers, developers, designers, professionals). Public site, real auth, user dashboard, multi-step AI portfolio generator (truthful, structured JSON), 8 templates × 5 themes, editor with live preview/autosave, publishing on username subdomains (configurable domain), Free ₹0 / Pro ₹499 one-time / Premium ₹149/month centralized entitlements (admin-configurable), manual UPI QR checkout using the owner's uploaded QR, secure admin payment verification (approve/reject/refund, duplicate UTR protection, audit log, notifications), admin dashboard, support, SEO.

## Decisions
- Stack: React (CRA) + FastAPI + MongoDB (platform stack; requested Supabase not used). Auth: Emergent-managed Clerk (email+password with forgot/reset, Google). Files: Emergent Object Storage. AI: Emergent LLM key, claude-sonnet-5-5.
- Admin: ADMIN_EMAIL=patelyahyasadik786@gmail.com (granted on first sign-in with verified email).
- Roles stored in Mongo `users`; all permission checks server-side.

## Implemented (2026-12-30)
- Public: Home, How it works, Templates, Pricing, About, Contact, Privacy, Terms, Refund, Sign-in/up; sample testimonials labelled.
- Dashboard: overview stats, notifications, portfolios CRUD, 5-step wizard, AI generation (no invention; merges only into user's items; usage limits; lock), editor (tabs, autosave, live preview w/ device sizes, sections show/hide/reorder, template/theme switch, image uploads, SEO, publish/unpublish, username validation incl. reserved/blocked words).
- Public portfolio at /p/:username + subdomain detection (<user>.<domain>) when domain configured; sitemap at /api/sitemap.xml; robots.txt.
- Plans & entitlements centralized in backend (`entitlement()`), best active plan wins; Premium 30-day manual renewal extends from expiry.
- Checkout: private QR served only to signed-in users; UTR + date + optional private screenshot -> Pending.
- Admin: overview, users (suspend, role), portfolios, templates, payments review (confirm checkbox, approve/reject/refund, notes, dup-UTR warnings), subscriptions, AI usage, reports + audit log, support inbox, settings (QR upload, instructions, UPI ID, domain + live flag, plan editor).
- Tests: /app/backend/tests/test_portify_api.py (35 pass).

## Update (2026-12-30, iteration 2)
- Owner's real UPI QR ("scanner of fam.jpeg", 795x801 JPEG, sha256 a68557a5…) stored byte-identical in Emergent Object Storage at `portify-ai/payment_qr/owner/ed638365-….jpeg`; `files` record id 5cfafadc-0960-4bc6-8dc3-05c15efd7670; `payment_settings.upi_qr_file_id` set, `manual_payment_enabled: true`.
- Checkout: enlarge-QR dialog, 3-step indicator, loading/error/retry states, new success copy.
- Admin settings: QR file meta (name, size, upload date, checkout status).
- Payment emails (approve/reject/refund) via Emergent managed email (sender "Portify AI", reply-to owner); failed sends retried by daily cron.
- Renewal reminders: daily 09:00 IST cron `/.emergent/crons.yml` → POST /api/cron/renewal-reminders (Bearer WEBHOOK_CRON_SECRET), 3 days before expiry, once per subscription.
- Portfolio view counter (unique visitor/day, 7-day count on dashboard). Resume PDF via /resume/:id print page.

## Pending / needs owner
- Wildcard DNS (*.portifyai.in) + hosting for subdomains, then set domain + "live" in Admin → Settings.

## Backlog
- P1: Email notifications for payment status; custom domains; release username on unpublish
- P2: Portfolio analytics (views), PDF résumé export, more templates, split server.py into routers
