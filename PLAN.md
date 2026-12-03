# Mosque & Madrasa Directory System — Implementation Plan

> **Status:** PLANNING ONLY. No application code has been written, no packages installed, no database created. See the **Approval Gate** at the end — implementation must not begin until this plan is explicitly approved.
>
> **Revision note (v2):** Applied mandatory corrections — Google Maps (not Leaflet) for map display/location-selection/directions; gallery cascade moved to Phase 6; explicit multipart FormData contract (§8.4); auth initialization state + loop-safe guarding (§7, Phase 11); consistent city/area normalization (§5.6); `madrasaName` cleared when `hasMadrasa=false`; failure-safe Cloudinary lifecycle (§8.1/§8.2); Decisions D13 (main image mandatory?) and D14 (gallery caption model); explicit Home & All-Mosques acceptance; single-admin seed invariant; geolocation HTTPS/secure-context note.
>
> **Revision note (v3):** Reorganized both frontends into **feature-based** architecture (§3.2/§3.3) with explicit feature-dependency rules (§3.4); frontend phase paths updated to feature slices (Phases 8–14). Added **Parallel Development Strategy** (§17, Tracks A/B/C/D + writable scopes + parallel-start + dependency gates), **API Contract Freeze Checkpoints** (§18), **Conflict-Prevention Rules** (§19), **Recommended Git Worktree Setup** (§20, documentation only), and the **Recommended Approval Bundle D1–D14** (§16.5). Backend stays layer-based (§3.1). Approval Gate now lists the five start conditions. No existing functional requirement was removed.

**Goal:** A web application where the public can search mosques across Pakistan, view mosque/madrasa details, prayer timings, galleries, and find nearby mosques by geolocation; managed by a single administrator through a protected panel.

**Approach:** Two independent React + TypeScript frontends (`user-frontend`, `admin-frontend`) talking to **one** Express + TypeScript backend backed by **one** MongoDB database. All business logic, validation, and persistence live in the backend only. Server/API state is owned by TanStack Query in both frontends; global client state (theme, admin auth flag) uses small Zustand stores only where genuinely global.

---

## 0. Document Conventions

- **`Decision Required`** — an open question that needs a human answer before or during the relevant phase. All are collected in §16.
- **`[REQ]`** — comes directly from the requirements document.
- **`[CONSTRAINT]`** — comes from the task's explicit planning rules and overrides the requirements doc where they conflict.
- File paths are relative to the project root: `c:\Users\hp\Downloads\Mosque and Madrasa Directory System`.
- GeoJSON coordinates are always `[longitude, latitude]`. **This ordering is the single most common source of geo bugs — it is repeated deliberately throughout.**

---

## 1. Final System Architecture

### 1.1 Topology

```
┌────────────────────┐        ┌────────────────────┐
│   user-frontend    │        │   admin-frontend   │
│  React + TS (Vite) │        │  React + TS (Vite) │
│  Public, read-only │        │  Single admin, CRUD│
│  TanStack Query    │        │  TanStack Query     │
│  Zustand: theme    │        │  Zustand: auth      │
│  Google Maps (JS)  │        │  Google Maps (JS)   │
└─────────┬──────────┘        └─────────┬──────────┘
          │ HTTP (Axios)                │ HTTP (Axios, withCredentials)
          │ public JSON APIs            │ cookie-based auth APIs
          └──────────────┬──────────────┘
                         ▼
             ┌───────────────────────────┐
             │        backend            │
             │ Node + Express + TS       │
             │ Zod validation @ edges    │
             │ JWT in HTTP-only cookie   │
             │ Multer → Cloudinary       │
             │ Layers: routes → controllers → services → Mongoose models │
             └─────────────┬─────────────┘
                           ▼
             ┌───────────────────────────┐
             │  MongoDB (local Docker)   │
             │ mongodb://localhost:27017 │
             │      /mosque_directory    │
             │ collections: admins,      │
             │ mosques (2dsphere),       │
             │ galleries                 │
             └───────────────────────────┘
                           │
                           ▼
             ┌───────────────────────────┐
             │ Cloudinary (image CDN)    │
             │ mosque images + galleries │
             └───────────────────────────┘
```

External service: **Google Maps JavaScript API** (map display, admin location picker, directions) — consumed directly by both frontends with a browser API key. Not proxied through the backend.

### 1.2 Architectural decisions (locked)

- **One backend, one database.** [CONSTRAINT] Both frontends consume the same API. No backend logic is duplicated in either frontend.
- **Simple layered backend**, not enterprise architecture. [CONSTRAINT] Layers are: `routes` (wire HTTP) → `controllers` (request/response glue) → `services` (business logic + Mongoose calls) → `models` (Mongoose schemas). **No repository layer, no microservices, no event bus, no CQRS.**
- **Mongoose is the data-access layer.** Services call Mongoose models directly. This is deliberate and correct for a single-admin directory.
- **Validation at the edge with Zod.** Every controller validates `params`/`query`/`body` with a Zod schema before touching a service. Mongoose schema validation is the second line of defense, not the primary one.
- **Auth = JWT stored in an HTTP-only cookie.** [REQ][CONSTRAINT] No token in `localStorage`. Only `admin-frontend` sends credentials.
- **Server state via TanStack Query in both frontends.** [CONSTRAINT] Fetched mosque data is never stored in Zustand.
- **Maps = Google Maps JavaScript API.** [REQ] Map display, admin location selection, and directions all use Google Maps. Leaflet/OpenStreetMap is **not** used unless explicitly approved later (see D4).
- **The three folders stay independent** (not a formal npm workspaces monorepo) to keep tooling simple. Shared TypeScript types are handled per §16 Decision D1.

### 1.3 Runtime environments

| App | Dev command | Dev port (proposed) | Build output |
|---|---|---|---|
| backend | `npm run dev` (tsx watch) | `http://localhost:5000` | `dist/` (tsc) |
| user-frontend | `npm run dev` (vite) | `http://localhost:5173` | `dist/` (vite) |
| admin-frontend | `npm run dev` (vite) | `http://localhost:5174` | `dist/` (vite) |
| MongoDB | Docker container (already running) | `27017` | — |

> Ports are proposals; `Decision Required` D2 confirms them so CORS whitelist and cookie config are correct.

---

## 2. Responsibilities of Each Application

### 2.1 user-frontend (public, read-only)
- Render public pages: Home, All Mosques, Mosque Details, Nearby Mosques, 404.
- Search by mosque name, city, or area; filter lists; paginate; show "latest added" mosques.
- Request browser geolocation and call the nearby API; display distance to each mosque.
- Display mosque details: image, imam, address, city/area, contact number, description, madrasa info, prayer timings, **Google Maps** location, and gallery.
- Provide "Get Directions" (external Google Maps link) and an in-app Google Maps view.
- Dark mode toggle. Responsive design.
- **Never** authenticates, mutates data, or holds admin logic. Consumes only public GET endpoints.

### 2.2 admin-frontend (single administrator, protected)
- Admin login/logout against the backend (cookie-based session).
- Dashboard: total mosques, total distinct cities, total madaris.
- Mosque CRUD: create, read, update, delete (with confirmation).
- Upload/replace the mosque's main image; manage gallery images (upload multiple, delete individual).
- Select mosque location on a **Google Map** (click-to-set latitude/longitude).
- Client-side form validation (RHF + Zod) for UX; the backend is still the authority.
- Route guarding: unauthenticated users are redirected to login (only after the session check resolves).
- **Never** implements business rules that belong in the backend (e.g. geospatial queries, cascade deletes, image lifecycle). It calls admin endpoints only.

### 2.3 backend (single source of truth)
- Expose public read APIs and protected admin APIs.
- Own all validation, authentication/authorization, business logic, geospatial queries, pagination, search/filter.
- Own the entire image lifecycle: receive uploads (Multer), store on Cloudinary, persist URLs + `publicId`, and delete from Cloudinary on entity delete/replace — with failure-safe ordering (§8.1/§8.2).
- Own the database: schemas, indexes (including `2dsphere`), relationships, cascade behavior, and city/area normalization.
- Provide the seed script that creates the initial admin. [CONSTRAINT] No public admin registration endpoint exists; the single-admin invariant is enforced in the seed.

---

## 3. Recommended Folder Structure

### 3.1 backend/ (to be created in Phase 1 — currently empty)

> **The backend stays layer-based, NOT feature-based.** The feature-based reorganization applies to the two frontends only. The backend keeps its simple `routes → controllers → services → models` layering plus `schemas`, `middleware`, `config`, `utils`. Deliberately **not** added: repository layer, microservices, CQRS, event bus, dependency-injection framework, or per-service interfaces (§9, §16 R5).

