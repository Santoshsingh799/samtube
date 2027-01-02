# SamTube

Hindi + English YouTube video discovery app — search, embedded playback, likes, watch history aur playlists.
Koi login nahi, koi database nahi: tumhara data browser ke `localStorage` me rehta hai.

![status](https://img.shields.io/badge/status-ready-brightgreen)

## Features

- **Real YouTube search** — keyword searches show YouTube results across topics without the discovery feed's education, age, or spam curation; official Data API v3 (agar key hai) ya **key-free public mode** (bina key bhi chalta hai).
- **Dark and light themes** — switch from the top bar; SamTube remembers your choice.
- **Hindi / English / All tabs** — ek tap me sirf Hindi videos (`हिंदी` tab), sirf English, ya dono mixed.
- **Curated discovery modes** — general keyword searches stay close to YouTube results; Bhagwan, audiobook, and trading feeds keep their topic-specific filters.
- **Video duration badges** — video cards show the full duration; live broadcasts are marked LIVE.
- **Sort control** — YouTube relevance (default), `Most viewed`, `Oldest first`, `Newest first`.
- **Search suggestions** — type karte waqt live suggestions.
- **Categories** — Technology, Science, History, Space, AI, Gaming, Music, etc.
- **Special lanes** — ॐ Bhagwan (Mahabharat/Ramayan/Upanishad), 🎧 Audiobooks (human voice only, 2026 tak), 📈 Trading (sirf trading-SIKHNE wali videos — share market, analysis, options; 2026 tak).
- **Custom Sections (permanent)** — Login/Signup (email+password, httpOnly cookie session) → apna filter permanently database me save karo. 9 categories / 200+ topics + keywords, Strict / Balanced / Discovery / Custom modes, drag-and-drop reorder, pin/hide/favorite, duplicate, export/import JSON, independent feeds per section, "Why am I seeing this?" per video.
- **Watch page** — embedded player, related videos, captions preference, description.
- **Likes, watch history, playlists** — sab locally saved, instant.
- **Learning library** — timestamp notes and clip ranges, blocked channels, optional hide-seen feed controls, and pinned searches.
- **Today dashboard** — study timer (15 / 25 / 50 min or custom), daily 20 XP goal, streaks, badges, and quick access to pinned searches.
- **Watch tools** — customizable ambient glow with color, intensity, blur, spread, saturation, brightness, animation, vignette, and full-screen controls; similar-song search shortcuts; WebM screen recording with shared-tab audio and optional microphone (browser permissions required); and lock-screen media controls where supported.
- **Shareable sections** — copy an `ST1:` code from My Sections and import it into another signed-in SamTube account; JSON export/import remains available.
- **Infinite scroll + caching** — server 10 min tak responses cache karta hai (quota friendly).
- **Responsive UI** — desktop sidebar, mobile drawer, skeleton loaders, toasts, empty/error states.
- **Production ready** — `npm run build` ke baad Express hi client serve karta hai.

## Quick start

```bash
cd samtube
npm run setup     # root + client dependencies
npm run dev       # API :5000 + Vite :5173
```

Open **http://localhost:5173**

> Node.js 20+ chahiye.

## Android APK

The Android app is a Capacitor wrapper around the live SamTube service. Build a debug APK with Node.js, JDK 17+, and an Android SDK installed:

```bash
npm run android:apk
```

The installable APK is created at `android/app/build/outputs/apk/debug/app-debug.apk`. Building requires Node.js, JDK 21+, and Android SDK Platform 35. Android may ask you to allow installs from this source. The watch page can open the same video in the phone's browser; for Brave, enable **Settings → Media → Background Play** in Brave and start playback there. The APK's WebView does not inherit Brave's background service, and playback still depends on Brave, Android, and YouTube.

This debug-signed APK is for direct installation/testing, not Play Store publishing. To install it, copy the APK to your Android phone, open it, and approve Android's "Install unknown apps" prompt if shown.

## Deploy a public website

SamTube's frontend, API, and PostgreSQL database can be deployed together on Render:

1. Open the [Render Blueprint deploy link](https://render.com/deploy?repo=https://github.com/Santoshsingh799/samtube) and sign in to Render.
2. Connect the public `Santoshsingh799/samtube` GitHub repository and deploy the Blueprint.
3. Wait for the first build to finish, then open the `.onrender.com` URL shown in the Render dashboard. The Blueprint builds the mobile-responsive website, starts the API, and creates the database.

The app works without a YouTube API key in key-free public mode. Render's free web service may take a little time to wake after inactivity. A public URL does not guarantee a Google listing; Google decides when and whether to index it. Submit the final Render URL in [Google Search Console](https://search.google.com/search-console) to request indexing.

### PostgreSQL + Custom Sections (optional but recommended)

Existing discovery features work **without** a database. Permanent Custom Sections, Login/Signup and per-section feeds need PostgreSQL (local install or hosted, e.g. Render/Supabase):

1. pgAdmin / psql me database banao:
   ```sql
   CREATE DATABASE samtube;
   ```
2. `.env` me apna connection string set karo (password replace karo):
   ```env
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/samtube
   ```
3. Schema + filter registry seed (9 categories, 200+ topics) apply karo:
   ```bash
   node server/migrate.js
   ```
4. Server **restart** karo (env .env start par hi load hota hai), phir `#/login` se account banao → `#/sections` → **Create section**.

Bina DATABASE_URL ke app poora chalta hai; `/api/sections*` aur `/api/auth/signup|login` clear "Database not configured" message dete hain.

### API key (optional)

App **bina key ke bhi kaam karta hai** (public mode). Official quota, zyada reliability aur faster
responses ke liye:

1. [Google Cloud Console](https://console.cloud.google.com/) me project banao.
2. **YouTube Data API v3** enable karo.
3. API key create karo.
4. Root folder ki `.env` file me paste karo:

```env
YOUTUBE_API_KEY=your_key_here
PORT=5000
```

5. Server restart karo — sidebar me **Live YouTube API** dikhega.

Key sirf server par rehti hai, browser tak kabhi nahi jaati. `.env` gitignored hai.

## Scripts

| Command | Kya karta hai |
| --- | --- |
| `npm run setup` | Root + client dependencies install |
| `npm run dev` | API + Vite dev server saath me |
| `npm run server` | Sirf API (`node --watch`) |
| `npm run client` | Sirf Vite dev server |
| `npm run build` | Client production build (`client/dist`) |
| `npm start` | Express se built client + API serve |
| `npm run preview` | Build + start |

Production:

```bash
npm run build
npm start          # http://localhost:5000
```

## Phone installation

SamTube is an installable PWA. Open the HTTPS website on your phone, then use **Install SamTube** in the sidebar or the browser menu. On iPhone, use **Share → Add to Home Screen** in Safari. The offline service worker caches only the app shell and static assets; API responses, account data, and video content are not cached.

The video player provides best-effort lock-screen metadata and play/pause/seek controls where the browser supports Media Session. On Android, the APK's watch-page help can open the current SamTube video in the default browser. To use Brave's background playback, select Brave when prompted (or make it the default browser), enable **Settings → Media → Background Play**, and start the video in Brave before locking the screen. A web app or APK cannot guarantee background audio.

The player also includes a sleep timer with 15-90 minute presets. Browsers may throttle timers while the app is in the background, so the pause can be delayed.

## Project structure

```
samtube/
├─ server/
│  ├─ index.js        # Express routes, static client, error handling, auth/sections wiring
│  ├─ db.js           # pg Pool (DATABASE_URL), graceful when not configured
│  ├─ migrate.js      # idempotent migration runner (server/migrations/*.sql)
│  ├─ migrations/     # 001_schema.sql, 002_seed_filters.sql (filter registry)
│  ├─ auth.js         # scrypt password hashing, sessions, requireAuth
│  ├─ authRoutes.js   # /api/auth signup/login/logout/me
│  ├─ sections.js     # /api/sections CRUD, reorder, duplicate, export/import, feeds
│  ├─ filterEngine.js # topic/keyword matching, scoring, Strict/Balanced/Discovery/Custom modes
│  ├─ filterEngine.test.js
│  ├─ youtube.js      # Data API v3 + key-free public provider, normalization
│  ├─ youtubeDuration.test.js
│  └─ cache.js        # TTL cache + in-flight de-duplication
├─ client/
│  ├─ src/
│  │  ├─ components/  # Topbar, Sidebar, Home, Watch, Library, Playlists, About…
│  │  ├─ lib/         # api, store (localStorage), router, formatting, video cache
│  │  ├─ App.jsx      # hash router + layout
│  │  └─ style.css    # design tokens + responsive styles
│  └─ vite.config.js  # /api proxy → :5000
├─ .env.example
└─ package.json
```

## API

| Route | Description |
| --- | --- |
| `GET /api/health` | Status + current mode (`live` / `public`) |
| `GET /api/videos?q=&language=hi\|en&category=&pageToken=&limit=` | Search results + `nextPageToken` |
| `GET /api/video/:id` | Video details |
| `GET /api/related/:id?title=&channel=&language=` | Related videos |
| `GET /api/suggest?q=&language=` | Search suggestions |

## Notes

- Public mode YouTube ke web frontend se data leta hai. Ye unofficial hai aur kabhi bhi break ho sakta hai —
  long-term/production ke liye API key use karo.
- Server responses 10 minute cache hote hain, isliye repeated searches quota nahi khaate.
- Embedded player sirf wahi videos chalata hai jinke owner ne embedding allow ki ho.
- Captions tabhi dikhte hain jab video me requested language ki caption track ho.
- History/likes/playlists browser-specific hain — doosre browser ya incognito me nahi dikhenge.
- Home recommendations derive from recent watch history and liked-video titles/channels in this browser. Only the resulting search keywords are sent with the search request; raw history stays local. With no history or likes, the regular discovery feed remains.
- Notes, clips, blocked channels, seen-video state, pinned searches, and study progress are also stored in this browser. Screen recording requires a supported browser on HTTPS or localhost; the browser asks which screen/tab to share, and tab audio depends on the browser's sharing option.
- Ambient settings are saved in this browser and can be changed from the video player. Live frame colors on `https://samtube-kws1.onrender.com` require the supplied Ambilight bridge extension: run `npm ci --engine-strict=false` and `npm run build:chromium` in its folder, load its `dist` folder unpacked in Chrome, and allow access to `youtube-nocookie.com`. The bridge also supports localhost development. Without the bridge, Ambient falls back to thumbnail colors. It never requests screen-sharing permission.
- Screen-off playback is controlled by YouTube and the phone/browser. SamTube cannot override those restrictions. Brave for Android offers **Settings → Media → Background Play**; use the watch-page browser button in the APK, then start playback in Brave. Device and service behavior can still vary.
