# Mosque & Madrasa Directory System

A directory of mosques (and their madrasas) across Pakistan, with a public
browsing experience and a single‑admin management panel. It is a three‑part
system: an Express + MongoDB API, a public user frontend, and a protected admin
frontend.

- **Public users** can browse the latest mosques, search by name, filter by city
  and area, view mosque details (address, contact, all six prayer timings,
  madrasa info, an image gallery, and a map), open a gallery lightbox, get
  directions, and find mosques **near their current location**.
- **The single administrator** can log in, see dashboard totals, and create,
  view, edit, and delete mosques, plus manage each mosque’s image gallery.

There is exactly **one** administrator. The system deliberately has **no**
sign‑up, multiple roles, tenancy, analytics, or payments.

---

## Architecture overview

```
                 ┌──────────────────────┐         ┌──────────────────────┐
   Public users  │  user-frontend :5173 │         │ admin-frontend :5174 │  Admin
   ───────────►  │  React + Vite (SPA)  │         │  React + Vite (SPA)  │  ◄───────
                 └──────────┬───────────┘         └──────────┬───────────┘
                            │  fetch (axios, withCredentials)│
                            │        JSON over HTTP          │
                            └───────────────┬────────────────┘
                                            ▼
                              ┌───────────────────────────┐
                              │      backend :5000/api     │
                              │  Express + TypeScript      │
                              │  Helmet · CORS · JWT cookie│
                              │  Zod validation · Multer   │
                              └───────┬───────────┬────────┘
                                      │           │
                             ┌────────▼───┐   ┌───▼─────────┐
                             │  MongoDB   │   │ Cloudinary  │
                             │  :27017    │   │ (images)    │
                             └────────────┘   └─────────────┘
```

- **Auth**: admin logs in → the backend sets an **HttpOnly** JWT cookie
  (`admin_token`). The browser never sees the token in JavaScript; both
  frontends send it automatically with `withCredentials: true`.
- **Images**: uploaded through the backend to **Cloudinary**; only the resulting
  `url`/`publicId` are stored in MongoDB. Cloudinary secrets live **only** in the
  backend.
- **Maps**: rendered client‑side with the Google Maps JavaScript API. The browser
  key is a `VITE_*` value (public by nature). When absent, the frontends show a
  clear “map unavailable” fallback and remain fully usable.

---

## Folder structure

```
Mosque and Madrasa Directory System/
├── backend/          Express + TypeScript API (MongoDB, JWT cookie auth, Cloudinary)
│   ├── src/          app.ts, server.ts, config/, routes/, controllers/, services/,
│   │                 models/, middleware/, schemas/, utils/
│   ├── tests/        Vitest + Supertest (uses mongodb-memory-server; no real DB needed)
│   ├── scripts/      seedAdmin.ts (single-admin seed)
│   └── .env.example
├── user-frontend/    Public React SPA (browse, search, details, gallery, nearby)
│   ├── src/          app/, features/{mosques,gallery,nearby}/, shared/, test/
│   └── .env.example
├── admin-frontend/   Admin React SPA (login, dashboard, mosque CRUD, gallery mgmt)
│   ├── src/          app/, features/{auth,dashboard,mosques,gallery}/, shared/, test/
│   └── .env.example
├── docs/             Supplementary design/reference docs
└── README.md         (this file)
```

Both frontends follow a **feature‑based** architecture: `app` composes the
application; `features/*` are self‑contained slices; `shared` holds cross‑cutting
UI/utilities. `shared` never imports feature code, and cross‑feature access goes
only through each feature’s public `index.ts` barrel.

---

## Technology stack

| Area          | Stack |
|---------------|-------|
| Backend       | Node.js, Express 4, TypeScript, Mongoose 8, Zod, jsonwebtoken (HS256), bcryptjs, Multer, Cloudinary SDK, Helmet, CORS, express-rate-limit, express-mongo-sanitize |
| Frontends     | React 19, Vite 8, TypeScript ~6, Tailwind CSS v4, TanStack Query v5, React Router v7, Axios, Zustand (auth/theme only), `@vis.gl/react-google-maps` |
| Admin forms   | React Hook Form + Zod |
| Testing       | Vitest 4; Supertest + mongodb-memory-server (backend); Testing Library + MSW (frontends) |
| Lint / types  | oxlint (frontends), `tsc` strict typecheck (all three) |