```
backend/
├── src/
│   ├── config/
│   │   ├── env.ts                 # load + Zod-validate process.env
│   │   ├── db.ts                  # mongoose.connect(mongodb://localhost:27017/mosque_directory)
│   │   └── cloudinary.ts          # cloudinary v2 config from env
│   ├── models/
│   │   ├── admin.model.ts
│   │   ├── mosque.model.ts        # GeoJSON Point + 2dsphere index + pre-validate hook (normalize city/area, clear madrasaName)
│   │   └── gallery.model.ts
│   ├── schemas/                   # Zod request schemas (edge validation)
│   │   ├── auth.schema.ts
│   │   ├── mosque.schema.ts
│   │   └── gallery.schema.ts
│   ├── services/                  # business logic; call Mongoose directly (NO repository layer)
│   │   ├── auth.service.ts
│   │   ├── mosque.service.ts      # assembles [lng,lat]; failure-safe image lifecycle; gallery cascade (added Phase 6)
│   │   ├── gallery.service.ts
│   │   ├── stats.service.ts
│   │   └── cloudinary.service.ts  # upload_stream / destroy helpers
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   ├── mosque.controller.ts
│   │   ├── gallery.controller.ts
│   │   └── stats.controller.ts
│   ├── routes/
│   │   ├── index.ts               # mounts all routers under /api
│   │   ├── auth.routes.ts         # /api/admin/*
│   │   ├── mosque.routes.ts       # /api/mosques/*  (order: /search, /nearby BEFORE /:id)
│   │   ├── gallery.routes.ts      # /api/gallery/*
│   │   └── stats.routes.ts        # /api/admin/stats
│   ├── middleware/
│   │   ├── requireAuth.ts         # verify JWT cookie, attach req.admin
│   │   ├── validate.ts            # (schema) => validates req against Zod
│   │   ├── upload.ts              # multer memoryStorage + fileFilter + limits
│   │   ├── errorHandler.ts        # central error → JSON
│   │   └── notFound.ts            # 404 handler
│   ├── utils/
│   │   ├── AppError.ts            # typed operational error
│   │   ├── asyncHandler.ts        # wrap async controllers
│   │   ├── pagination.ts          # parse page/limit, build meta
│   │   └── normalizeText.ts       # trim + collapse whitespace + lowercase (city/area keys)
│   ├── types/
│   │   └── express.d.ts           # augment Express.Request with `admin`
│   ├── app.ts                     # express app: helmet, cors, cookieParser, json, routes, errors
│   └── server.ts                  # connect DB then app.listen
├── scripts/
│   └── seedAdmin.ts               # create initial admin from env; enforces single-admin invariant
├── tests/                         # Vitest + Supertest + mongodb-memory-server
│   ├── setup.ts
│   ├── auth.test.ts
│   ├── mosques.public.test.ts
│   ├── mosques.nearby.test.ts
│   ├── mosques.admin.test.ts
│   ├── gallery.test.ts
│   └── stats.test.ts
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

> **Frontend architecture = feature-based (both frontends).** Instead of splitting by technical layer at the app root (`api/`, `hooks/`, `components/`, `pages/`…), each frontend is organized by **feature slice**. Every feature owns its own `api/`, `hooks/`, `components/`, `pages/`, `schemas/`, `types/`, `store/` (only where it needs one) and exposes a single public `index.ts`. This keeps files that change together in one folder, and — critically for parallel work — makes it obvious which feature (and therefore which chat/track) owns a given file. State rules are unchanged: **TanStack Query owns all server/API state; Zustand only for theme (user) / auth (admin); no mosque/gallery/stats server data in Zustand.**

### 3.2 user-frontend/src/ (feature-based — extends existing Vite scaffold)

```
user-frontend/src/
├── app/                              # application-level composition (routing/providers only)
│   ├── App.tsx                       # <Routes> assembled from feature page exports
│   ├── router.tsx                    # route table importing feature pages via their index.ts
│   ├── providers.tsx                 # QueryClientProvider + BrowserRouter + Google Maps APIProvider + Theme
│   └── queryClient.ts                # QueryClient config
├── features/
│   ├── mosques/                      # home, all mosques, details, search, filtering, pagination
│   │   ├── api/                      # mosques.api.ts (getMosques, getMosque, searchMosques)
│   │   ├── hooks/                    # useMosques.ts, useMosque.ts (TanStack Query)
│   │   ├── components/               # MosqueCard, MosqueList, SearchBar, FilterBar, Pagination, PrayerTimingsTable, GoogleMap, DirectionsLink
│   │   ├── pages/                    # HomePage, AllMosquesPage, MosqueDetailsPage
│   │   ├── schemas/                  # (optional) query/param zod schemas
│   │   ├── types/                    # Mosque, MosqueListMeta (mirror API contract, see D1)
│   │   └── index.ts                  # public API of the feature (pages + anything other features may use)
│   ├── nearby/                       # geolocation, nearby API, distance display
│   │   ├── api/                      # nearby.api.ts (getNearby)
│   │   ├── hooks/                    # useNearbyMosques.ts, useGeolocation.ts (secure-context handling)
│   │   ├── components/               # NearbyButton, NearbyDistanceBadge
│   │   ├── pages/                    # NearbyMosquesPage
│   │   └── index.ts
│   ├── gallery/                      # public gallery grid + lightbox
│   │   ├── api/                      # gallery.api.ts (getGalleryByMosque)
│   │   ├── hooks/                    # useGallery.ts
│   │   ├── components/               # GalleryGrid, Lightbox
│   │   └── index.ts
│   └── theme/                        # dark-mode
│       ├── store/                    # theme.store.ts (Zustand: dark mode ONLY)
│       ├── components/               # DarkModeToggle
│       └── index.ts
├── shared/                           # ONLY genuinely reusable code used by 2+ features
│   ├── components/                   # Navbar, Footer, Layout, LoadingSpinner, ErrorState, EmptyState
│   ├── hooks/                        # cross-feature hooks (if any)
│   ├── lib/                          # axios.ts (baseURL = VITE_API_URL), api helpers
│   ├── types/                        # shared primitives (ApiError, Paginated<T>)
│   └── constants/                    # routes, query-key roots
├── main.tsx                          # existing — mounts <App/> from app/
└── index.css                         # existing — Tailwind entry
```

Feature responsibilities: **mosques** (home, all mosques, details, search, filtering, pagination); **nearby** (browser geolocation, nearby API, distance display); **gallery** (public gallery grid + lightbox); **theme** (dark-mode store + toggle); **shared** (only reusable code used by multiple features); **app** (routing, providers, app-level composition). NearbyButton lives in `nearby` and is imported by the `mosques` HomePage through `features/nearby/index.ts`.

### 3.3 admin-frontend/src/ (feature-based — extends existing Vite scaffold)

```
admin-frontend/src/
├── app/
│   ├── App.tsx                       # <Routes> + AuthInitGate wrapper
│   ├── router.tsx                    # route table importing feature pages via index.ts; ProtectedRoute from auth
│   ├── providers.tsx                 # QueryClientProvider + BrowserRouter + Google Maps APIProvider
│   └── queryClient.ts
├── features/
│   ├── auth/                         # login, logout, /me, auth init, auth store, protected routing
│   │   ├── api/                      # auth.api.ts (login, logout, me)
│   │   ├── hooks/                    # useAuth.ts
│   │   ├── store/                    # auth.store.ts (Zustand: { admin, isAuthenticated, authChecked })
│   │   ├── schemas/                  # loginSchema (RHF + Zod)
│   │   ├── components/               # ProtectedRoute [waits for authChecked], AuthInitGate, LoginForm
│   │   ├── pages/                    # LoginPage
│   │   └── index.ts                  # exports ProtectedRoute, AuthInitGate, useAuth, auth store selectors
│   ├── dashboard/                    # stats API + dashboard cards
│   │   ├── api/                      # stats.api.ts (getStats)
│   │   ├── hooks/                    # useStats.ts
│   │   ├── components/               # StatsCard
│   │   ├── pages/                    # DashboardPage
│   │   └── index.ts
│   ├── mosques/                      # admin list, details, create, edit, delete, image upload, map picker
│   │   ├── api/                      # mosques.api.ts (list, get, create, update, remove)
│   │   ├── hooks/                    # useMosquesAdmin.ts, useMosqueMutations.ts
│   │   ├── schemas/                  # mosqueFormSchema (RHF + Zod; multipart §8.4)
│   │   ├── components/               # MosqueForm, MosqueTable, ImageUpload, MapPicker [Google Maps click-to-set lat/lng], ConfirmDialog usage
│   │   ├── pages/                    # MosqueListPage, MosqueCreatePage, MosqueEditPage, MosqueViewPage
│   │   ├── types/                    # AdminMosque, MosqueFormValues
│   │   └── index.ts
│   └── gallery/                      # gallery upload, captions, list, delete
│       ├── api/                      # gallery.api.ts (upload, remove, listByMosque)
│       ├── hooks/                    # useGalleryMutations.ts, useGallery.ts
│       ├── schemas/                  # galleryUploadSchema (files + aligned captions §8.4)
│       ├── components/               # GalleryUploader, GalleryManager
│       ├── pages/                    # GalleryManagePage
│       └── index.ts
├── shared/                           # ONLY components/utilities used by 2+ features
│   ├── components/                   # AdminLayout, Sidebar, Topbar, ConfirmDialog, Toast, FormField, LoadingSpinner, ErrorState
│   ├── hooks/
│   ├── lib/                          # axios.ts [withCredentials:true, loop-safe 401 interceptor]
│   ├── types/                        # ApiError, Paginated<T>
│   └── constants/                    # routes, query-key roots
├── main.tsx                          # existing — mounts <App/> from app/
└── index.css                         # existing — Tailwind entry
```

Feature responsibilities: **auth** (login, logout, `/me`, auth initialization, auth store, protected routing); **dashboard** (stats API + cards); **mosques** (admin list, details, create, edit, delete, image upload, map picker); **gallery** (upload, captions, list, delete); **shared** (only components/utilities used by multiple features); **app** (routing, providers, composition). Zustand remains limited to global admin-auth state `{ admin, isAuthenticated, authChecked }`; mosque, gallery, and stats server data stay in **TanStack Query**. `ProtectedRoute`/`AuthInitGate`/`useAuth` are consumed by `app/` and other features **only through `features/auth/index.ts`**.

### 3.4 Feature dependency rules (both frontends)

```
app       may import   features  and  shared
features  may import   shared
features  MUST NOT     directly import internal files from another feature
shared    MUST NOT     import from features
```

- When one feature needs another feature's functionality, it imports through that feature's **public `index.ts`** (e.g. `mosques` HomePage imports `NearbyButton` from `features/nearby`). Deep imports into another feature's internal files are forbidden.
- **Avoid unnecessary barrel exports.** Each `index.ts` exports only the intended public surface (pages used by the router, plus the few symbols other features legitimately need) — not every internal file.
- Do not create deeply nested abstractions without a real need. A feature that has no store/schemas simply omits those folders.

---

## 4. Required Packages

> Existing scaffold (both frontends), do not remove: `react@19`, `react-dom@19`, `vite@8`, `typescript@~6`, `@vitejs/plugin-react`, `oxlint`, `@types/*`. Tailwind v4 integrates via its Vite plugin (`@tailwindcss/vite`) rather than PostCSS.

### 4.1 backend
| Purpose | Package(s) |
|---|---|
| Server | `express` |
| DB | `mongoose` |
| Validation | `zod` |
| Auth | `jsonwebtoken`, `bcryptjs` (pure-JS; avoids native build pain on Windows — see D3) |
| Cookies | `cookie-parser` |
| CORS | `cors` |
| Security | `helmet`, `express-rate-limit`, `express-mongo-sanitize` |
| Uploads | `multer`, `cloudinary` |
| Config | `dotenv` |
| Logging | `morgan` (dev) |
| **Dev** | `typescript`, `tsx`, `@types/express`, `@types/node`, `@types/jsonwebtoken`, `@types/bcryptjs`, `@types/cookie-parser`, `@types/cors`, `@types/multer`, `@types/morgan`, `vitest`, `supertest`, `@types/supertest`, `mongodb-memory-server` |

### 4.2 user-frontend (add to scaffold)
| Purpose | Package(s) |
|---|---|
| Styling | `tailwindcss`, `@tailwindcss/vite` |
| Routing | `react-router-dom` (v7) |
| HTTP | `axios` |
| Server state | `@tanstack/react-query` |
| Maps | `@vis.gl/react-google-maps` (Google's official React wrapper for the Maps JS API) — map display + markers; **requires** `VITE_GOOGLE_MAPS_API_KEY` (see D4) |
| **Dev/test** | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `msw` |

> Forms (RHF + Zod) are **not** required in user-frontend: search/filter are trivial controlled inputs using local state. Add only if a form grows non-trivial.

### 4.3 admin-frontend (add to scaffold)
| Purpose | Package(s) |
|---|---|
| Styling | `tailwindcss`, `@tailwindcss/vite` |
| Routing | `react-router-dom` (v7) |
| HTTP | `axios` |
| Server state | `@tanstack/react-query` |
| Global client state | `zustand` (auth only) |
| Forms | `react-hook-form`, `zod`, `@hookform/resolvers` |
| Maps (display + location picker) | `@vis.gl/react-google-maps` — admin clicks the map to set latitude/longitude; **requires** `VITE_GOOGLE_MAPS_API_KEY` (see D4) |
| **Dev/test** | `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, `msw` |

---

## 5. MongoDB Design (Collections, Schemas, Relationships, Indexes, GeoJSON)

Database: `mosque_directory` on `mongodb://localhost:27017` (local Docker container). [CONSTRAINT]

### 5.1 `admins`
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `name` | String | required |
| `email` | String | required, **unique**, lowercased, trimmed |
| `passwordHash` | String | bcrypt hash; **never** returned in any response |
| `createdAt`/`updatedAt` | Date | `timestamps: true` |

- Exactly one admin exists (created by seed). [CONSTRAINT] No registration route. Single-admin invariant enforced in the seed (§7, §12 correction / Phase 2).
- **Indexes:** unique index on `email`.

### 5.2 `mosques`
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `mosqueName` | String | required, trimmed |
| `imamName` | String | required |
| `image` | `{ url: String, publicId: String }` | Cloudinary main image; optional/nullable — whether it is **mandatory** or a **placeholder** is used is **Decision D13** |
| `address` | String | required |
| `city` | String | required, trimmed — display value (original casing preserved) |
| `area` | String | required, trimmed — display value |
| `cityKey` | String | derived `normalize(city)` (trim + collapse whitespace + lowercase); indexed; drives case-insensitive filtering + distinct-city count (§5.6) |
| `areaKey` | String | derived `normalize(area)`; indexed; case-insensitive area filtering |
| `contactNumber` | String | **stored as String** [CONSTRAINT] (preserves `+92`, leading zeros) |
| `description` | String | optional |
| `hasMadrasa` | Boolean | default `false` |
| `madrasaName` | String | required **only if** `hasMadrasa === true`; when `hasMadrasa === false` the model hook **unsets/clears** it on create **and** update (§5.6, §8.4, §11.1) |
| `prayerTimings` | `{ fajr, zuhr, asr, maghrib, isha, jumuah: String }` | all **strings** (e.g. `"05:12"`); free-form to allow "After Zuhr" for Jumuah |
| `location` | GeoJSON Point | see 5.4 |
| `createdAt`/`updatedAt` | Date | `timestamps: true`; `createdAt` drives "latest added" |

- **Indexes:**
  - `2dsphere` on `location` — required for `$geoNear`/`$near`. [CONSTRAINT]
  - Index on `cityKey` and on `areaKey` (case-insensitive filtering + stats).
  - Index on `createdAt` (desc) for "latest added".
  - Search index: `Decision D5` — either a `text` index on `mosqueName`/`city`/`area`, or rely on case-insensitive regex. (Regex is simpler at this scale; text index ranks better. Recommend regex to start.)

### 5.3 `galleries`  (separate collection — matches [REQ])
| Field | Type | Notes |
|---|---|---|
| `_id` | ObjectId | |
| `mosqueId` | ObjectId → `mosques._id` | required, indexed |
| `image` | `{ url: String, publicId: String }` | Cloudinary; `publicId` required to enable deletion |
| `caption` | String | optional [REQ] — aligned to its file at upload time (§8.4) |
| `createdAt`/`updatedAt` | Date | |

- **Index:** on `mosqueId`.
- The requirements list gallery fields as `image, caption` only; we **add `publicId`** so images can actually be deleted from Cloudinary. (Flagged in §16, weak-requirement W2.)

### 5.4 GeoJSON location design [CONSTRAINT]
```ts
location: {
  type: { type: String, enum: ['Point'], default: 'Point', required: true },
  coordinates: { type: [Number], required: true } // [longitude, latitude]
}
```
- **Coordinates are `[longitude, latitude]`** — NOT `[lat, lng]`. The requirements/admin form collect Latitude and Longitude separately; the backend service is responsible for assembling them into `[lng, lat]` order. This conversion happens in exactly one place (`mosque.service.ts`) to prevent drift.
- Validation ranges: longitude ∈ [-180, 180], latitude ∈ [-90, 90].
- `2dsphere` index enables `$geoNear` distance queries.

### 5.5 Relationships & cascade
- `galleries.mosqueId` → `mosques._id` (one mosque → many gallery images).
- **On mosque delete:** the service must (a) delete the mosque doc + its main Cloudinary image, and (b) delete all gallery docs for that mosque **and** their Cloudinary images. This is implemented explicitly in `mosque.service.ts` (no ODM middleware magic hidden from the reader), and **split across phases**: part (a) is implemented in **Phase 5**; the gallery portion (b) is implemented in **Phase 6**, after the `Gallery` model exists. Best-effort Cloudinary cleanup: delete the DB doc(s) first, then log-and-continue if a remote image delete fails, so the DB never ends up inconsistent (flagged W3; failure-safe ordering in §8.1/§8.2).

### 5.6 City & area normalization
- A single `normalizeText(s) = s.trim().replace(/\s+/g, ' ').toLowerCase()` helper derives `cityKey`/`areaKey` from `city`/`area`.
- Normalization is implemented as a **Mongoose pre-validate hook on the mosque model** so *every* write path (service, seed, tests, direct model inserts) produces consistent keys — there is no way to create a mosque without its normalized keys.
- The same hook **clears `madrasaName` when `hasMadrasa === false`** (create and update), so a stale madrasa name can never persist.
- Because Mongoose document hooks run on `.save()` (not on `findByIdAndUpdate`), the update path in `mosque.service.ts` **loads the document, assigns fields, and calls `.save()`** so the hook always runs.
- Case-insensitive filters query on `cityKey`/`areaKey`. **`totalCities`** (dashboard) counts **distinct `cityKey`**, so `Islamabad` and `islamabad` (or `  islamabad `) collapse into one city.

---

## 6. API Routes

Base URL: `/api`. JSON responses use a consistent envelope: success → `{ data, meta? }`; error → `{ message, errors? }`.

### 6.1 Public (no auth) — consumed by user-frontend
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/mosques` | List with pagination + filters (`page`, `limit`, `city`, `area`, `q`, `sort=latest`) |
| GET | `/api/mosques/search` | Search by name/city/area (`q`, `city`, `area`) [REQ] — see D6 |
| GET | `/api/mosques/nearby` | Nearby by geo (`lng`, `lat`, `maxDistance?`, `limit?`) returns distance |
| GET | `/api/mosques/:id` | Single mosque details |
| GET | `/api/mosques/:id/gallery` | Gallery images for a mosque (public read) |

> **Route ordering is critical:** `/search` and `/nearby` MUST be registered **before** `/:id`, or Express will match them as an `:id` value. This is called out again in Phase 3/4.

### 6.2 Protected (admin, JWT cookie required) — consumed by admin-frontend
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/admin/login` | Authenticate, set HTTP-only cookie [REQ] |
| POST | `/api/admin/logout` | Clear cookie (**added** — [REQ] omits it, see W1) |
| GET | `/api/admin/me` | Return current admin (session check on app load) (**added**, W1) |
| GET | `/api/admin/stats` | Dashboard totals: mosques, cities, madaris (**added**, W1) |
| POST | `/api/mosques` | Create mosque (multipart: fields + optional `image`) [REQ] — contract §8.4 |
| PUT | `/api/mosques/:id` | Update mosque (multipart; replaces image if provided) [REQ] — contract §8.4 |
| DELETE | `/api/mosques/:id` | Delete mosque + cascade gallery/images [REQ] |
| POST | `/api/gallery` | Upload one/many gallery images for a `mosqueId` [REQ] — contract §8.4 |
| DELETE | `/api/gallery/:id` | Delete a gallery image (DB + Cloudinary) [REQ] |

- Every protected route passes through `requireAuth` → `validate(schema)` → controller. [CONSTRAINT]
- `POST/PUT /api/mosques` and `POST /api/gallery` also pass through the `upload` (Multer) middleware; their multipart FormData contract is defined in **§8.4**.

---

## 7. Admin Authentication Flow

1. **Seed (single-admin, one-time):** `scripts/seedAdmin.ts` reads `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` from env and hashes the password with bcrypt (cost 12). **The single-admin invariant is enforced by count, not by email:** the script first checks `Admin.countDocuments()`. If an admin already exists it does **not** create another — even if `ADMIN_EMAIL` was changed in the env — so editing the env email can never silently produce a second administrator. Behavior when an admin already exists is governed by D7 (skip by default; `--force` updates the existing admin in place, still without creating a second doc). [CONSTRAINT] This seed is the only way an admin is created; there is no registration route.
2. **Login:** `POST /api/admin/login` with `{ email, password }` → Zod-validated → `auth.service` looks up admin by email, `bcrypt.compare`. On success it signs a JWT (`{ sub: adminId }`, short expiry) and sets it in an **HTTP-only** cookie (`SameSite`, `Secure` in prod). Response body returns the admin profile **without** the hash. On failure → generic `401` (no user-enumeration).
3. **Authenticated requests:** admin-frontend Axios uses `withCredentials: true`; the cookie rides along automatically. `requireAuth` verifies the JWT, loads the admin, attaches `req.admin`. Invalid/absent → `401`.
4. **Session check + initialization:** on app load, admin-frontend calls `GET /api/admin/me` exactly once. The auth store starts as `{ admin: null, isAuthenticated: false, authChecked: false }`. While the request is in flight, `authChecked` stays `false` and the app renders an auth-loading state. On `200` → `{ admin, isAuthenticated: true, authChecked: true }`; on `401` → `{ admin: null, isAuthenticated: false, authChecked: true }` (a `401` from `/me` is the normal "not logged in" signal, **not** an error).
5. **Logout:** `POST /api/admin/logout` clears the cookie; frontend resets `auth.store` (`isAuthenticated: false`, keeps `authChecked: true`) and redirects to `/login`.
6. **Frontend guarding (loop-safe):** `ProtectedRoute` **waits for `authChecked === true` before deciding** — while `authChecked` is `false` it renders a loading state and never redirects; once checked, unauthenticated → redirect to `/login`. The global Axios **401 interceptor is scoped to avoid loops:** it ignores `401`s from `GET /api/admin/me` (the session probe) and from `POST /api/admin/login` (bad credentials are shown inline), and it does **not** redirect when already on `/login`. Only `401`s from other protected calls clear the store and redirect once.

> Zustand here stores only `{ admin, isAuthenticated, authChecked }` (genuine global client UI state). It stores **no** mosque data. [CONSTRAINT]

**Security notes:** rate-limit `/api/admin/login`; bcrypt cost 12; strong `JWT_SECRET`; cookie `httpOnly` + `secure` (prod) + `SameSite`. CSRF exposure is limited by `SameSite` + the fact that the only mutating routes are admin-only; see §16 D8 for whether to add a CSRF token.

---

## 8. Image & Gallery Upload Flow

**Stack:** Multer (`memoryStorage`) → buffer → Cloudinary `upload_stream` → persist `{ url: secure_url, publicId: public_id }`.

**Ordering principle (failure-safe):** never destroy an existing asset until its replacement is safely persisted in the DB, and never leave a freshly uploaded asset without a DB row — if persistence fails after an upload, roll back by destroying the just-uploaded asset.

### 8.1 Mosque main image (failure-safe lifecycle)
- **Create (`POST /api/mosques`)**: (1) Zod-validate all fields **before** any upload. (2) If an `image` file is present, upload it to Cloudinary (`mosque-directory/mosques`). (3) Save the mosque doc with `{ url, publicId }`. (4) **If the DB save throws, destroy the just-uploaded image** so Cloudinary is not left with an orphan.
- **Update (`PUT /api/mosques/:id`)**: (1) validate. (2) If a new `image` is provided, upload the **new** image first. (3) Persist the DB update pointing at the new image (via load-doc-then-`.save()`). (4) **Only after the DB update succeeds**, destroy the **old** `publicId`. (5) If the DB update throws after the new upload, destroy the **new** image and leave the old one intact. Never delete the old image before the new one is safely persisted.
- **Delete (`DELETE /api/mosques/:id`)**: delete the mosque doc first, then best-effort destroy its main image `publicId` (log on failure). Gallery cascade added in Phase 6 (§5.5).

### 8.2 Gallery images (failure-safe, batch)
- **Upload (`POST /api/gallery`)**: validate `mosqueId` exists and at least one file is present **before** uploading. Upload each file; create one `galleries` doc per image with its index-aligned caption (§8.4). **Partial-failure handling:** track the `publicId`s successfully uploaded in this request; if any upload or DB write in the batch fails, **destroy the already-uploaded images from this request** so no orphaned Cloudinary assets remain, and return an error — the batch is all-or-nothing from the client's perspective.
- **Delete (`DELETE /api/gallery/:id`)**: look up the doc, delete the DB doc, then best-effort `cloudinary.destroy(publicId)` (log on failure) so a failed remote delete leaves at most a cleanable orphan, never a doc pointing at a missing image.

### 8.3 Guardrails
- `fileFilter`: accept only `image/*` MIME types.
- Size limit (e.g. 5 MB/file) and count limit (gallery max per request) — exact numbers in `Decision D9`.
- Multer/Cloudinary errors are normalized by the central error handler into clean JSON.
- Cloudinary credentials live only in the backend env — never exposed to any frontend.

### 8.4 Multipart FormData contract (create/update mosque, gallery upload)

Because `multipart/form-data` transmits every non-file field as a **string**, the wire format and the backend coercion are defined explicitly. `FormData` is built by the admin API layer; the backend validates/coerces with Zod, then the service maps to the model.

**Mosque create (`POST /api/mosques`) / update (`PUT /api/mosques/:id`) — `Content-Type: multipart/form-data`:**

| Field | Wire format (string unless noted) | Backend coercion |
|---|---|---|
| `mosqueName`, `imamName`, `address`, `city`, `area`, `description` | plain string | trimmed strings; `city`/`area` normalized → `cityKey`/`areaKey` by the model hook |
| `contactNumber` | plain string | kept as **string** (never Number) |
| `hasMadrasa` | `"true"` or `"false"` | Zod `z.preprocess(v => v === 'true' || v === true, z.boolean())` → boolean |
| `madrasaName` | plain string (may be omitted/empty) | required only if `hasMadrasa` true; when `hasMadrasa` false the model hook **unsets** it |
| `latitude` | numeric string, e.g. `"33.7"` | `z.coerce.number()` + range [-90, 90] |
| `longitude` | numeric string, e.g. `"73.06"` | `z.coerce.number()` + range [-180, 180]; service assembles `location.coordinates = [longitude, latitude]` |
| `prayerTimings` | **JSON string** of `{ fajr, zuhr, asr, maghrib, isha, jumuah }` (all strings) | `JSON.parse` inside a Zod `preprocess`, then validate each key as a string |
| `image` | **file** (single, field name `image`), optional (D13) | `upload.single('image')`; image lifecycle per §8.1 |

- `prayerTimings` is sent as one JSON-stringified field (not bracketed keys like `prayerTimings[fajr]`) because Multer does not reconstruct nested objects from bracket notation. The API layer stringifies; the backend `JSON.parse`s then Zod-validates.
- On **update**, any field omitted from the FormData is left unchanged, except that `hasMadrasa=false` always clears `madrasaName`. The admin form submits the full object, so partial updates are not the normal path.

**Gallery upload (`POST /api/gallery`) — `multipart/form-data`:**

| Field | Wire format | Backend handling |
|---|---|---|
| `mosqueId` | string (ObjectId) | validated; the mosque must exist |
| `images` | **file(s)**, field name `images`, 1..MAX | `upload.array('images', MAX)`; Multer preserves upload order |
| `captions` | **JSON string** array aligned by index, optional | `JSON.parse`; `captions[i]` ↔ `images[i]`; a missing/short/`null` entry → no caption |

- Caption↔file alignment is **positional**: `captions` is a JSON-stringified array whose i-th entry is the caption for the i-th file in `images`. If `captions` is omitted, all captions are null. See **D14** for the alternative (one-image-per-request) if positional alignment is undesirable.

---

## 9. Search, Filtering, Pagination, and Nearby Logic

### 9.1 Search & filter (`GET /api/mosques`, `GET /api/mosques/search`)
- `q`: case-insensitive match on `mosqueName` (and optionally `city`/`area`). Regex by default (D5); escape user input to avoid ReDoS/injection.
- `city`, `area`: matched against the normalized `cityKey`/`areaKey` fields (lower-cased, whitespace-collapsed) for consistent case-insensitive filtering; combined with the search term via `$and`.
- All query params are Zod-validated and coerced (e.g. `page`/`limit` to numbers with sane bounds).

### 9.2 Pagination
- `page` (default 1, min 1), `limit` (default 12, max 50). `skip = (page - 1) * limit`.
- Response `meta`: `{ page, limit, total, totalPages }`. `total` via `countDocuments` on the same filter.
- `sort=latest` → `createdAt: -1` (drives Home "latest added"). Default sort documented per endpoint.

### 9.3 Nearby (`GET /api/mosques/nearby`) [CONSTRAINT — 2dsphere]
- Inputs: `lng`, `lat` (both required, validated to valid ranges), optional `maxDistance` (meters, default e.g. 10000), optional `limit` (default 20).
- Implementation: aggregation `$geoNear` with `near: { type: 'Point', coordinates: [lng, lat] }`, `distanceField: 'distance'` (meters), `spherical: true`, `maxDistance`, `limit`. Convert meters → km in the response.
- **Coordinates are `[longitude, latitude]`.** The frontend passes `lng`/`lat`; the service builds the `[lng, lat]` point.
- The browser supplies coordinates as `{ latitude, longitude }` from the Geolocation API — the user-frontend maps these into `lng`/`lat` query params explicitly.
- **Secure-context requirement:** the browser Geolocation API only works in a **secure context**, i.e. **HTTPS in production**. `http://localhost` is treated as secure during development, so Nearby works locally over plain HTTP; but any deployed `user-frontend` **must** be served over HTTPS or the browser will block geolocation (and therefore Nearby). The frontend detects an insecure/unsupported context and shows an explanatory message rather than hanging.

---

## 10. Frontend Pages, Layouts, Components, Forms, State, API Handling

### 10.1 State management rules (both apps) [CONSTRAINT]
- **Server/API data → TanStack Query.** All GETs are query hooks; all admin mutations are mutation hooks that invalidate the relevant query keys.
- **Zustand only where genuinely global:** user-frontend theme (dark mode); admin-frontend auth (`{ admin, isAuthenticated, authChecked }`). Nothing else.
- **Fetched mosque data is never in Zustand.** [CONSTRAINT]
- **Small UI state → local component state** (`useState`): search box text, active filters, current page, lightbox open/close, dialog open/close, geolocation coords.
- **API layer:** one Axios instance per app (`baseURL = VITE_API_URL`). admin-frontend adds `withCredentials: true` + a loop-safe 401 interceptor (§7.6).

### 10.2 user-frontend
| Page | Key components | Data (TanStack Query) | Local state |
|---|---|---|---|
| Home | SearchBar (name/city/area), MosqueCard grid (latest added), NearbyButton | `useMosques({ sort: 'latest', limit })`; submitting search navigates to All Mosques with `q`/`city`/`area` | search fields |
| All Mosques | FilterBar, MosqueList, Pagination | `useMosques({ page, city, area, q })` | page, filters, q |
| Mosque Details | PrayerTimingsTable, GalleryGrid+Lightbox, GoogleMap, DirectionsLink | `useMosque(id)`, `useGallery(id)` | lightbox index |
| Nearby | NearbyDistanceBadge, MosqueList | `useNearbyMosques(coords)` (enabled once coords exist) | coords, permission/context status |
| 404 | — | — | — |
- **Layout:** `Navbar` (brand, nav links, `DarkModeToggle`) + `Footer`, wrapping `<Outlet/>`.
- **Home search** must support searching by **mosque name**, by **city**, and by **area**, plus a **Nearby Mosques** button and a **latest-added** list (see Phase 9 acceptance).
- **MosqueCard** always shows: **mosque name, city, address, and a View Details** link/button ([REQ] All Mosques Page).
- **Maps:** in-app map display uses the **Google Maps JavaScript API** (`GoogleMap` component, `@vis.gl/react-google-maps`, `VITE_GOOGLE_MAPS_API_KEY`). **Directions:** external link `https://www.google.com/maps/dir/?api=1&destination=<lat>,<lng>` (no key needed). See D4.
- Loading/empty/error handled by `LoadingSpinner` / `EmptyState` / `ErrorState`.

### 10.3 admin-frontend
| Page | Key components | Data | Forms |
|---|---|---|---|
| Login | FormField | `useAuth().login` (mutation) | RHF + Zod (email, password) |
| Dashboard | StatsCard ×3 | `useStats()` | — |
| Mosque List | MosqueTable, ConfirmDialog | `useMosquesAdmin({page})`, delete mutation | — |
| Create | MosqueForm, ImageUpload, MapPicker (Google Maps) | create mutation | RHF + Zod (full mosque schema) |
| Edit | MosqueForm (prefilled), ImageUpload, MapPicker (Google Maps) | `useMosque(id)` + update mutation | RHF + Zod |
| View | read-only detail | `useMosque(id)` | — |
| Gallery Manage | GalleryUploader, GalleryManager, ConfirmDialog | `useGallery(id)`, upload/delete mutations | RHF + Zod (files, captions) |
- **`MosqueForm`** is shared between Create and Edit (DRY). It collects Latitude and Longitude as separate numeric inputs kept in sync with the **Google Maps `MapPicker`** (clicking the map sets lat/lng; editing the inputs recenters the marker). The API layer sends lat/lng to the backend, which assembles `[lng, lat]`.
- **`ProtectedRoute`** wraps all pages except Login and **waits for `authChecked`** before redirecting (§7.6).
- Mutations invalidate query keys (`['mosques']`, `['mosque', id]`, `['gallery', id]`, `['stats']`) so the UI stays fresh without manual refetch.
- **Multipart:** create/update/gallery upload send `FormData` per **§8.4**; Axios sets the boundary automatically.

---

## 11. Validation, Error Handling, Security, Environment Variables

### 11.1 Validation
- **Backend (authoritative):** Zod schemas validate `params`/`query`/`body` in a `validate` middleware before controllers. Conditional rule: `madrasaName` required when `hasMadrasa` is true (`z.refine`), and the model hook **clears `madrasaName` when `hasMadrasa` is false on both create and update**. Coordinates validated to valid lng/lat ranges. `contactNumber` typed as string. `prayerTimings` parsed from a JSON string then validated (§8.4). File presence/type/size validated in `upload`.
- **Frontend (UX only):** admin forms use RHF + Zod resolvers mirroring the backend rules; this is UX convenience, not a substitute for backend validation, and does **not** duplicate backend business logic (geo assembly, normalization, cascade, stats stay server-side).

### 11.2 Error handling
- `AppError` (operational errors with `statusCode`); `asyncHandler` wraps controllers so throws reach the central handler.
- `errorHandler` maps: Zod → `400` with field errors; Mongoose `ValidationError` → `400`; `CastError` (bad ObjectId) → `400`; duplicate key → `409`; Multer errors → `400`; unknown → `500` (no stack leak in prod).
- `notFound` handles unmatched routes → `404`.
- Frontends render `ErrorState`/toasts from the `{ message, errors }` envelope.

### 11.3 Security
- `helmet`, `cors` (whitelist the two frontend origins, `credentials: true`), `express-mongo-sanitize`, JSON body size limit.
- Auth: bcrypt (cost 12), JWT secret from env, HTTP-only + Secure + SameSite cookie, `express-rate-limit` on login, loop-safe 401 handling (§7.6).
- Uploads restricted by MIME + size; Cloudinary secrets backend-only.
- No secrets committed; `.env` gitignored, `.env.example` documents keys. The Google Maps browser key is a frontend `VITE_` var (public by nature) and should be **HTTP-referrer-restricted** in the Google Cloud console for production.
- Regex search input escaped.
- **Production must serve `user-frontend` over HTTPS** so browser geolocation (Nearby) works (§9.3).

### 11.4 Environment variables
**backend `.env`:**
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://localhost:27017/mosque_directory
JWT_SECRET=<random-long-secret>
JWT_EXPIRES_IN=1d
COOKIE_NAME=admin_token
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
CLOUDINARY_CLOUD_NAME=<...>
CLOUDINARY_API_KEY=<...>
CLOUDINARY_API_SECRET=<...>
ADMIN_NAME=<seed admin name>
ADMIN_EMAIL=<seed admin email>
ADMIN_PASSWORD=<seed admin password>
```
**user-frontend `.env`:** `VITE_API_URL=http://localhost:5000/api` and `VITE_GOOGLE_MAPS_API_KEY=<google-maps-js-api-key>` (see D4).
**admin-frontend `.env`:** `VITE_API_URL=http://localhost:5000/api` and `VITE_GOOGLE_MAPS_API_KEY=<google-maps-js-api-key>` (see D4).

---

## 12. Testing Strategy

- **Backend (primary coverage):** Vitest + Supertest + `mongodb-memory-server`.
  - Integration tests per route group: auth (login/logout/me, bad creds, rate limit, **single-admin seed invariant**), public mosques (list/filter/search/pagination/get/404, **case-insensitive city filter**), nearby (distance ordering, `[lng,lat]` correctness, validation), admin CRUD (auth required, create/update/delete, **failure-safe image lifecycle**, `madrasaName` clearing), gallery (upload/delete, **aligned captions, partial-failure rollback, mosque-delete cascade**), stats (**case-insensitive `totalCities`**).
  - Unit tests: Zod schemas (incl. `hasMadrasa` coercion + `prayerTimings` JSON parse), pagination util, `normalizeText`, geo assembly (`lat`/`lng` → `[lng, lat]`), model pre-validate hook (keys + madrasaName clearing), cascade service logic (Cloudinary mocked).
  - Cloudinary is mocked in tests; no real uploads. Rollback tests force the DB write to throw and assert the uploaded image was destroyed.
- **Frontends:** Vitest + React Testing Library + MSW (mock API).
  - Component tests: MosqueCard (name/city/address/View Details), PrayerTimingsTable, Pagination, FilterBar, GalleryGrid/Lightbox, MosqueForm validation + FormData shape (§8.4), ProtectedRoute (loading-until-`authChecked`, then redirect).
  - Hook tests: query/mutation hooks against MSW handlers; geolocation insecure-context path; loop-safe 401 interceptor.
- **E2E (bonus, optional):** Playwright happy paths — search → details, nearby, admin login → create → edit → delete. `Decision D10`.
- **Discipline:** each implementation phase is TDD where practical (write failing test → implement → pass), small commits.

---

## 13. Phased Implementation Plan

> Each phase is small and independently testable. **No phase begins until this plan is approved.** Frontends depend on backend endpoints (see §15).
>
> **Track ownership (see §17 Parallel Development Strategy):** each phase belongs to exactly one track, and its **Files** list *is* that phase's declared writable scope — confined to the track's folder. **Track A = Backend** (`backend/`, Phases 1–7); **Track B = User Frontend** (`user-frontend/`, Phases 8–10); **Track C = Admin Frontend** (`admin-frontend/`, Phases 11–14); **Track D = Integration** (root/`PLAN.md`/shared contract docs, Phase 15 + coordination). A phase must not touch files outside its track's folder; a needed cross-track change is **reported to the integration owner**, not implemented directly (§19). Every phase reports the files it changed and the tests it ran on completion.

### Phase 1 — Backend foundation
- **Track:** A (Backend). **Writable scope:** `backend/` only. **Parallel start:** begins immediately after plan approval (no dependency).
- **Objective:** Runnable Express + TS server connected to local MongoDB with health check, config, and test harness.
- **Files/modules:** `backend/package.json`, `tsconfig.json`, `vitest.config.ts`, `.env.example`, `.gitignore`, `src/config/{env,db}.ts`, `src/app.ts`, `src/server.ts`, `src/middleware/{errorHandler,notFound}.ts`, `src/utils/{AppError,asyncHandler}.ts`, `tests/setup.ts`, health route.
- **Tasks:** init package + scripts (`dev`, `build`, `start`, `test`, `seed`); Zod-validated env loader; Mongoose connect to `mongodb://localhost:27017/mosque_directory`; wire helmet/cors/cookieParser/json; error + 404 middleware; `GET /api/health`.
- **Tests:** `GET /api/health` → 200; env loader rejects missing vars; mongodb-memory-server boots in `tests/setup.ts`.
- **Acceptance:** `npm run dev` starts and connects; `GET /api/health` returns `{ status: 'ok' }`; test suite runs green.
- **Out of scope:** any models, auth, business routes.

### Phase 2 — Admin model, seed, authentication
- **Track:** A (Backend). **Depends on: Phase 1.** Produces the **auth contract frozen at §18** (gates Admin Phase 11 live integration).
- **Objective:** Single-admin auth with JWT-in-cookie and a seed script that cannot create a second admin.
- **Files:** `src/models/admin.model.ts`, `src/schemas/auth.schema.ts`, `src/services/auth.service.ts`, `src/controllers/auth.controller.ts`, `src/routes/auth.routes.ts`, `src/middleware/requireAuth.ts`, `src/middleware/validate.ts`, `src/types/express.d.ts`, `scripts/seedAdmin.ts`, `tests/auth.test.ts`.
- **Tasks:** admin schema (unique email, `passwordHash`); `validate` middleware; login (bcrypt compare, sign JWT, set HTTP-only cookie); logout; `me` (401 when no/invalid cookie); `requireAuth`; rate limit on login; **single-admin seed** that enforces the invariant via `countDocuments` (never creates a second admin even if `ADMIN_EMAIL` changes) with a `--force` in-place update path.
- **Tests:** seed creates exactly one admin; **re-running the seed with a different `ADMIN_EMAIL` does NOT create a second admin (count stays 1)**; login success sets cookie + returns profile w/o hash; wrong password → 401; `me` returns 200 with cookie and 401 without; logout clears cookie; protected probe route rejects without cookie.
- **Acceptance:** seed produces exactly one admin and preserves the single-admin invariant; full login→me→logout cycle passes; no registration endpoint exists.
- **Out of scope:** mosque/gallery routes.

### Phase 3 — Mosque model + public read APIs (list/search/pagination/get)
- **Track:** A (Backend). **Depends on: Phase 1.** Produces the **public mosque list/search/details contract frozen at §18** (gates User Phase 9).
- **Objective:** Public browsing of mosques, with normalized city/area and the model hook.
- **Files:** `src/models/mosque.model.ts` (incl. `2dsphere` + indexes + pre-validate hook), `src/utils/normalizeText.ts`, `src/schemas/mosque.schema.ts`, `src/services/mosque.service.ts`, `src/controllers/mosque.controller.ts`, `src/routes/mosque.routes.ts`, `src/utils/pagination.ts`, `tests/mosques.public.test.ts`.
- **Tasks:** mosque schema with GeoJSON Point; **pre-validate hook** that (a) derives `cityKey`/`areaKey` via `normalizeText` and (b) clears `madrasaName` when `hasMadrasa` is false; conditional `madrasaName` validation; list with filters (case-insensitive via `cityKey`/`areaKey`) + pagination + `sort=latest`; search; get by id (404 on missing/bad id). **Register `/search` and `/nearby` (stub) before `/:id`.**
- **Tests:** pagination meta correct; **case-insensitive city/area filters (`Islamabad` matches `islamabad`)**; q filter; latest sort; model hook sets `cityKey`/`areaKey` and clears `madrasaName` when `hasMadrasa=false`; `/:id` 200 + 404 + bad-id 400; route-order test proving `/search` isn't captured by `/:id`.
- **Acceptance:** all public read endpoints return correct, validated, paginated, case-insensitively-filtered data.
- **Out of scope:** nearby geo query (Phase 4), any writes (Phase 5).

### Phase 4 — Nearby geospatial API
- **Track:** A (Backend). **Depends on: Phase 3.** Produces the **nearby request/distance-response contract frozen at §18** (gates User Phase 10).
- **Objective:** Distance-sorted nearby mosques via `2dsphere`.
- **Files:** extend `mosque.service.ts`/`controller`/`routes`, `src/schemas/mosque.schema.ts` (nearby query), `tests/mosques.nearby.test.ts`.
- **Tasks:** `$geoNear` aggregation (`[lng, lat]`, `distanceField`, `spherical`, `maxDistance`, `limit`); meters→km; validate coord ranges.
- **Tests:** results ordered by ascending distance; `[lng,lat]` correctness (a deliberately swapped input yields wrong/empty result, proving order matters); missing/invalid coords → 400; `maxDistance` respected.
- **Acceptance:** nearby returns correctly ordered results with distances.
- **Out of scope:** frontend geolocation (Phase 10).

### Phase 5 — Cloudinary + Multer + mosque write CRUD
- **Track:** A (Backend). **Depends on: Phase 3.** Produces the **admin mosque multipart create/update/delete contract frozen at §18** (gates Admin Phases 12 & 13).
- **Objective:** Admin create/update/delete mosques with a failure-safe image lifecycle.
- **Files:** `src/config/cloudinary.ts`, `src/services/cloudinary.service.ts`, `src/middleware/upload.ts`, extend mosque service/controller/routes, `tests/mosques.admin.test.ts`.
- **Tasks:** Multer memory storage + fileFilter/limits; Cloudinary upload/destroy helpers (mocked in tests); create (assemble `[lng,lat]`, optional image per D13); update using **load-doc-then-`.save()`** so model hooks run (normalization + `madrasaName` clearing when `hasMadrasa=false`); **failure-safe image lifecycle** (validate → upload new → persist DB → delete old only after DB success → if DB save throws, destroy the just-uploaded image) per §8.1; multipart per §8.4; delete removes mosque + its main Cloudinary image (**gallery cascade deferred to Phase 6, since the Gallery model does not exist yet**); all protected + validated.
- **Tests:** unauth → 401; create persists + geo order (`[lng,lat]`); **`hasMadrasa=false` clears `madrasaName` on both create and update**; update replaces image (new uploaded, DB saved, **then** old `publicId` destroyed); **rollback test** — when the DB save is forced to throw after upload, the just-uploaded image is destroyed and no partial doc remains; `hasMadrasa=true` without `madrasaName` → 400; `contactNumber` stays a string; delete removes mosque + main image.
- **Acceptance:** full authenticated mosque CRUD with correct, failure-safe image lifecycle; `madrasaName` never persists when `hasMadrasa=false`.
- **Out of scope:** gallery endpoints and gallery cascade (Phase 6).

### Phase 6 — Gallery upload/delete + mosque-delete cascade
- **Track:** A (Backend). **Depends on: Phase 5.** Produces the **gallery upload/delete/read contract frozen at §18** (gates Admin Phase 14).
- **Objective:** Per-mosque gallery management, and the gallery portion of the mosque-delete cascade (now that the Gallery model exists).
- **Files:** `src/models/gallery.model.ts`, `src/schemas/gallery.schema.ts`, `src/services/gallery.service.ts`, `src/controllers/gallery.controller.ts`, `src/routes/gallery.routes.ts`, public `GET /api/mosques/:id/gallery`, **modify `src/services/mosque.service.ts` (add gallery cascade to mosque delete)**, `tests/gallery.test.ts`.
- **Tasks:** upload one/many (validate mosque exists) → Cloudinary → docs, with **captions aligned by index** (§8.4) and **partial-failure handling** (if a later image or the DB write fails, destroy the images already uploaded in this request so no orphans remain); delete (delete doc → best-effort destroy image); public read; **implement the gallery cascade in `mosque.service.ts` delete** — deleting a mosque removes all its gallery docs and their Cloudinary images (delete docs first, best-effort remote delete + logging, DB stays consistent).
- **Tests:** upload creates N docs with **correctly aligned captions**; **partial-failure rollback** (forced failure destroys already-uploaded images, no orphan docs); delete removes doc + destroys image; public read returns gallery; **deleting a mosque cascades — its gallery docs are removed and their images destroyed**.
- **Acceptance:** gallery CRUD works with aligned captions and rollback; mosque-delete cascade removes gallery docs + images, verified end-to-end.
- **Out of scope:** admin gallery UI (Phase 14).

### Phase 7 — Dashboard stats API
- **Track:** A (Backend). **Depends on: Phase 3** (mosque model). Produces the **dashboard stats contract frozen at §18** (gates Admin Phase 12).
- **Objective:** Totals for the admin dashboard, with case-insensitive city counting.
- **Files:** `src/services/stats.service.ts`, `src/controllers/stats.controller.ts`, `src/routes/stats.routes.ts`, `tests/stats.test.ts`.
- **Tasks:** `GET /api/admin/stats` (protected) → `{ totalMosques, totalCities (distinct `cityKey` — case-insensitive), totalMadaris (hasMadrasa true) }`.
- **Tests:** counts correct on seeded data; **`totalCities` counts `Islamabad`/`islamabad` as one**; unauth → 401.
- **Acceptance:** stats endpoint returns accurate totals; city count is case-insensitive.
- **Out of scope:** dashboard UI (Phase 12).

### Phase 8 — user-frontend foundation
- **Track:** B (User Frontend). **Writable scope:** `user-frontend/` only. **Parallel start:** may begin immediately after plan approval — **no backend dependency** (shell only; real data waits for Phase 9).
- **Objective:** Wired user app shell (feature-based structure, styling, routing, data layer, theme, maps provider).
- **Files:** add deps; Tailwind setup in `vite.config.ts` + `src/index.css`; `src/app/{App,router,providers,queryClient}.tsx` (providers = QueryClientProvider + BrowserRouter + Google Maps `APIProvider` + theme); `src/shared/lib/axios.ts`; `src/shared/components/{Layout,Navbar,Footer,LoadingSpinner,ErrorState,EmptyState}.tsx`; `src/shared/constants/`; `src/features/theme/{store/theme.store.ts, components/DarkModeToggle.tsx, index.ts}`; `src/main.tsx` (mount `app/App`); test setup + MSW.
- **Tasks:** install Tailwind v4 + Router + Axios + TanStack Query + `@vis.gl/react-google-maps`; compose providers in `app/providers.tsx`; layout (Navbar/Footer/DarkModeToggle) in `shared`/`theme`; dark mode via `features/theme` Zustand store + `class` strategy; establish the feature-dependency lint boundaries (§3.4).
- **Tests:** layout renders; routing renders placeholder pages; dark mode toggles a root class.
- **Acceptance:** app boots, routes navigate, theme persists, Maps provider is wired; folder structure follows §3.2 with feature-dependency rules (§3.4).
- **Out of scope:** real pages (Phases 9–10); any file outside `user-frontend/`.

### Phase 9 — user-frontend browse pages
- **Track:** B (User Frontend). **Depends on: Backend Phase 3** (public mosque list/search/details). May be built against MSW mocks earlier, but **must not claim end-to-end completion until Phase 3 endpoints exist and integration tests pass** (§17). Mocks must match the frozen contract (§18, after Backend Phase 3).

- **Objective:** Home, All Mosques, Mosque Details.
- **Files:** `src/features/mosques/{pages/{HomePage,AllMosquesPage,MosqueDetailsPage}.tsx, api/mosques.api.ts, hooks/{useMosques,useMosque}.ts, components/{MosqueCard,MosqueList,SearchBar,FilterBar,Pagination,PrayerTimingsTable,GoogleMap,DirectionsLink}.tsx, types/mosque.ts, index.ts}`; `src/features/gallery/{api/gallery.api.ts, hooks/useGallery.ts, components/{GalleryGrid,Lightbox}.tsx, index.ts}`; `src/shared/components/NotFoundPage.tsx`; wire routes in `src/app/router.tsx`. **The HomePage imports `NearbyButton` from `features/nearby` via its `index.ts`** (§3.4).
- **Tasks:** Home (search by mosque **name**, by **city**, and by **area**; "latest added" mosques list; **Nearby Mosques** button); All Mosques (filters + pagination via local state, data via Query; **each MosqueCard shows mosque name, city, address, View Details**); Details (all fields, prayer timings table, gallery + lightbox, **Google Maps** view, directions link, madrasa info).
- **Tests:** MosqueCard renders mosque name + city + address + a working View Details link; PrayerTimingsTable/Pagination render; Home search issues requests for name, city, and area, and the Nearby button routes to `/nearby`; latest-added list uses `sort=latest`; hooks fetch via MSW; details shows madrasa only when present.
- **Acceptance:** **Home supports search by mosque name, by city, and by area, shows latest-added mosques, and exposes a working Nearby Mosques button**; **All Mosques cards show mosque name, city, address, and View Details**; Mosque Details renders all fields incl. Google Maps location, prayer timings, and gallery — all against the real backend contract.
- **Out of scope:** nearby geolocation (Phase 10).

### Phase 10 — user-frontend nearby
- **Track:** B (User Frontend). **Depends on: Backend Phase 4** (nearby geo API). May be mocked earlier against the frozen nearby contract (§18); no end-to-end claim until Phase 4 exists and integration tests pass.
- **Objective:** Geolocation-based nearby list with distances.
- **Files:** `src/features/nearby/{pages/NearbyMosquesPage.tsx, api/nearby.api.ts, hooks/{useGeolocation,useNearbyMosques}.ts, components/{NearbyButton,NearbyDistanceBadge}.tsx, index.ts}`. **`NearbyButton` is exported here and consumed by `features/mosques` HomePage** (§3.4).
- **Tasks:** request geolocation (handle denied/unsupported/**insecure-context**); map browser `{latitude,longitude}` → `lng`/`lat` query; Query enabled only once coords exist; show distance in km. Note: geolocation needs a **secure context** — works on `localhost` in dev, requires **HTTPS in production** (§9.3).
- **Tests:** permission-denied renders guidance; **insecure-context (no `navigator.geolocation` / blocked) renders an HTTPS-required message**; hook sends correct `lng`/`lat`; list shows distance.
- **Acceptance:** nearby works end-to-end with graceful permission and secure-context handling.
- **Out of scope:** admin app.

### Phase 11 — admin-frontend foundation + auth
- **Track:** C (Admin Frontend). **Writable scope:** `admin-frontend/` only. **Parallel start:** the **foundation** — app structure, routing, providers, Tailwind styling, `loginSchema`/form setup, and **mocked auth contracts (MSW)** — may begin immediately after approval. **The live admin-auth integration depends on Backend Phase 2** (auth endpoints, cookie behavior, admin response type); it must not be claimed complete until Phase 2's frozen auth contract (§18) exists and integration tests pass.
- **Objective:** Admin shell with login, initialization-aware route guarding, and a loop-safe interceptor.
- **Files:** add deps (incl. `@vis.gl/react-google-maps`); Tailwind setup; `src/app/{App,router,providers,queryClient}.tsx`; `src/shared/lib/axios.ts` (`withCredentials`, loop-safe 401 interceptor); `src/shared/components/{AdminLayout,Sidebar,Topbar}.tsx`; `src/features/auth/{store/auth.store.ts (`{ admin, isAuthenticated, authChecked }`), api/auth.api.ts, hooks/useAuth.ts, schemas/loginSchema.ts, components/{AuthInitGate,ProtectedRoute,LoginForm}.tsx, pages/LoginPage.tsx, index.ts}`. **`app/router.tsx` imports `ProtectedRoute`/`AuthInitGate` only via `features/auth/index.ts`** (§3.4).
- **Tasks:** login form (RHF+Zod); **one-time session hydrate via `GET /me` that sets `authChecked`**; `ProtectedRoute` that renders a loading state until `authChecked`, then redirects if unauthenticated; **loop-safe 401 interceptor** (ignores `/admin/me` and `/admin/login`, no redirect while on `/login`); logout.
- **Tests:** login success hydrates store + redirects; **ProtectedRoute shows loading (no redirect) until `authChecked`, then redirects only when unauthenticated**; a 401 from `GET /me` does **not** cause a redirect loop; a 401 from a protected data call clears the store and redirects once; the login page does not redirect-loop on a bad-credential 401.
- **Acceptance:** admin can log in/out; guarded routes enforce auth without redirect loops and without flashing the login page before the session check resolves.
- **Out of scope:** mosque/gallery management UI.

### Phase 12 — admin dashboard + mosque list
- **Track:** C (Admin Frontend). **Depends on: Backend Phases 5 and 7** (mosque CRUD/list + stats). Mockable earlier against the frozen contracts (§18); no end-to-end claim until those endpoints exist and integration tests pass.
- **Objective:** Dashboard stats + mosque table with delete.
- **Files:** `src/features/dashboard/{pages/DashboardPage.tsx, api/stats.api.ts, hooks/useStats.ts, components/StatsCard.tsx, index.ts}`; `src/features/mosques/{pages/MosqueListPage.tsx, api/mosques.api.ts, hooks/{useMosquesAdmin,useMosqueMutations}.ts, components/MosqueTable.tsx, index.ts}`; `src/shared/components/ConfirmDialog.tsx`.
- **Tasks:** stats cards; paginated table; delete with confirm + query invalidation.
- **Tests:** stats render; delete calls API + invalidates; confirm dialog gates deletion.
- **Acceptance:** dashboard + list + delete work.
- **Out of scope:** create/edit forms (Phase 13).

### Phase 13 — admin mosque create/edit form
- **Track:** C (Admin Frontend). **Depends on: Backend Phase 5** (mosque multipart create/update). Mockable earlier against the frozen create/update contract (§18); no end-to-end claim until Phase 5 exists and integration tests pass.
- **Objective:** Shared create/edit form with image upload and Google Maps location selection.
- **Files:** `src/features/mosques/{pages/{MosqueCreatePage,MosqueEditPage,MosqueViewPage}.tsx, components/{MosqueForm,ImageUpload,MapPicker}.tsx, schemas/mosqueFormSchema.ts, types/mosque.ts}`; extend `src/features/mosques/hooks/useMosqueMutations.ts`.
- **Tasks:** RHF+Zod form (conditional madrasaName; contactNumber string; prayer timings as a JSON field per §8.4; lat/lng numeric inputs kept in sync with a **Google Maps `MapPicker`** — clicking the map sets lat/lng and editing the inputs recenters the marker); multipart submit (§8.4: `hasMadrasa` as `"true"/"false"`, `prayerTimings` JSON string, `image` file); edit prefill; image preview/replace; image optional-or-required per D13.
- **Tests:** validation blocks invalid submit; conditional madrasaName; **FormData matches §8.4** (`hasMadrasa` string, `prayerTimings` JSON string, lat/lng, `image`); Google Maps picker updates the lat/lng fields; edit prefills.
- **Acceptance:** admin can create and edit mosques including image and map-selected location.
- **Out of scope:** gallery (Phase 14).

### Phase 14 — admin gallery management
- **Track:** C (Admin Frontend). **Depends on: Backend Phase 6** (gallery upload/delete/read). Mockable earlier against the frozen gallery contract (§18); no end-to-end claim until Phase 6 exists and integration tests pass.
- **Objective:** Upload/delete gallery images per mosque, with index-aligned captions.
- **Files:** `src/features/gallery/{pages/GalleryManagePage.tsx, components/{GalleryUploader,GalleryManager}.tsx, hooks/{useGalleryMutations,useGallery}.ts, api/gallery.api.ts, schemas/galleryUploadSchema.ts, index.ts}`.
- **Tasks:** multi-file upload with **index-aligned optional captions** (§8.4: `images` files + `captions` JSON array); grid with per-image delete + confirm; query invalidation.
- **Tests:** upload posts multipart with `images` + aligned `captions`; delete removes image; invalidation refreshes grid.
- **Acceptance:** full gallery management works with aligned captions.
- **Out of scope:** final hardening.

### Phase 15 — Hardening, polish, docs
- **Track:** D (Integration). **Writable scope:** root-level files (`PLAN.md`, root `README`/config, shared API-contract docs) + cross-application integration fixes. **Depends on: all prior phases.** Per-track polish inside a single app is done by that app's own track; only cross-cutting integration work belongs to Track D.
- **Objective:** Production-readiness within single-admin scope.
- **Files:** security config review, responsive/dark-mode polish, root `README.md`, per-app run docs, optional Playwright E2E, optional deployment config.
- **Tasks:** verify CORS/cookie/rate-limit/helmet/sanitize; restrict the Google Maps key by HTTP referrer; **ensure production serves `user-frontend` over HTTPS (required for browser geolocation, §9.3)**; consistent loading/empty/error states; responsive pass; accessibility basics; docs; (optional) E2E happy paths.
- **Tests:** optional E2E; manual QA checklist; lint + typecheck clean across all three apps.
- **Acceptance:** all suites green; apps run together against local Docker Mongo; docs let a new dev start all three.
- **Out of scope:** anything beyond single-admin directory (multi-tenant, roles, analytics).

---

## 14. Deliverables & Acceptance Criteria (summary matrix)

| Phase | Primary deliverable | Acceptance (headline) |
|---|---|---|
| 1 | Running backend + health + tests | `/api/health` 200, DB connects, tests green |
| 2 | Admin auth + single-admin seed | login→me→logout cycle passes; seed keeps exactly one admin even if `ADMIN_EMAIL` changes |
| 3 | Public mosque reads | list/search/pagination/get correct; **case-insensitive city/area filter**; route order safe |
| 4 | Nearby geo API | distance-ordered results; `[lng,lat]` verified |
| 5 | Mosque write CRUD + images | authed CRUD; **failure-safe image lifecycle**; `hasMadrasa=false` clears `madrasaName`; delete removes mosque + main image (gallery cascade in P6) |
| 6 | Gallery API + cascade | gallery CRUD (aligned captions, partial-failure rollback) + **mosque-delete gallery cascade implemented** |
| 7 | Stats API | accurate totals; **case-insensitive `totalCities`**; protected |
| 8 | user-frontend shell | boots, routes, theme, Maps provider wired |
| 9 | user browse pages | **Home name/city/area search + latest + Nearby button**; **All-Mosques cards (name/city/address/View Details)**; Details incl. Google Maps |
| 10 | user nearby | geolocation → distances; graceful denial + insecure-context (HTTPS-required) message |
| 11 | admin shell + auth | login/out; `authChecked`-gated ProtectedRoute; loop-safe 401 interceptor |
| 12 | admin dashboard + list | stats + table + delete |
| 13 | admin mosque form | create/edit incl. image + **Google Maps location picker** + validation |
| 14 | admin gallery | upload/delete gallery with aligned captions |
| 15 | hardening + docs | all green, apps run together (HTTPS for geolocation in prod), docs complete |

---

## 15. Dependencies Between Phases

```
1 ─▶ 2 ─▶ 3 ─▶ 4
          │
          ├─▶ 5 ─▶ 6        (6 also modifies mosque.service delete → gallery cascade)
          │        │
          └────────┴─▶ 7        (backend complete after 7)

Backend endpoints gate the frontends:
  8 ─▶ 9 ─▶ 10        (user-frontend; 9 needs Phase 3, 10 needs Phase 4)
  11 ─▶ 12 ─▶ 13 ─▶ 14 (admin-frontend; 11 needs Phase 2, 12 needs Phases 5/7,
                        13 needs Phase 5, 14 needs Phase 6)
  15 needs all prior phases.
```

- **Hard dependency:** every frontend data feature requires its backend endpoint to exist first. Frontends can be scaffolded (Phases 8/11) in parallel with late backend phases, but page work (9/10/12/13/14) must follow the matching backend phase.
- **Phase 5 → Phase 6 note:** the mosque-delete **gallery cascade** is intentionally implemented in Phase 6 (not Phase 5) because it depends on the `Gallery` model, which is created in Phase 6. Phase 5's delete only handles the mosque doc + its main image.

**Safe initial parallel start (immediately after plan approval)** — three tracks begin at once (§17):

```
Track A (Backend)        →  Phase 1 (Backend foundation)
Track B (User Frontend)  →  Phase 8 (User-frontend foundation only — no backend dependency)
Track C (Admin Frontend) →  Phase 11 foundation work that does NOT need the live backend:
                            app structure, routing, providers, styling, form/loginSchema setup,
                            mocked auth contracts (MSW). Live admin-auth integration waits for Backend Phase 2.
```

**Backend dependency gates** (frontend page work may be built against MSW mocks earlier, but must not be claimed end-to-end complete until the gate is met and integration tests pass):

```
User  Phase 9   requires  Backend Phase 3
User  Phase 10  requires  Backend Phase 4
Admin Phase 11  live auth integration  requires  Backend Phase 2
Admin Phase 12  requires  Backend Phases 5 and 7
Admin Phase 13  requires  Backend Phase 5
Admin Phase 14  requires  Backend Phase 6
```

- **Parallelization:** Track B (user-frontend, Phases 8–10) and Track C (admin-frontend, Phases 11–14) proceed in parallel with each other and with the backend track, gated only by the table above. Mocks used while waiting **must match the frozen API contract** (§18).

---

## 16. Risks, Unclear Requirements, Missing Decisions, Recommendations

### 16.1 Contradictions in the requirements document (flagged, resolved by CONSTRAINTS)
- **C1 — Database host.** Requirements say **MongoDB Atlas**; the task mandates the **local Docker MongoDB** (`mongodb://localhost:27017/mosque_directory`) and "Do not use Atlas". **Resolution:** local Docker for development. Atlas (or any hosted Mongo) is a *future production* decision, not part of this plan.
- **C2 — CSS framework.** Requirements say "Bootstrap/Tailwind". Stack mandates **Tailwind CSS**. **Resolution:** Tailwind v4.
- **C3 — Maps.** Requirements name "Google Maps API" (billable, needs a key). **Resolution:** per approval, **Google Maps** is used for map display, admin location selection, and directions. This requires a Google Maps JavaScript API key + billing account (see D4). Leaflet/OpenStreetMap is **NOT** used unless explicitly approved later.

### 16.2 Weak/incomplete requirements (flagged, addressed)
- **W1 — Missing admin endpoints.** The API list omits **logout**, a **session-check (`me`)**, and a **dashboard stats** endpoint, yet the features require them. **Added** to the plan (§6.2).
- **W2 — Gallery deletion needs `publicId`.** Requirements list gallery as `image, caption` only; without Cloudinary `publicId` images can't be deleted. **Added** `publicId` (§5.3).
- **W3 — Cascade + remote-delete consistency.** Deleting a mosque must also delete gallery docs and all Cloudinary images. Cloudinary calls can fail. **Plan:** explicit cascade in the service (gallery portion implemented in **Phase 6** after the Gallery model exists), delete DB doc(s) first, best-effort remote delete with logging, DB stays consistent; failure-safe ordering defined in §8.1/§8.2.
- **W4 — Prayer timings format.** Stored as strings; Jumuah is often "After Zuhr". **Plan:** free-form strings sent as a JSON field (§8.4), light format hints in the UI (no rigid time validation).
- **W5 — Multipart serialization ambiguity.** Requirements don't specify how booleans/numbers/nested objects/captions travel over `multipart/form-data`. **Plan:** the explicit contract in **§8.4** pins `hasMadrasa` (`"true"/"false"`), lat/lng coercion, `prayerTimings` as a JSON string, `image`/`images` field names, and index-aligned `captions`.

### 16.3 Decisions Required (need a human answer)
- **D1 — Shared types strategy.** Duplicate lightweight TS types per frontend (simplest, minor drift risk) **vs** a shared `packages/shared-types` **vs** generate from an OpenAPI spec. **Recommendation:** duplicate per app now (contract documented in the plan); revisit only if drift bites.
- **D2 — Dev ports & origins.** Confirm backend `5000`, user `5173`, admin `5174` so CORS whitelist + cookie `SameSite` are set correctly. **Recommendation:** accept as listed.
- **D3 — bcrypt vs bcryptjs.** Native `bcrypt` can be painful on Windows. **Recommendation:** `bcryptjs` (pure JS).
- **D4 — Google Maps API key (Google Maps is approved; the key is still required).** Map display, admin location selection, and directions use the **Google Maps JavaScript API** via `@vis.gl/react-google-maps`. This is **not** optional under current approval (no Leaflet fallback unless explicitly approved later). **Action required:** provide a Google Maps API key with **billing enabled** and the **Maps JavaScript API** turned on; set it as `VITE_GOOGLE_MAPS_API_KEY` in both frontends and **restrict it by HTTP referrer** for production. **Open sub-decision:** confirm whether directions should be an external Google Maps link (no extra cost, recommended) or an embedded Directions render (more setup/quota).
- **D5 — Search implementation.** Case-insensitive regex (simple, fine at this scale) **vs** Mongo `text` index (better ranking, more setup). **Recommendation:** regex now.
- **D6 — `/api/mosques` vs `/api/mosques/search`.** The requirements have both. **Recommendation:** keep `/mosques` as the filter/paginate list and treat `/search` as an alias that maps to the same handler with `q`; register both **before** `/:id`. Confirm you want both retained.
- **D7 — Seed re-run behavior (single-admin enforced either way).** If an admin already exists, should re-seeding **skip** (safe) or **update the existing admin's credentials in place** from env? Either way the seed **never creates a second admin** (enforced by `countDocuments`), and a changed `ADMIN_EMAIL` updates or leaves the existing admin rather than adding one. **Recommendation:** skip by default; provide an explicit `--force` flag that updates the existing admin in place. **Sub-decision:** may `--force` also change the existing admin's email?
- **D8 — CSRF.** Cookie auth + `SameSite` + admin-only mutations is reasonable for a single-admin tool. Add a CSRF token as well? **Recommendation:** rely on `SameSite=Lax/Strict` + CORS whitelist for now; add CSRF only if the admin app is served cross-site from the API.
- **D9 — Upload limits.** Confirm max file size (proposed 5 MB) and max gallery images per upload (proposed 10). **Recommendation:** accept proposals.
- **D10 — E2E tests.** Include Playwright happy-path E2E, or stop at integration + component tests? **Recommendation:** optional/bonus in Phase 15.
- **D11 — Pagination defaults.** Confirm list `limit` default 12 (max 50) and nearby `maxDistance` default 10 km. **Recommendation:** accept proposals.
- **D12 — "Latest added" count on Home.** How many latest mosques on the Home page (proposed 6–8)? **Recommendation:** 8.
- **D13 — Mosque main image: mandatory or optional?** Is the mosque **main image required** on create, or is it **optional** with a **placeholder** shown when absent? This affects the create Zod schema (required file vs optional), the `image` field nullability (§5.2), and both UIs. **Recommendation:** make it **optional** with a neutral placeholder (a directory shouldn't block adding a mosque just because a photo isn't ready); enforce a required image later only if the client wants it.
- **D14 — Gallery caption model for multi-file uploads.** Two options: **(a) aligned arrays** — accept multiple `images` plus a positional `captions` JSON array (`captions[i]` ↔ `images[i]`), or **(b) one image per request** (single file + single caption; the UI loops). The plan currently specifies **(a)** in §8.4. **Recommendation:** keep **(a)** aligned arrays (fewer round-trips, matches the multi-upload UI); switch to (b) only if positional alignment proves fragile in the admin UX.

### 16.4 General risks
- **R1 — Coordinate order bugs.** `[lng, lat]` vs `[lat, lng]` is the top geo pitfall. **Mitigation:** single conversion point in `mosque.service.ts`, explicit tests (Phase 4) that a swapped input fails.
- **R2 — Cookie/CORS misconfig across two origins.** Two frontends + credentialed cookies are easy to get wrong. **Mitigation:** exact origin whitelist, `credentials: true`, `withCredentials`, correct `SameSite`; verified in Phases 2 & 11.
- **R3 — Cloudinary orphans.** Failed remote deletes can orphan images, and a failed DB write after an upload can orphan the new image. **Mitigation:** failure-safe ordering (§8.1/§8.2) — never delete the old asset until the new one is persisted, and roll back (destroy) freshly uploaded assets if persistence fails; cascade deletes remove DB docs first and are best-effort + logged so the DB stays consistent; optional future orphan-cleanup script (out of scope).
- **R4 — Route shadowing.** `/:id` capturing `/search` and `/nearby`. **Mitigation:** enforced ordering + a route-order test (Phase 3).
- **R5 — Scope creep toward enterprise patterns.** **Mitigation:** the plan explicitly forbids repository layers, microservices, and event buses; keep services thin over Mongoose.
- **R6 — Auth redirect loops.** A naive 401 interceptor + `ProtectedRoute` can loop between `/login` and the session probe, or flash the login page before `/me` resolves. **Mitigation:** `authChecked` gate before any redirect; 401 interceptor ignores `/admin/me` and `/admin/login` and never redirects while on `/login` (§7.6, Phase 11).
- **R7 — Geolocation blocked in production.** The browser Geolocation API requires a secure context; a non-HTTPS production deploy silently breaks Nearby. **Mitigation:** HTTPS required for `user-frontend` in production (§9.3, §11.3, Phase 15); the frontend shows an HTTPS-required message on insecure contexts.
- **R8 — Parallel chats editing the same file.** Multiple Claude Code chats working at once could edit the same file and clobber each other. **Mitigation:** strict per-track writable scopes (§17), phase-level file declarations, separate Git worktrees (§20), and the conflict-prevention rules (§19). Cross-track needs are reported, not implemented by the wrong track.

### 16.5 Recommended Approval Bundle (Decisions D1–D14)

The repository owner must **accept or change** this bundle before implementation begins. These are the plan's existing recommendations, gathered for a single approval decision — nothing here is silently decided.

```
D1: duplicate lightweight frontend types initially
D2: ports 5000 / 5173 / 5174
D3: bcryptjs
D4: Google Maps with external directions link
D5: escaped case-insensitive regex search
D6: retain both list and search routes
D7: seed skips by default; --force updates existing admin
D8: SameSite + CORS initially, no extra CSRF token
D9: 5 MB per image, maximum 10 gallery images per request
D10: Playwright optional in Phase 15
D11: list limit 12 / max 50, nearby default 10 km
D12: latest-added count 8
D13: main image optional with placeholder
D14: aligned captions array
```

Full rationale for each item is in §16.3. Approving "the bundle as recommended" accepts all fourteen; the owner may override any individual line.

---

## 17. Parallel Development Strategy

Backend, user frontend, and admin frontend are developed as **independent tracks** so that separate Claude Code chats (or people) can work simultaneously without touching each other's files.

### 17.1 Tracks and writable scopes

```
Track A — Backend
  Owner:          Backend Claude chat
  Writable scope: backend/
  Phases:         1–7

Track B — User Frontend
  Owner:          User Frontend Claude chat
  Writable scope: user-frontend/
  Phases:         8–10

Track C — Admin Frontend
  Owner:          Admin Frontend Claude chat
  Writable scope: admin-frontend/
  Phases:         11–14

Track D — Integration (coordination)
  Owner:          one designated integration chat/person
  Writable scope: - PLAN.md
                  - root README / root configuration
                  - shared API-contract documentation (§18)
                  - cross-application integration fixes
  Phases:         15 + ongoing coordination
```

### 17.2 Track rules

- Each Claude chat edits **only its assigned folder**.
- **No two chats may edit the same file simultaneously.**
- Backend chat must not edit either frontend.
- User-frontend chat must not edit `backend/` or `admin-frontend/`.
- Admin-frontend chat must not edit `backend/` or `user-frontend/`.
- Only the **integration owner** may edit root-level shared files (`PLAN.md`, root README/config, shared contract docs).
- Any required **cross-track change is reported** (to the integration owner) instead of being implemented directly by the wrong track.
- Every track **reports the files it changed and the tests it ran after each phase**.
- **No track may silently change an agreed API contract.** A contract change is proposed to the integration owner.
- **API-contract changes require integration-owner review** before dependent frontend work continues (§18).

### 17.3 Safe initial parallel start (immediately after approval)

```
Track A:  Phase 1  — Backend foundation
Track B:  Phase 8  — User-frontend foundation ONLY (no backend dependency)
Track C:  Phase 11 foundation work that does NOT require the live backend —
          app structure, routing, providers, styling, form/loginSchema setup,
          and mocked auth contracts (MSW)
```

The **admin authentication integration itself depends on the Phase 2 backend auth contract** — the admin shell can be built first, but live login/`/me`/logout must wait for Backend Phase 2.

### 17.4 Backend dependency gates

```
User  Phase 9   requires  Backend Phase 3
User  Phase 10  requires  Backend Phase 4
Admin Phase 11  live auth integration  requires  Backend Phase 2
Admin Phase 12  requires  Backend Phases 5 and 7
Admin Phase 13  requires  Backend Phase 5
Admin Phase 14  requires  Backend Phase 6
```

Frontend chats may build mocked UI/components earlier, but they **must not claim end-to-end completion** until the required backend endpoint exists and integration tests pass. Mocks must match the frozen contract (§18).

---

## 18. API Contract Freeze Checkpoints

After each contract-producing backend phase, the integration owner records and **freezes** the contract. Frontends consume the frozen contract rather than inventing their own response shapes; MSW mocks must mirror it.

```
After Backend Phase 2:  Freeze auth endpoints, cookie behavior, and admin response types.
After Backend Phase 3:  Freeze public mosque list / search / details response contracts.
After Backend Phase 4:  Freeze nearby request and distance-response contract.
After Backend Phase 5:  Freeze admin mosque multipart create / update / delete contract.
After Backend Phase 6:  Freeze gallery upload / delete / read contract.
After Backend Phase 7:  Freeze dashboard stats contract.
```

**Each checkpoint records, per endpoint:**

- route
- HTTP method
- request parameters / body / FormData (multipart shape per §8.4 where applicable)
- success response
- error response
- authentication requirement
- the TypeScript response shape the frontends consume

These frozen contracts are shared documentation (owned by Track D). A change to a frozen contract is not made silently by any track — it goes through integration-owner review, and dependent frontend work pauses until the change is agreed and re-frozen.

---

## 19. Conflict-Prevention Rules

- **Each phase declares its writable files before implementation** (the phase's **Files** list is that declaration; it stays inside the track's folder).
- **A phase must stop if it needs a file owned by another active track** — it reports the need instead of editing across the boundary.
- **Root-level package/configuration changes belong to the integration owner** (Track D).
- **Shared constants must not be copied between apps** unless duplication is an approved decision (relates to D1).
- **Database model changes must be communicated before frontend contract types are updated** (a model change can move a frozen contract — see §18).
- **A frontend may use MSW mocks while waiting for the backend, but the mocks must match the frozen API contract** (§18).
- **Do not merge large unfinished branches.** Prefer small phase-level integration checkpoints.
- **Prefer small, phase-level integration checkpoints** over big-bang merges; integrate a branch only after its phase tests pass (the repository owner performs the merge).

---

## 20. Recommended Git Worktree Setup (documentation only — do not execute now)

To keep the three tracks physically isolated, the repository owner may create one Git worktree per track so each Claude chat opens only its own working directory:

```bash
git worktree add ../mosque-backend feature/backend
git worktree add ../mosque-user   feature/user-frontend
git worktree add ../mosque-admin  feature/admin-frontend
```

- Each worktree has its **own branch and its own working directory**.
- **Each Claude chat opens only its assigned worktree**, so two chats cannot edit the same working tree at once.
- Branches are **integrated only after their phase tests pass**.
- The **repository owner controls all staging, commits, merges, and pushes** — no track performs Git operations.
- If Git worktrees are not desired, **separate full copies** of the project may be used instead, but **worktrees are preferred** (shared history, lighter weight).

> This section is a recommendation for the repository owner. **These commands are documented, not executed, during this planning task**; no worktree is created here.

---

## Approval Gate

**No implementation work may begin until this plan has been reviewed and explicitly approved.**

- No application code will be created or modified, no packages installed, no database created, no migrations or seeds run, no dev servers started, and no Git operations performed until approval is given.
- **Implementation may start only when all five of these are satisfied:**
  1. the revised plan is **approved**;
  2. **Decisions D1–D14** are **accepted or changed** (the Recommended Approval Bundle, §16.5);
  3. **worktree / folder ownership is assigned** (Tracks A/B/C/D, §17 and §20);
  4. **API-contract ownership is assigned** (the integration owner for §18 freezes);
  5. **each Claude chat receives a phase-specific prompt with a strict writable scope** (its track's folder only, §17/§19).
- On approval, implementation proceeds **strictly phase by phase** (§13), each phase gated by its own acceptance criteria (§14), honoring the dependency order and parallel gates (§15/§17), and reporting files changed + tests run after each phase.

**Until then, the codebase remains untouched.**
