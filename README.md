# Royal Chess

**Royal Chess** is a full-stack 3D real-time multiplayer chess game built with **React**, **TypeScript**, **Three.js / React Three Fiber**, **Capacitor (Android)**, and a **server-authoritative Django + Channels** backend.

It combines classic 8×8 FIDE chess with **Royale Mode** — a tactical economy variant where both players start with only a King and 4 coins, earn +1 coin per move, recruit pieces from an independent 3-slot shop, and deploy reinforcements directly onto the board.

![Royal Chess Preview](./screen.png)

---

## Core Features

### Game Modes
- **Royale Mode (Ranked & Casual Online + Local Pass & Play)**
  - Start with only your **King** and **4 coins**.
  - Earn **+1 coin per move** (plus capture bounties on the server).
  - Purchase **Pawns (1)**, **Knights (4)**, **Bishops (4)**, **Rooks (5)**, and **Queens (8)** from a live 3-slot shop, or **Reroll** the shop for 1 coin (passes your turn).
  - Deploy pieces onto your back ranks to attack, defend, or block checks.
- **Normal / Classic Mode (Ranked & Casual Online + Local Pass & Play)**
  - Standard 32-piece 8×8 board with full FIDE rules: castling, en passant, promotion, check, checkmate, stalemate, and draw detection.
- **Secret Queen & Blind Mode** *(planned / listed as Coming Soon in online mode selection & Tutorial page)*.

### 3D Rendering & Themes
- Interactive **Three.js / React Three Fiber** 3D scene with smooth move animations, parabolic jumps, legal-move & capture highlights, and coordinate labels (`A–H`, `1–8`).
- **3 Camera Modes** (persisted in Settings): **Default (Locked)** elevated tactical angle, **Free Movement** (`OrbitControls`), and **Top-Down**.
- **Responsive Lighting & Fog**: Scales camera distance and fog near/far range automatically for portrait mobile screens so mobile brightness matches desktop.
- **GLB Theme System** (`frontend/public/themes/`):
  - **Classic** (`classic-code`)
  - **Boxing Championship** (`boxing`)
  - **Roman Empire** (`roman`)
  - **Egyptian Theme** (`egyptian`)
  - Adding a new theme only requires a folder with `theme.json`, board/piece `.glb` files, and a preview thumbnail.

### Competitive Progression & Trophy System
- Separate **CS2-style per-mode ratings** for **Royale Mode** (`royale_rating`) and **Normal Mode** (`normal_rating`).
- **Trophy rules**:
  - Win vs. higher-trophy opponent: **+12 trophies**
  - Win vs. lower/equal-trophy opponent: **+10 trophies**
  - Loss: **-10 trophies** (floored at `0`)
  - Draw: **0 trophies**
- **10-tier Trophy Road** with custom badges (`frontend/public/trophies/`): Bronze, Silver, Gold, Platinum, Ruby, Diamond, Master, Grandmaster, Champion, and Legend.
- **Match Over Modal** displays personal **YOU WIN! / YOU LOST! / MATCH DRAW!**, end reason (Checkmate, Timeout, Resignation, etc.), exact **trophy delta**, total moves, mode, and quick rematch/review actions.

### Social, Shop, Replays & Tutorial
- **Cosmetic Shop (`/shop`)**: Server-authoritative theme purchasing with persistent account coins (`POST /api/auth/themes/purchase/`), rarity borders, category tabs, search, filter, and sort. Equipping themes is done separately in **Settings → Theme**.
- **Profile Page (`/profile`, `/:username`)**: Dual-mode Trophy Road, mode stats, win/loss/draw breakdown, global leaderboards, recent matches, friend search, friend requests, and friends list.
- **3D Match Replay (`/watch/:matchId`)**: Full-screen 3D replay viewer with step/play controls and **both players' shop snapshots** in Royale matches.
- **Settings Page (`/settings`)**: Dynamic profile avatar upload, nickname/identity, 3D theme selector (**Find More** links to Shop), SFX volume controls, camera mode selector, and gameplay toggles with conditional Save/Discard bar.
- **Tutorial Page (`/tutorial`)**: Desktop-only interactive guide covering all four modes, controls, timers, and trophies.