---

## Prerequisites

- **Node.js 20+** (Node 22 recommended) and npm.
- **MongoDB Community Server** running locally on `mongodb://localhost:27017`
  (this project uses a local server, **not** Atlas).
- Optional for full image/map features: a **Cloudinary** account and a **Google
  Maps** browser API key (see below). The system runs and is fully testable
  without them.

### Local MongoDB Community Server setup

1. Install **MongoDB Community Server** for your OS from the official MongoDB
   downloads page (or run it via Docker: `docker run -d -p 27017:27017 --name
   mongo mongo:7`).
2. Ensure the service is running and listening on `localhost:27017`.
3. No manual database creation is needed — the backend uses the
   `mosque_directory` database, created on first write.

Quick check: `mongosh mongodb://localhost:27017/mosque_directory` should connect.

---

## Environment setup

Each app reads its own `.env`. Copy the provided `.env.example` in each folder to
`.env` and fill in values. **Never commit real secrets**; `.env` is gitignored.

> **Note on `VITE_*` variables:** anything prefixed `VITE_` is embedded into the
> frontend’s **public** production bundle and is visible to anyone. Put only
> non‑secret, browser‑safe values there (the API URL and the public Google Maps
> browser key). All true secrets (JWT, Cloudinary API secret, admin password)
> live **only** in the backend `.env`.

### backend/.env

| Variable | Purpose | Local value |
|----------|---------|-------------|
| `NODE_ENV` | `development` / `production` / `test` | `development` |
| `PORT` | API port | `5000` |
| `MONGODB_URI` | Mongo connection string (required) | `mongodb://localhost:27017/mosque_directory` |
| `CORS_ORIGINS` | Comma‑separated allowed frontend origins | `http://localhost:5173,http://localhost:5174` |
| `JWT_SECRET` | Long random secret, ≥16 chars (**required, no default**) | *(generate one)* |
| `JWT_EXPIRES_IN` | Token lifetime | `1d` |
| `COOKIE_NAME` | Auth cookie name | `admin_token` |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed‑only admin credentials (used **only** by `npm run seed`) | *(choose your own)* |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary image storage (required) | *(from Cloudinary)* |

- `JWT_SECRET`, `MONGODB_URI`, and the three `CLOUDINARY_*` values are **required
  and have no default** — the backend refuses to start with a clear error if any
  is missing. Generate a secret with e.g. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- `CORS_ORIGINS` **defaults to the localhost frontends in development/test only**.
  In **production it is required** and the server fails clearly if it is unset —
  set it to your exact deployed user + admin origins.

### user-frontend/.env and admin-frontend/.env

| Variable | Purpose | Local value |
|----------|---------|-------------|
| `VITE_API_URL` | Base URL of the backend API | `http://localhost:5000/api` |
| `VITE_GOOGLE_MAPS_API_KEY` | Public Google Maps browser key (optional) | *(empty → map fallback)* |

Production `VITE_API_URL` should point at your deployed API, e.g.
`https://api.your-domain.com/api`.

---

## Installation

Install dependencies once per app:

```bash
cd backend        && npm install
cd ../user-frontend  && npm install
cd ../admin-frontend && npm install
```

---

## Startup order & ports

Start services in this order:

| # | Service | Command (from the app folder) | URL |
|---|---------|-------------------------------|-----|
| 1 | MongoDB | (system service / Docker) | `mongodb://localhost:27017` |
| 2 | Seed the admin (**first run only**) | `cd backend && npm run seed` | — |
| 3 | Backend API | `cd backend && npm run dev` | `http://localhost:5000` |
| 4 | User frontend | `cd user-frontend && npm run dev` | `http://localhost:5173` |
| 5 | Admin frontend | `cd admin-frontend && npm run dev` | `http://localhost:5174` |

The admin panel is at `http://localhost:5174` — log in with the seeded admin
email + password. The public site is at `http://localhost:5173`.

