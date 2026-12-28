# AURELO — Luxury Watch Brand (React + Backend)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?logo=javascript&logoColor=black) ![Node.js](https://img.shields.io/badge/Node.js-API-339933?logo=node.js&logoColor=white) ![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger-88CE02?logo=greensock&logoColor=black)

Scroll-driven luxury watch experience: 96-frame rotation sequence, 192-frame
exploded view, gold-dust particles, GSAP ScrollTrigger pinning (native wheel
scroll, so laptop trackpads/mice scrub the frames correctly).

**Live:** https://aurelo-watch.vercel.app

## Stack
- **Frontend:** React 19 + Vite, GSAP ScrollTrigger
- **Backend:** Node API (`api/index.js`) — Vercel serverless in production,
  Express (`server.js`) for local/self-hosted runs
- **Database:** Postgres when `DATABASE_URL` is set (Neon/Supabase);
  SQLite (`node:sqlite`) locally; `/tmp` SQLite on Vercel without a DB URL
  (demo only — resets, set `DATABASE_URL` for real persistence)

## Features
- Collection from API with search, sort, product modal, stock display
- Cart drawer + checkout (COD / bank transfer), **server-side price
  calculation** (client prices are never trusted), stock decrement,
  order reference, WhatsApp order handoff
- Private-viewing booking with live price summary
- Admin panel (backend login, signed token): orders + bookings with status
  workflow (New → Confirmed → Shipped → Delivered / Cancelled restores stock),
  product CRUD, revenue stats, CSV export
- Rate limiting, input validation, security headers

## Run locally
```bash
npm install
npm run build   # builds React + copies frames/videos into dist/
npm start       # http://localhost:8787 (API + site)
npm run test:api
```
Dev mode: `npm start` in one terminal, `npm run dev` in another.

## Environment (Vercel → Settings → Environment Variables)
See `.env.example`. Before a real launch set:
- `DATABASE_URL` — Postgres connection string (persistent orders/products)
- `ADMIN_USERNAME` — admin username you choose
- `ADMIN_PASSWORD` — strong password you choose (no default; admin login is disabled until set)
- `AUTH_SECRET` — long random string

## Launch checklist
- [x] WhatsApp number set (booking + order handoff)
- [ ] Set `DATABASE_URL` for permanent orders; `ADMIN_PASSWORD`/`AUTH_SECRET` are set on Vercel
- [ ] Replace illustrative stock photos/prices with real products (Admin panel)
- [ ] Connect a payment gateway for card payments (COD/bank work as-is)

Template by CodeWithHaris. Photography is illustrative stock.
