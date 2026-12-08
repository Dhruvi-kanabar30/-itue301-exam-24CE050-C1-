# SwiftParcel — Courier Booking & Tracking System

A full-stack MERN application for booking, tracking, and managing courier parcels with JWT authentication, role-based access control, `node-cache` hub caching, and asynchronous `EventEmitter` notifications.

---

## Project Structure

```text
/
├── backend/
│   ├── config/
│   │   ├── cache.js                 # Shared node-cache instance (60s TTL)
│   │   └── db.js                    # MongoDB connection helper
│   ├── controllers/
│   │   ├── authController.js        # Register & login with bcrypt + JWT
│   │   ├── hubController.js         # Hub listing (cached) & updates (cache invalidation)
│   │   └── parcelController.js      # Booking, listing, cancellation & status transitions
│   ├── events/
│   │   └── parcelEvents.js          # Custom EventEmitter singleton
│   ├── listeners/
│   │   └── notificationListener.js  # Async 2s simulated SMS/email notification listener
│   ├── middleware/
│   │   ├── authGuard.js             # JWT Bearer verification
│   │   ├── authorize.js             # Role-based access control
│   │   ├── errorHandler.js          # 404 + global error handler (no stack traces)
│   │   ├── requestLogger.js         # Global HTTP method/path/status/time logger
│   │   └── validateParcel.js        # Request payload validation before DB ops
│   ├── models/
│   │   ├── Customer.js
│   │   ├── Hub.js
│   │   └── Parcel.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── hubRoutes.js
│   │   └── parcelRoutes.js
│   ├── .env.example
│   ├── package.json
│   ├── seed.js                      # Seeds 4 hubs (1 non-operational) + demo accounts
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/axiosClient.js
│   │   ├── components/
│   │   │   ├── NavBar.jsx
│   │   │   ├── ParcelCard.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── AgentPanel.jsx       # Lazy-loaded with React.lazy & Suspense
│   │   │   ├── BookParcelPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── MyParcelsPage.jsx
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── postman_collection.json
└── README.md
```

---

## Installation & Startup

### 1. MongoDB Configuration
Ensure MongoDB is running locally (e.g., `mongodb://127.0.0.1:27017/swiftparcel`) or use a MongoDB Atlas connection string.

### 2. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGO_URI, JWT_SECRET, and PORT=5000
npm run seed
npm run dev
```

Demo accounts created by `npm run seed`:
- **Agent**: `agent@swiftparcel.com` / `Password123`
- **Customer**: `customer@swiftparcel.com` / `Password123`

### 3. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000/api/v1
npm run dev
```

---

## API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register customer (always forces `role: "customer"`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate and return 1-hour JWT |
| `GET` | `/api/v1/hubs` | Public | List hubs (`node-cache` 60s TTL, `X-Cache: MISS/HIT`) |
| `PATCH` | `/api/v1/hubs/:id` | Agent / Admin | Update hub & invalidate `hubs:all` cache |
| `POST` | `/api/v1/parcels` | Authenticated | Book parcel, compute charge server-side, emit `parcel-booked` |
| `GET` | `/api/v1/parcels/my` | Authenticated | List logged-in user's parcels (newest first, populated hub) |
| `GET` | `/api/v1/parcels` | Agent / Admin | List all parcels for agent operations |
| `PATCH` | `/api/v1/parcels/:id/cancel` | Owner / Admin | Cancel parcel only if status is `booked` |
| `PATCH` | `/api/v1/parcels/:id/status` | Agent / Admin | Forward-only status transition (`booked -> in-transit -> out-for-delivery -> delivered`) |

---

## Richardson Maturity Model (RMM)