### Admin seed behavior

- `npm run seed` (in `backend/`) reads `ADMIN_NAME`, `ADMIN_EMAIL`,
  `ADMIN_PASSWORD` from the backend `.env`, hashes the password with bcrypt
  (cost 12), and creates **at most one** admin.
- Re‑running the seed does **not** create a second admin. To update the existing
  admin in place (e.g. change the password), run `npm run seed -- --force`.
- The running server never reads the admin credentials — they are seed‑only.

---

## Test / typecheck / build / lint

Run inside each app folder.

| Command | backend | user-frontend | admin-frontend |
|---------|:-------:|:-------------:|:--------------:|
| `npm test` (Vitest) | ✅ | ✅ | ✅ |
| `npm run typecheck` (`tsc`) | ✅ | ✅ | ✅ |
| `npm run build` | ✅ | ✅ | ✅ |
| `npm run lint` (oxlint) | — (not configured) | ✅ | ✅ |

Backend tests use `mongodb-memory-server` and mock Cloudinary, so **no live
MongoDB or Cloudinary is required** to run them. Frontend tests use MSW to mock
the API and never load real Maps/Cloudinary.

---

## Cloudinary setup

Images (mosque main image and gallery images) are stored in Cloudinary.

1. Create a free account at cloudinary.com.
2. From the dashboard, copy **Cloud name**, **API Key**, and **API Secret**.
3. Put them in `backend/.env` as `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
   `CLOUDINARY_API_SECRET`. These are **backend‑only secrets** — never exposed in
   API responses or shipped to a frontend.
4. Uploads accept **JPEG, PNG, or WebP** only, **≤ 5 MB** each; a mosque main
   image is a single optional file; a gallery upload accepts **1–10** files.

Without valid Cloudinary credentials you can still create/edit mosques **without
images** and manage gallery records that were inserted by other means; only real
image **uploads** require working credentials.

---

## Google Maps setup & referrer restrictions

1. In Google Cloud Console, enable the **Maps JavaScript API** and create an
   **API key**.
2. Restrict the key by **HTTP referrer** to your allowed origins (e.g.
   `http://localhost:5173/*`, `http://localhost:5174/*`, and your production
   domains). A browser key is public by design, so referrer restriction is how
   you prevent abuse.
3. Set `VITE_GOOGLE_MAPS_API_KEY` in the relevant frontend `.env`.

When the key is **empty/absent**, both frontends show a clear “map unavailable”
message; in the admin form you can still enter latitude/longitude manually, and
the public details page still shows a working **Get Directions** link.

---

## Geolocation & production HTTPS

The public **Nearby** feature uses the browser Geolocation API.

- The browser only grants geolocation on **secure contexts**: `https://` origins
  **or** `localhost`. On an insecure non‑localhost origin the app shows a
  “requires HTTPS” message.
- **Production requirement:** the public user frontend **must be served over
  HTTPS** for Nearby to work. Grant/denial and “position unavailable”/“timeout”
  are all handled with clear, recoverable messages.

---

## CORS & cookie deployment notes

- **CORS** is restricted to the exact origins in `CORS_ORIGINS` with
  `credentials: true`. Wildcard origins are never used with credentials, and
  unapproved origins receive no permissive CORS headers. Set `CORS_ORIGINS` to
  your real user + admin origins in production (required there).
- **Auth cookie** (`admin_token`): `HttpOnly`, `SameSite=Lax`, `Secure` is **on
  automatically in production** (`NODE_ENV=production`) and off on localhost. It
  has a finite expiry aligned to the JWT, and logout clears it with matching
  attributes.
  - If the admin frontend is served from a **different site** than the API in
    production (cross‑site), browsers require `SameSite=None; Secure` for the
    cookie to be sent; prefer a **same‑site** deployment (API and admin under the
    same registrable domain) so `SameSite=Lax` keeps working. Choose your cookie
    `SameSite` per your deployment topology.
- **Reverse proxy:** if you deploy the API behind a proxy/load balancer, set
  Express `trust proxy` appropriately (e.g. `app.set('trust proxy', 1)`) so
  client IPs and rate limiting behave correctly. It is intentionally not enabled
  by default (enabling it without a real proxy would let clients spoof IPs).
