# Smart Restaurant Ordering & KDS Ecosystem

A real-time restaurant operations platform with role-based interfaces for **Guests**, **Floor Staff**, and the **Kitchen Display System (KDS)**, backed by Node.js, Express, MySQL, Socket.IO, and React (Vite).

## Architecture & Key Features

- **Guest Interface (`GuestView`):**
  - Join or leave a table session (supports direct QR/query links like `/?table=T-01`) and persist session/cart state locally.
  - Browse active deals and filter/search menu items by dish name or category.
  - Manage cart items (`+`, `-`, remove, clear) and submit orders or service requests (`WATER`, `BILL`, `WAITER_CALL`, `CLEANING`, `OTHER`).
  - Live session order tracking with **Subtotal**, **GST (5%)**, and **Grand Total** breakdown.
- **Floor Staff Interface (`StaffView`):**
  - View table statuses, pending order/request counters, and copy table QR links.
  - Approve incoming orders, acknowledge service requests, track **PAID / UNPAID** session settlement with 5% GST calculation, and close sessions.
- **Kitchen Display System (`KdsView`):**
  - Live kitchen tickets with item-level status controls (`PREPARING`, `READY`, `SERVED`), bulk **All Ready** / **All Served** actions, and a toggle to show or hide served orders.
- **Real-Time & Backend Layer:**
  - REST API endpoints and Socket.IO room subscriptions (`join:table`, `join:floor`, `join:kds`) for instant state synchronization across views.

## Project Structure

```text
smart-restaurant-ecosystem/
├── backend/
│   ├── database/
│   │   ├── 01_init.sql
│   │   └── 02_seed_menu.sql
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── sockets/
│   │   └── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   │   ├── GuestView.jsx
│   │   │   ├── StaffView.jsx
│   │   │   └── KdsView.jsx
│   │   ├── App.jsx
│   │   └── socket.js
│   └── package.json
└── README.md
```

## Running Locally

### 1. Database Setup (MySQL)
Run the SQL initialization and seed scripts in `backend/database/` (`01_init.sql` then `02_seed_menu.sql`) and configure your backend environment variables.

### 2. Start Backend (`:4000`)
```powershell
cd backend
npm install
npm run dev
```

### 3. Start Frontend (`:5173`)
```powershell
cd frontend
npm install
npm run dev
```

- **Git Attribution:** Verified local author email (deekshud98@gmail.com) for contribution tracking.