**Level: Level 2 (Resources + HTTP Verbs + Status Codes)**
The API exposes resource-oriented URIs (`/api/v1/hubs`, `/api/v1/parcels`) and uses proper HTTP verbs (`GET`, `POST`, `PATCH`) with semantic status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`). It does not include HATEOAS hypermedia links in responses, so it sits at Level 2 rather than Level 3.

---

## Bundle Size Measurement (Before vs. After Lazy Loading)

### How to Measure
1. **Before lazy loading** (temporarily replace `lazy(() => import('./pages/AgentPanel'))` with a static import `import AgentPanel from './pages/AgentPanel'` in `frontend/src/App.jsx`):
   ```bash
   cd frontend
   npm run build
   ```
   Record the main JS bundle size printed by Vite in `dist/assets/index-*.js`.
2. **After lazy loading** (restore `React.lazy(() => import('./pages/AgentPanel'))` in `frontend/src/App.jsx`):
   ```bash
   cd frontend
   npm run build
   ```
   Record the reduced main bundle size and the separate `AgentPanel-*.js` chunk size.
3. **Slow 3G & Chunk Evidence**:
   - Open Chrome DevTools → **Network** tab → set throttling to **Slow 3G**.
   - Log in as an agent and click **Agent Panel**; capture the Network waterfall showing `AgentPanel-*.js` being fetched on demand.

| Build Configuration | Main Bundle (`index-*.js`) | Lazy Chunk (`AgentPanel-*.js`) | Notes |
| :--- | :--- | :--- | :--- |
| Before `React.lazy` (static import) | _[Measure & enter kB]_ | N/A | Single combined bundle |
| After `React.lazy` + `Suspense` | _[Measure & enter kB]_ | _[Measure & enter kB]_ | `AgentPanel` split into separate chunk |

---

## Cache MISS / HIT Measurement Table

### How to Measure
Run `curl -i http://localhost:5000/api/v1/hubs` (or use Postman / PowerShell `Measure-Command`) before and after cache warm-up, and after `PATCH /api/v1/hubs/:id`:

```bash
# Request 1 (MISS)
curl -s -D - -o /dev/null -w "Time: %{time_total}s\n" http://localhost:5000/api/v1/hubs
# Request 2 & 3 (HIT)
curl -s -D - -o /dev/null -w "Time: %{time_total}s\n" http://localhost:5000/api/v1/hubs
```

| Trial | Request 1 (`X-Cache: MISS`) | Request 2 (`X-Cache: HIT`) | Request 3 (`X-Cache: HIT`) |
| :--- | :--- | :--- | :--- |
| Trial 1 | _[ms]_ | _[ms]_ | _[ms]_ |
| Trial 2 | _[ms]_ | _[ms]_ | _[ms]_ |
| Trial 3 | _[ms]_ | _[ms]_ | _[ms]_ |
| **Average** | _[ms]_ | _[ms]_ | _[ms]_ |

---

## Horizontal Scaling Analysis (3 Instances)

In-memory `node-cache` and in-process `EventEmitter` are local to a single Node.js process, so running three backend instances behind a load balancer causes cache inconsistency and missed events. When Instance A invalidates `hubs:all` on a `PATCH /api/v1/hubs/:id`, Instances B and C continue serving stale hub data until their 60-second TTL expires, and an event emitted on Instance A is invisible to listeners on Instances B and C (or duplicated if a job runs per-process). To scale horizontally, replace `node-cache` with a centralized **Redis** cache so all instances share and invalidate the same keyspace, and replace `EventEmitter` with a durable **message broker** (such as **RabbitMQ**, **Redis Streams/PubSub**, or **Kafka**) processed by dedicated worker consumers.

---

## Screenshot / Practical Report Checklist

- [ ] `POST /api/v1/auth/register` ignoring client-supplied `role: "agent"` and returning `role: "customer"`
- [ ] `POST /api/v1/auth/login` returning JWT token + user object without password hash
- [ ] `GET /api/v1/hubs` first call showing `X-Cache: MISS`, second call showing `X-Cache: HIT`
- [ ] `PATCH /api/v1/hubs/:id` invalidating cache, followed by `GET /api/v1/hubs` showing `X-Cache: MISS`
- [ ] `POST /api/v1/parcels` rejecting non-operational hub (`400`) and returning server-calculated charge
- [ ] Server console showing `[HTTP] POST /api/v1/parcels | 201` logged **before** `[NOTIFY] done` (2s async delay)
- [ ] `PATCH /api/v1/parcels/:id/cancel` succeeding on `booked` and failing on `in-transit`
- [ ] `PATCH /api/v1/parcels/:id/status` enforcing forward-only transitions and rejecting skipped/backward transitions
- [ ] Frontend `/book` live estimated charge calculation and tracking ID confirmation
- [ ] Frontend `/my-parcels` client-side status filter and in-place cancellation
- [ ] Chrome DevTools Network tab (Slow 3G) showing separate `AgentPanel` chunk loaded via `React.lazy`
