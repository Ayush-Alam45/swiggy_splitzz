# Swiggy Splitz (by Team Zestack)

> **Food for Thought 2.0** — Production-grade full-stack prototype turning "₹0 abandoned orders" into verified campus split orders.

Students often abandon a dish (e.g., ₹120 Chicken Dum Biryani) when it exceeds their remaining budget (e.g., ₹50–₹60). **Swiggy Splitz** matches verified students from the same hostel/campus gate, locks both shares upfront via UPI, places **one restaurant order** with **one rider** and **one campus drop**, and hands over each student's portion with **dual OTP verification** — adding **₹0 extra delivery cost**.

---

## Architecture

- **Frontend (`client/`):** React + Vite + Tailwind CSS (mobile-first + desktop dashboard) with Swiggy branding (`#FC8019`, `#282C3F`, `#FFF8F2`, `#1BA672`).
- **Backend (`server/`):** Node.js + Express.js REST API + **Server-Sent Events (SSE)** (`GET /api/events`) for real-time updates across personas.
- **Database:** MongoDB via **Mongoose** (`User`, `Dish`, `SplitRequest`, `Match`, `Payment`, `Order`, `McpLog`). Automatically falls back to an in-memory Mongo-compatible store if MongoDB is unreachable locally.
- **Cache / Locks / Idempotency:** Redis via **`ioredis`**:
  - `split:lock:{requestId}` — 10-minute active split TTL lock (`SET NX EX 600`)
  - `joiner:lock:{studentId}` — prevents double-matching a student across two active requests
  - `match:geo:{dishId}:{pickupPoint}` — sorted-set (`ZADD`) proximity ranking cache
  - `idem:pay:{requestId}:{role}:v{n}` & `idem:order:{requestId}` — idempotency guards
  - `otp:{orderId}:{role}` — OTP expiry & verification state
  - `grace:{orderId}` — 5-minute late-collection grace timer
  - `mcp:logs` — capped Redis ring buffer mirrored to MongoDB
  - Automatically falls back to a Redis-compatible in-memory adapter if Redis is not running locally.
- **Swiggy MCP Service Layer (`server/services/mcpService.js`):**
  Logs structured trace events (tool name, input payload, output, latency, status) visible live in the **MCP & Redis Activity** slide-over drawer:
  1. `mcp.food.searchDishes`
  2. `mcp.groupCart.consolidateAndSplitFees`
  3. `mcp.upi.getPaymentOptions`
  4. `mcp.upi.checkPaymentStatus`
  5. `mcp.order.confirmOrderIdempotent`
  6. `mcp.delivery.assignSingleDropAndOTP`

---

## Quick Start

### Option A — Instant Local Run (Zero Docker Required)
```bash
npm run install:all
npm run dev
```
- **Web App:** http://localhost:5173
- **API Server:** http://localhost:5000/api/health

> If MongoDB (`27017`) or Redis (`6379`) are not running, the server logs a clear warning and switches smoothly to built-in Mongo/Redis-compatible adapters so every flow works immediately.

### Option B — Full Stack with Docker Compose (MongoDB + Redis)
```bash
cp .env.example server/.env
docker compose up -d
npm run install:all
npm run seed
npm run dev
```

---

## Strict State Machine

```
POSTED → MATCH_SUGGESTED → BOOKER_ACCEPTED → PAYMENT_PENDING
  → BOTH_PAID_LOCKED → ORDER_PLACED → OUT_FOR_DELIVERY → COMPLETED
```

Failure & timeout paths:
- If either upfront UPI payment fails (or lock expires) → **`PAYMENT_FAILED_REFUNDED`** (auto-refunds any captured payment, releases Redis joiner lock, allows safe retry or finding a new partner).
- Retrying order confirmation reuses `idem:order:{requestId}` and deduplicates cleanly.

---

## 2–3 Minute Competition Demo Walkthrough Script

Use the top **Role / Persona Switcher** to record the entire end-to-end journey smoothly in one take:

1. **Screen A — Booker Posts Split (`Student A • Aarav`)**
   - Keep **Chicken Dum Biryani (₹120)** selected.
   - Click `50/50 Even` (₹60 / ₹60 → **₹76 each** incl. GST & delivery) or slide to `₹50`.
   - Select **Hostel Gate 1**, **Now**, **Same dish**.
   - Click **Find Split Partner** → acquires 10-min Redis lock & logs `mcp.food.searchDishes` + `mcp.groupCart.consolidateAndSplitFees`.

2. **Screen B — AI Smart Matching (`Student A`)**
   - Highlight **Priya Nair (96% Match • Verified Student ID)** vs **Rohan Mehta (82% Match)** with transparent `40% / 30% / 20% / 10%` score bars.
   - Click **Masked Call** to show the `+91 80XXXX4821` privacy bridge & 15s confirmation call.
   - Click **Accept Match** → locks Priya in Redis so she can't be double-matched.

3. **Screen C — Dual Proportional Payment (`Student A` & `Student B`)**
   - Show the exact cost breakdown (`₹120 + ₹12 GST + ₹20 delivery = ₹152`, split `₹76 / ₹76`).
   - *(Optional highlight)* Toggle **Simulate Failure**, click pay on one card → show automatic refund banner & click **Retry Payment Round**.
   - Switch off the toggle, pay both **Student A (GPay)** and **Student B (PhonePe)**.
   - Click **Test Retry Guard** to prove Redis idempotency prevents duplicate orders.

4. **Screen D — Live Order & Dual OTP (`Delivery • Ravi`)**
   - Advance the timeline to **At Pickup Point** (`1 Restaurant Prep • 1 Rider • 1 Hostel Gate Drop`).
   - Switch persona to **Delivery (Ravi)** to verify Student A (`4821`) & Student B (`7390`) OTPs — OR click **Demo: Skip 5m** to demonstrate the **Grace Period solo collection** with audit log.

5. **Screen E — Swiggy Ops Dashboard (`Swiggy Ops`)**
   - Show updated KPIs (`Abandoned Sessions Converted`, `Match Success Rate`, `Avg. Basket Value Unlocked`, `Extra Delivery Cost: ₹0`, `Late Collection Rate`) and the conversion funnel.
   - Click **Trace** on the new order to open the filtered **MCP & Redis Activity** drawer.
   - Click **Reset Demo Data** before your next recording take.

---

## Project Structure

```text
swiggy_hackhathon/
├── docker-compose.yml        # MongoDB 7 + Redis 7
├── .env.example              # Environment template
├── package.json              # Root scripts (dev, build, seed, install:all)
├── server/
│   ├── config/               # db.js (Mongoose + fallback), redis.js (ioredis + adapter)
│   ├── data/                 # seedData.js, seed.js
│   ├── middleware/           # errorHandler.js
│   ├── models/               # Mongoose schemas
│   ├── routes/               # api.js (REST + SSE /api/events)
│   ├── services/             # store.js, stateMachine.js, events.js, mcpService.js, matchingService.js, splitService.js
│   └── index.js
└── client/
    ├── src/
    │   ├── components/       # Navbar, StepRail, McpDrawer, MaskedCallModal, StatusBadge, DishArt, Toast
    │   ├── lib/              # api.js, format.js
    │   ├── views/            # BookerPostView, MatchingView, PaymentView, LiveOrderView, OpsDashboardView
    │   └── App.jsx
    └── index.html
```