- **Rate limiting:** a general API limiter (300 requests/minute/IP by default)
  protects all endpoints; login has a stricter limiter (10 attempts / 15 min).
  Normal browsing (listing, search, nearby, details, gallery) is never throttled.

---

## API overview

Base URL: `http://localhost:5000/api`. Envelopes: success → `{ data, meta? }`,
error → `{ message, errors? }`.

| Method | Path | Auth | Purpose |
|--------|------|:----:|---------|
| GET | `/health` | public | Liveness check |
| POST | `/admin/login` | public | Log in; sets HttpOnly cookie |
| GET | `/admin/me` | cookie | Current admin (session probe) |
| POST | `/admin/logout` | cookie | Clears the cookie |
| GET | `/admin/stats` | cookie | Dashboard totals (mosques / cities / madaris) |
| GET | `/mosques` | public | Paginated list (`page`,`limit`,`q`,`city`,`area`,`sort=latest`) |
| GET | `/mosques/search` | public | Same query shape as list |
| GET | `/mosques/nearby` | public | `lng`,`lat`,`maxDistance`(m),`limit`; distance‑ordered |
| GET | `/mosques/:id` | public | One mosque (400 malformed id, 404 missing) |
| POST | `/mosques` | cookie | Create (multipart; optional image) |
| PUT | `/mosques/:id` | cookie | Update (multipart; image optional/retained) |
| DELETE | `/mosques/:id` | cookie | Delete (cascades its gallery records) |
| GET | `/mosques/:id/gallery` | public | Gallery images (createdAt asc) |
| POST | `/gallery` | cookie | Upload 1–10 gallery images (multipart, `images`) |
| DELETE | `/gallery/:id` | cookie | Delete one gallery image |

Coordinates are GeoJSON `[longitude, latitude]`. Prayer timings are free text
(all six required). Unauthenticated writes return `401`.

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---------|--------------------|
| Backend exits on start with “Invalid environment configuration” | A required var is missing/invalid (`JWT_SECRET` ≥16 chars, `MONGODB_URI`, all `CLOUDINARY_*`; `CORS_ORIGINS` in production). Fix `backend/.env`. |
| `ECONNREFUSED 127.0.0.1:27017` | MongoDB isn’t running. Start the MongoDB service / Docker container. |
| Admin login fails with valid credentials | Run `npm run seed` in `backend/` first; ensure `ADMIN_EMAIL`/`ADMIN_PASSWORD` match what you type. |
| Frontend requests blocked by CORS | The frontend origin isn’t in `CORS_ORIGINS`, or the frontend is on an unexpected port. Add the origin and restart the backend. |
| Admin stays logged out after login | Cookies require `withCredentials`; in production ensure HTTPS + a `SameSite` setting compatible with your topology. |
| Vite dev server starts on 5175/5176/… | The intended port is already in use by a leftover dev server. Stop the old process (or free 5173/5174) and restart. |
| “Map unavailable” everywhere | `VITE_GOOGLE_MAPS_API_KEY` is empty. Add a referrer‑restricted key, or continue with manual coordinates. |
| Nearby says “requires HTTPS” | You’re on a non‑localhost, non‑HTTPS origin. Use `localhost` in dev or HTTPS in production. |

---

## Known credential‑dependent limitations

- **Cloudinary uploads** require valid `CLOUDINARY_*` credentials. With
  placeholder credentials, image **upload** flows will fail at the Cloudinary
  step (surfaced as a normal error message); all **no‑image** create/edit flows
  work, and the automated tests cover the multipart/upload contract with mocked
  Cloudinary.
- **Google Maps interaction** (map rendering, click‑to‑set, marker drag) requires
  a valid `VITE_GOOGLE_MAPS_API_KEY`. Without it, the map‑unavailable fallback is
  shown and coordinates are entered/edited manually.
- **Nearby geolocation** requires a secure context (HTTPS in production;
  `localhost` in development) and the user granting location permission.

None of these missing external credentials prevent the applications from starting
or from running their non‑image, non‑map flows.
