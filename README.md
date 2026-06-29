# Trackable QR Code — MVP

A standalone proof-of-concept for creating, managing and tracking **branded dynamic
QR codes** via the [Short.io](https://short.io) API. Built to be verified on its own
before integrating into the main Hypergro services.

```
frontend (Next.js 16)  ──HTTP──►  microservice (Express + MongoDB)  ──HTTP──►  Short.io
   dashboard / CRUD / analytics        thin local mapping + gateway        links · QR · analytics
```

- **`microservice/`** — Express + MongoDB API. Owns the Short.io secret key (never sent
  to the browser). A small `qr_codes` collection maps our ids ↔ Short.io links and stores
  searchable metadata; the link, QR image and click analytics always come live from Short.io.
- **`frontend/`** — Next.js admin UI: dashboard (list + search + pagination), create, detail
  with analytics, edit, delete, copy and download.

## What works (MVP scope)

- Create a dynamic QR (optional title + custom slug) → branded short URL + downloadable QR
- Edit the **destination URL** without changing the QR image (the short link is dynamic)
- List / search (title, destination, short URL, slug) / paginate
- Detail page with click analytics (totals, last scan, breakdowns by country/browser/device/referrer)
- Delete (with confirmation), copy short/destination URL, download QR as PNG or SVG

Auth / "who can manage which QRs" is intentionally **out of scope** for this MVP.

## Prerequisites

- Node.js 20+
- A running MongoDB (local `mongodb://127.0.0.1:27017/qr-mvp` is fine)
- A Short.io account with:
  - a **secret** API key — https://app.short.io/settings/integrations/api-key
    (use the *secret* key, not the public one; the public key is only for client-side use and isn't needed here)
  - a connected domain. Every account gets a free one (e.g. `yourname.s.gy` / `*.short.gy`),
    which works fine for the MVP — you don't need to buy/configure a custom domain.

### Finding `SHORTIO_DOMAIN_ID`

Short.io doesn't show the numeric domain id in its dashboard UI — you fetch it from the API
with your secret key. List your domains:

```bash
curl -s -H "Authorization: sk_your_secret_key" https://api.short.io/api/domains
```

The response is a JSON array of your domains, each with an `id` and `hostname`:

```json
[
  { "id": 1234567, "hostname": "yourname.s.gy", "state": "configured", ... }
]
```

Take the `id` of the entry whose `hostname` matches the domain you want to use, and put it in
`SHORTIO_DOMAIN_ID` (and that hostname in `SHORTIO_DOMAIN`).

If you have `jq` installed, this prints just what you need:

```bash
curl -s -H "Authorization: sk_your_secret_key" https://api.short.io/api/domains \
  | jq '.[] | {id, hostname}'
```

So your `microservice/.env` ends up like:

```env
SHORTIO_API_KEY=sk_your_secret_key
SHORTIO_DOMAIN=yourname.s.gy        # the hostname from above
SHORTIO_DOMAIN_ID=1234567           # the matching numeric id
```

> Note: `SHORTIO_DOMAIN_ID` must be a positive number. The placeholder `000000` from
> `.sample.env` will fail env validation at startup with `expected number to be >0`.

## Run the backend

```bash
cd microservice
npm install
cp .sample.env .env      # then fill in MONGO_URI + SHORTIO_* values
npm run dev              # http://localhost:3001
```

### API (`/api/v1`)

| Method | Path | Description |
| --- | --- | --- |
| GET | `/qr-codes` | list — `?page&limit&search&status` |
| POST | `/qr-codes` | create — `{ destinationUrl, title?, slug? }` |
| GET | `/qr-codes/:id` | detail (with live click count) |
| PATCH | `/qr-codes/:id` | update `{ destinationUrl?, title? }` |
| DELETE | `/qr-codes/:id` | delete |
| GET | `/qr-codes/:id/analytics` | analytics — `?period` |
| GET | `/qr-codes/:id/image` | QR image proxy — `?format=png\|svg&download=true` |

All responses use the boilerplate envelope: `{ success, message, data, meta? }`.

## Run the frontend

```bash
cd frontend
npm install
cp .env.local.example .env.local      # NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
npm run dev                            # http://localhost:3000  → redirects to /qr-codes
```

## Manual end-to-end test

1. Open http://localhost:3000 → **Create QR**, enter a destination URL (+ optional slug).
2. You land on the detail page with the branded short URL and a scannable QR — **download** it.
3. **Scan** the QR (or open the short URL); refresh the detail page → the click appears in analytics.
4. **Edit** the destination URL → re-scan the *same* QR → it now redirects to the new URL.
5. Back on the dashboard: **search**, **copy** the short URL, and **delete** (with confirmation).

## Notes on design choices

- **Why a local `qr_codes` collection?** Short.io's list API can't search by title/URL/slug and
  only does cursor pagination. A thin local mapping gives fast search/filter/pagination and a
  stable internal id, while Short.io stays the source of truth for the link, QR and analytics.
  It is not an analytics database — click data is read live.
- **QR image is proxied** through the backend so the Short.io key stays server-side; the browser
  just hits `/qr-codes/:id/image`.
- **Slug is create-only.** Editing only changes the destination/title, so distributed QR codes
  keep working.
- **Analytics are Short.io's aggregates** (no per-scan event log in the standard stats API).
