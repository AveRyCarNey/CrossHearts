# 💗 CrossHearts — Nuestro Primer Año

> *"Nuestro primer año, y los que faltan. Feliz aniversario mi amor."*

A personal anniversary web app built to celebrate the first year of a relationship. CrossHearts is a romantic, interactive experience designed for **Emilys & WuLliBer** — featuring a live countdown, photo gallery, guestbook, curated playlist, and a private zone exclusive to Emilys.

---

## ✨ Features

### 🌐 Public View (Guests)
| Feature | Description |
|---|---|
| **Live Countdown** | Counts up days, hours, minutes, and seconds since July 5, 2025 |
| **Photo Gallery** | A masonry grid of shared memories pulled from the database |
| **Guestbook / Notes Wall** | Guests can leave personalized anniversary notes with custom colors, fonts, and stickers |
| **Anniversary Playlist** | YouTube-powered music player with a spinning vinyl disc UI and a floating mini-player |
| **Song Recommendations** | Guests can suggest songs for admin review before they're added to the playlist |

### 💌 Emilys' Private Zone (Password Protected)
| Section | Description |
|---|---|
| **Memory Carousel** | A private, full-screen romantic image carousel with captions |
| **Private Chat** | A real-time messaging channel directly with WuLliBer |
| **Surprise Zone** | Exclusive curated surprises and love notes prepared with love |

### 🛠️ Admin Panel (WuLliBer Only)
| Module | Description |
|---|---|
| **Guestbook Moderation** | Approve or reject pending guest notes before they appear publicly |
| **Gallery Management** | Upload, organize, and toggle visibility of gallery images |
| **Playlist Control** | Add or remove songs from the main playlist; approve guest recommendations |
| **Love Notes** | Create and manage private notes and letters for Emilys |
| **Private Surprises** | Manage the content of Emilys' surprise zone |
| **Dashboard Stats** | Quick overview of pending items, total messages, and gallery count |

---

## 🎨 Tech Stack

| Layer | Technology |
|---|---|
| **Markup** | HTML5 (semantic, single-page multi-view architecture) |
| **Styling** | Vanilla CSS + Tailwind CSS (custom color palette & utilities) |
| **Logic** | Vanilla JavaScript (ES6+, no framework) |
| **Backend** | [Supabase](https://supabase.com/) (PostgreSQL + Row Level Security + RPCs) |
| **Music** | YouTube IFrame Player API |
| **Background** | [@shadergradient/react](https://www.shadergradient.co/) via React 18 (ESM import map) |
| **Fonts** | Google Fonts — Inter, Playfair Display, Great Vibes, Montserrat |

---

## 🗄️ Database Schema (Supabase)

| Table | Purpose |
|---|---|
| `config` | Stores passcodes for `emilys` and `wulliber` roles |
| `guestbook` | Public & private anniversary notes (with card style metadata) |
| `notes` | Love notes and virtual letters created by the admin for Emilys |
| `gallery` | Gallery images — supports carousel and private flags |
| `playlist` | The curated anniversary playlist (YouTube URLs) |
| `playlist_recommendations` | Guest song suggestions pending admin approval |
| `private_surprises` | Exclusive surprise content visible only to Emilys |

All tables use **Row Level Security (RLS)** with server-side RPC functions for admin operations, ensuring passcode verification never happens client-side.

---

## 🚀 Getting Started

CrossHearts is a **zero-build, static web app** — no bundlers, no npm install required.

### 1. Clone / Download

```bash
git clone <your-repo-url>
cd CrossHearts
```

### 2. Configure Supabase

Open `js/supabase.js` and make sure your `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set:

```js
const SUPABASE_URL = "https://<your-project>.supabase.co";
const SUPABASE_ANON_KEY = "<your-anon-key>";
```

### 3. Apply the Database Schema

Run the SQL in `supabase_schema.sql` inside your Supabase project's SQL Editor to create all tables, RLS policies, and RPC functions.

### 4. Serve Locally

Since the app uses ESM imports and the YouTube API, it must be served over HTTP — not opened directly as a file.

```bash
# Using Python
python -m http.server 8080

# Or using Node.js (npx)
npx -y serve .
```

Then open `http://localhost:8080`.

---

## 📁 Project Structure

```
CrossHearts/
├── index.html              # Single-page app shell (all views/tabs)
├── css/
│   └── styles.css          # Custom animations, scrollbars, and global utilities
├── js/
│   ├── app.js              # Core application logic (views, tabs, players, modals)
│   └── supabase.js         # Supabase client + MockQuery fallback for offline dev
├── migrations/             # Any incremental SQL migration files
├── supabase_schema.sql     # Full database schema, RLS policies & RPCs
├── heart.png               # Favicon / ambient heart asset
├── sparkles.png            # Decorative sparkle asset
└── star.png                # Decorative star asset
```

---

## 🔐 Role System

The app has three roles, each unlocked by a passcode entered at runtime:

| Role | Access |
|---|---|
| **Guest** | Public home, gallery, guestbook, playlist |
| **Emilys** | All guest views + private carousel, chat, and surprise zone |
| **WuLliBer (Admin)** | Everything + full admin management panel |

Passcodes are stored and verified securely via Supabase RPC functions (`verify_passcode`) — they are never exposed in client-side code.

---

## 🎵 Music Player

- Powered by the **YouTube IFrame Player API**
- The main player features a **spinning vinyl disc** with album art
- A **floating mini-player** (bottom-right) stays visible across all tabs while music is playing
- Supports play/pause, previous/next track, and a seekable progress bar
- Track data (title, artist, cover) is cached in `localStorage` for instant UI restore on reload

---

## 💅 Design System

The app uses a custom dark-romantic color palette defined in Tailwind's config:

| Token | Hex | Usage |
|---|---|---|
| `neon-pink` / `tw-rose` | `#ee8695` | Primary accent, buttons, highlights |
| `neon-blue` / `tw-steel` | `#4a7a96` | Secondary accent, borders, admin UI |
| `neon-navy` | `#ffffff` (bg) | Page background |
| `neon-cream` | `#292831` | Body text |
| `tw-peach` | `#fbbbad` | Soft decorative accents |

Visual effects include:
- **ShaderGradient** animated WebGL background (waterPlane shader, pink tones)
- **Glassmorphism** cards with `backdrop-blur` and semi-transparent backgrounds
- **Ambient falling hearts** animation layer
- **Neon glow** box-shadows on key UI elements
- Smooth CSS transitions and micro-animations throughout

---

## 📋 Offline / Development Mode

`js/supabase.js` includes a **`MockQuery` class** that mirrors the Supabase client API using `localStorage`. This allows full local development without a live Supabase connection — data persists in the browser across page reloads.

---

## 📄 License

This is a personal project made with love. Not intended for commercial use.

---

*Hecho con 💗 por WuLliBer para Emilys — Julio 2025*