### Offline-First UX & Performance
- **Persistent IndexedDB Cache** (`src/utils/persistentCache.ts`): Versioned stale-while-revalidate (SWR) caching with TTL and corruption recovery for match history, friends list, and shop catalog.
- **Offline Action Queue** (`src/state/offlineQueueStore.ts`): Detects connectivity (`networkStore`), queues safe non-critical actions (`profile_update`, `friend_request`), deduplicates/coalesces updates, retries with exponential backoff, and pauses on `401`. *(Never queues chess moves, purchases, currency deductions, or match results.)*
- **Content-Matched Skeleton Loaders**: Tailored skeletons for Home, Shop, Profile, Settings, and Replay (no blocking skeleton on the Game screen).
- **Android-Style Floating Toasts & Smooth Press Animations**: Non-layout-shifting bottom pill toasts, GPU-friendly `:active` press scaling (`0.96` buttons / `0.98` cards), and full `prefers-reduced-motion` support.
- **Android Packaging (Capacitor)**: Configured with custom launcher icons across `mdpi`–`xxxhdpi` (`com.prajwal.royalechess`).

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Three.js, React Three Fiber, Drei, `chess.js`, `lucide-react` |
| **Mobile** | Capacitor 9 (Android) |
| **Backend** | Django 5.2, Django REST Framework, Django Channels, Daphne (ASGI), `python-chess` |
| **Database** | SQLite (local dev) / PostgreSQL via `dj-database-url` (production) |
| **Real-Time** | WebSockets (game moves, deployments, rerolls, chat, resign, clock sync) |
| **Deployment** | Cloudflare / Vercel (Frontend), Render (Backend) — see [DEPLOYMENT.md](./DEPLOYMENT.md) |

---

## Project Structure

```text
royal-chess/
├── backend/
│   ├── accounts/          # Auth, profiles, dual ratings, friends, theme catalog & purchases
│   ├── gameplay/          # Match models, WebSocket consumers, REST API, server chess engine
│   ├── config/            # Django settings, ASGI/WSGI routing, deployment tests
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── android/           # Capacitor Android project & launcher icons
│   ├── public/
│   │   ├── themes/        # GLB board/piece assets & theme.json manifests
│   │   └── trophies/      # Trophy Road tier badge PNGs
│   ├── src/
│   │   ├── api/           # REST & WebSocket API client
│   │   ├── audio/         # Sound effects engine & settings store
│   │   ├── components/
│   │   │   ├── 3d/        # BoardScene, Chessboard, Lighting, BoardCoordinates, GLBModel
│   │   │   ├── auth/      # AuthModal
│   │   │   ├── game/      # GameScreen
│   │   │   ├── landing/   # LandingPage, PvPModeSelectorModal
│   │   │   ├── multiplayer/ # OnlineModeSelectorModal, MatchmakingModal, MatchChatPanel
│   │   │   ├── profile/   # ProfilePage (Trophy Road, stats, friends, leaderboard)
│   │   │   ├── replay/    # ReplayScreen, MatchReplayModal
│   │   │   ├── settings/  # SettingsPage (Profile, Theme, Audio, Gameplay/Camera)
│   │   │   ├── shop/      # ShopPage (Cosmetic storefront)
│   │   │   ├── tutorial/  # TutorialPage (Desktop-only guide)
│   │   │   └── ui/        # AppHeader, MobileBottomNav, GameHUD, GameOverModal, PageSkeleton, NetworkStatusBanner
│   │   ├── engine/        # Client-side chess.js wrapper
│   │   ├── royal/         # Royale economy config & store
│   │   ├── state/         # authStore, boardStore, gameStore, multiplayerStore, networkStore, offlineQueueStore, appNavigationStore
│   │   └── utils/         # persistentCache (IndexedDB SWR), boardCoordinates, guestSession
│   ├── capacitor.config.ts
│   └── package.json
├── DEPLOYMENT.md
└── README.md
```

