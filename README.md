# Dine3D — Interactive 3D Table Menu, Physics Food Showcase, Cashier Tablet & Smart Billing App

A complete, mobile-first restaurant table-ordering web app built with **React 19, TypeScript, Vite 6, Tailwind CSS v4, Three.js, `cannon-es` physics, `qrcode.react`, `lucide-react`, and Firebase Realtime Database** (with zero-setup local multi-tab sync fallback).

## Features Included
- **8 Procedural 3D Physics Dishes** (`src/three3d/dishes/`):
  1. Classic Crunch Cheeseburger (instanced sesame seeds aligned to dome normals, melted cheddar overhang flaps, lettuce waves)
  2. Wood-Fired Margherita Pizza (blistered sourdough crust, mozzarella pools, curled basil, olive rings on wooden peel)
  3. Hyderabadi Dum Biryani Handi (terracotta handi, instanced saffron rice grains, fried onions, mint, raita katori, rising steam)
  4. Crispy Loaded Masala Fries (28 tilted bent fries in parchment-lined iron cone + glossy dip ramekin)
  5. Smoky Paneer Tikka Platter (dark slate board, dual brushed-steel skewers, tri-color bell peppers, mint chutney, lemon, steam)
  6. Steamed & Crispy Chili Momos (ribbed bamboo steamer basket, tilted woven lid, 6 pleated crescent momos, dip cup, steam)
  7. Thick Chocolate Cold Brew Shake (frosted glass with condensation bump, swirled drink, bobbing ice cubes, whipped spiral, striped straw, fizz bubbles)
  8. Molten Choco Lava Cake (fluted dark sponge, flowing ganache cascade, vanilla bean scoop, melting pool, mint, steam)
- **Real `cannon-es` 3D Physics**: gravity plate-drop assembly, compound rim colliders, drag-to-spin inertia turntable, tap-to-poke spring-damper wobble, **Layers** explode/re-stack toggle, **Garnish** physics spawner (capped at 25 bodies for smooth mobile FPS), optional Web Audio foley toggle.
- **Dual-Mode Real-Time Sync (`src/services/syncService.ts`)**:
  - **DEMO SYNC** (Default, zero setup): Uses `BroadcastChannel` + `localStorage` across browser tabs/windows.
  - **LIVE SYNC**: Automatically activates when Firebase env vars are provided.
- **Buzz & Snooze Customer Alert**: Web Audio synthesized repeating double-chime + vibration + browser notification when Cashier taps **Mark Completed**, with **Snooze 2 Min** (and **Snooze 10s Demo**) floating countdown bar.
- **Smart Billing (Pay After Eating)**:
  - Dynamic exact-amount **UPI QR** (`upi://pay?...`)
  - Printable **80mm Thermal Cash Bill** with change calculator keypad
  - **Auto-Connected Card Terminal** (`/terminal`) via swappable `cardTerminalAdapter.ts`
- **Admin & Printable Table QR Studio** (`/admin`, default PIN `1234`): restaurant details, GST %, UPI ID, snooze timer, menu editor (including optional `.glb` URL slot), and printable Table QR sticker sheet.

## Quick Start (Local / Laptop / Termux)
```bash
npm install
npm run dev
```
Open:
- `/` — Landing & quick launch cards
- `/menu?table=4` — Customer Table 4 menu
- `/cashier` — Cashier & Kitchen tablet
- `/terminal` — Paired simulated EDC card terminal
- `/admin` — Admin settings & Table QR generator (PIN: `1234`)

## Production Build
```bash
npm run build
```

## Deploy to Vercel (via GitHub)
1. Push `dine3d-restaurant/` to a GitHub repo.
2. Import the repo in Vercel (framework preset: **Vite**).
3. `vercel.json` handles SPA rewrites so `/menu?table=4`, `/cashier`, `/terminal`, and `/admin` work on direct reload.
4. (Optional) Add Firebase environment variables from `.env.example` in Vercel Project Settings to enable **LIVE SYNC** across separate phones and tablets.

## Firebase Setup (Optional Multi-Device Live Sync)
1. Create a Firebase project and enable **Realtime Database**.
2. Copy `.env.example` to `.env` and fill in `VITE_FIREBASE_*` values.
3. Deploy `database.rules.json` via Firebase CLI or console before going live.
4. For production payments, replace `SimulatedEdcAdapter` in `src/services/cardTerminalAdapter.ts` with backend-proxied Cloud POS APIs (Pine Labs Cloud, Razorpay POS, Paytm EDC) and add a Payment Gateway webhook (Razorpay / PhonePe PG) for automated UPI confirmation. **Never embed merchant secret keys in frontend code.**