---

## API Overview

### Accounts & Shop (`/api/auth/`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/register/` | Register a new player account |
| `POST` | `/api/auth/login/` | Log in and receive DRF auth token |
| `POST` | `/api/auth/logout/` | Log out and revoke token |
| `GET / PATCH` | `/api/auth/profile/` | Fetch or update player profile (nickname, avatar, equipped theme) |
| `GET` | `/api/auth/players/<username>/` | View public player profile |
| `GET` | `/api/auth/leaderboard/` | Ranked leaderboard (supports Royale & Classic) |
| `GET` | `/api/auth/search/` | Search players by username |
| `GET` | `/api/auth/friends/` | List friends and pending requests |
| `POST` | `/api/auth/friends/request/` | Send a friend request |
| `POST` | `/api/auth/friends/<id>/respond/` | Accept or reject a friend request |
| `GET` | `/api/auth/themes/` | Fetch active theme catalog & ownership |
| `POST` | `/api/auth/themes/purchase/` | Atomically purchase a cosmetic theme with coins |

### Gameplay & Matchmaking (`/api/`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/matches/matchmake/` | Join matchmaking queue (`ranked_royale`, `ranked_normal`, `unranked_royale`, `unranked_normal`) |
| `POST` | `/api/matches/<uuid>/cancel/` | Cancel waiting matchmaking search |
| `POST` | `/api/matches/create/` | Create a match |
| `GET` | `/api/matches/history/` | Get completed match history |
| `GET` | `/api/matches/<uuid>/` | Fetch authoritative match state & moves |
| `POST` | `/api/matches/<uuid>/clock/` | Check/update match clock timeout |
| `POST` | `/api/matches/<uuid>/move/` | Submit a chess move (server-validated) |
| `POST` | `/api/matches/<uuid>/deploy/` | Purchase & deploy a Royale unit (server-validated) |
| `POST` | `/api/matches/<uuid>/reroll/` | Reroll the 3-slot Royale shop (-1 coin, passes turn) |
| `POST` | `/api/matches/<uuid>/resign/` | Resign the active match |

---

## Local Development Setup

### Prerequisites
- **Node.js** 18+ and **npm**
- **Python** 3.11+
- *(Optional for Android APK)* **Java JDK 17+** (e.g., JDK 23) and **Android SDK** (`sdk.dir` configured in `frontend/android/local.properties`)

### 1. Backend
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

### 3. Production Build
```powershell
cd frontend
npm run build
```

### 4. Android APK (Capacitor)
```powershell
cd frontend
npm run build
npx cap sync android

cd android
$env:JAVA_HOME = "C:\Program Files\Java\jdk-23"
.\gradlew.bat assembleDebug
```
The generated APK is written to `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Running Tests

```powershell
# Backend tests (trophy calculation, matchmaking, themes, gameplay rules)
cd backend
.\venv\Scripts\python.exe manage.py test

# Frontend type-check & production build
cd frontend
npm run build
```

---

## Security Notes
- **Server-authoritative gameplay & economy**: All moves, piece spawns, shop rerolls, coin deductions, theme purchases, and trophy updates are validated and locked inside database transactions on the backend.
- **No leaked API keys in frontend**: No secret keys, database credentials, or unsafe DOM sinks (`innerHTML` / `dangerouslySetInnerHTML` / `eval`) are present in `frontend/src`.
- **Production settings**: Render deployment enforces `DJANGO_DEBUG=False`, a strong `DJANGO_SECRET_KEY`, HSTS, SSL redirect, and secure cookies.
- **Private match seat tokens**: Each player receives a unique `seat_token` at matchmaking; private tokens are never exposed through `MatchSerializer`.

---

## License
Private / All rights reserved — see repository owner for usage permissions.
