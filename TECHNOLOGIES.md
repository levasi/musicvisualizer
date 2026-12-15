# Music Visualizer — Technology Stack

A full-stack Next.js application for cinematic, audio-reactive music visualization with user accounts, cloud project sync, video export, and iframe embedding.

---

## Architecture Overview

| Layer | Approach |
|-------|----------|
| **Pattern** | Monolithic full-stack app (single Next.js project) |
| **Routing** | Next.js App Router (`app/`) |
| **API** | Route Handlers under `app/api/` |
| **Rendering** | React Server Components + Client Components (`'use client'`) |
| **Deployment** | Vercel (project linked via `.vercel/`) |

---

## Frontend

### Core framework

| Technology | Version | Role |
|------------|---------|------|
| [Next.js](https://nextjs.org/) | 15.x | App framework, routing, API routes, SSR/CSR |
| [React](https://react.dev/) | 19.x | UI components and state |
| [TypeScript](https://www.typescriptlang.org/) | 5.8.x | Static typing across the codebase |

### Styling

| Technology | Role |
|------------|------|
| [Tailwind CSS](https://tailwindcss.com/) 4.x | Utility-first styling (`@import "tailwindcss"`, `@theme inline`) |
| [shadcn/ui](https://ui.shadcn.com/) 4.x | Accessible UI primitives (Button, Input, Card, Dialog, Select, Slider, etc.) in `components/ui/` |
| [Radix UI](https://www.radix-ui.com/) | Headless primitives via shadcn components |
| [Lucide React](https://lucide.dev/) | Icons |
| PostCSS + `@tailwindcss/postcss` | CSS processing pipeline |
| Custom `globals.css` | Theme tokens (OKLCH), studio preview/sidebar styles |
| Geist | UI font |

The app uses the shadcn/ui **neutral** theme in **light mode**. All studio UI uses shadcn semantic tokens (`background`, `foreground`, `muted`, `border`, `primary`, `destructive`) and components (`Button`, `Card`, `Input`, `Label`, etc.) with no custom color palette.

### 3D visualization engine

| Technology | Role |
|------------|------|
| [Three.js](https://threejs.org/) 0.184 | WebGL renderer, scenes, cameras, shaders |
| Custom `engine/` package | Visual engine, preset scenes, post-processing, effects |

Key engine modules:

- **`VisualEngine`** — main render loop (orthographic camera, RAF-driven updates)
- **`PostProcessingPipeline`** — EffectComposer with bloom, trails, chromatic aberration, vignette, grain
- **`LayerCompositor`** — image/text layer stacking
- **Preset scenes** — cinematic presets (`CinematicPresetScene`, `presetRegistry`)
- **Effects** — `ParticleField`, `AudioRing`, `Starfield`
- **Custom GLSL shaders** — `engine/shaders/` (post-processing and image shaders)

`next.config.ts` transpiles `three` and externalizes `canvas` for server bundles.

### Audio analysis

| Technology | Role |
|------------|------|
| **Web Audio API** | `AudioContext`, `AnalyserNode`, `MediaElementAudioSourceNode` for real-time FFT |
| [essentia.js](https://essentia.upf.edu/) 0.1.3 | Music Information Retrieval (MIR) in a dedicated Web Worker |
| Custom frequency utilities | Band extraction, spectrum smoothing, kick/snare detection |

The `useAudioAnalyzer` hook drives playback and frequency data. The `essentiaAnalyzer.worker.ts` worker computes spectral features (centroid, rolloff, BPM, onset strength, etc.) off the main thread.

### Browser APIs & client storage

| API / Store | Role |
|-------------|------|
| **IndexedDB** | Local project persistence for guests (`features/project/projectStore.ts`) |
| **MediaRecorder** + `canvas.captureStream()` | Video export (WebM/VP9, optional MP4) |
| **`postMessage`** | Parent ↔ iframe communication for embed mode (`useEmbedMessaging`) |
| **`localStorage`** | Last-opened project ID for studio session restore |

### UI structure

```
app/                    # Pages (studio, login, register, embed)
components/
  auth/                 # AuthNav, AuthFormCard
  ui/                   # shadcn/ui components (button, input, card, dialog, …)
  visualizer/           # MusicVisualizer, layers, audio player, project menu
lib/
  hooks/                # Audio, settings, projects, export, embed, fullscreen
  providers/            # AuthProvider, ConfirmDialogProvider
types/                  # Shared TypeScript types
utils/                  # Project files, frequency math, layer helpers
workers/                # essentia.js Web Worker
```

Main routes:

- `/` — Marketing homepage with template gallery
- `/editor` — Studio (editor + visualizer)
- `/login` — Google sign-in (`/register` redirects here)
- `/embed/visualizer` — Embeddable visualizer (iframe)
- `/embed-demo` — Embed integration demo

---

## Backend

### Runtime & API

| Technology | Role |
|------------|------|
| **Next.js Route Handlers** | REST-style JSON API under `app/api/` |
| **Node.js runtime** | Required for native modules (`better-sqlite3`) |

`next.config.ts` marks `better-sqlite3` as a `serverExternalPackage`.

### API endpoints

| Route | Methods | Purpose |
|-------|---------|---------|
| `/api/auth/google` | GET | Start Google OAuth flow |
| `/api/auth/google/callback` | GET | OAuth callback, create session |
| `/api/auth/logout` | POST | Clear session |
| `/api/auth/me` | GET | Current user |
| `/api/projects` | GET, POST | List / create projects |
| `/api/projects/[id]` | GET, PUT, PATCH, DELETE | Read, update, rename, delete project |

All project routes require an authenticated session.

### Database

| Technology | Role |
|------------|------|
| [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) 12.x | Synchronous SQLite driver |
| **SQLite** (WAL mode) | File database at `data/app.sqlite` |

Schema (`lib/server/database.ts`):

- **`users`** — `id`, `email`, `password_hash` (legacy), `google_id`, `name`, `created_at`
- **`projects`** — `id`, `user_id`, `name`, `saved_at`, `data` (JSON blob)

No ORM — queries use prepared statements directly.

### Authentication & security

| Technology | Role |
|------------|------|
| **Google OAuth 2.0** | Sign-in and account creation |
| [jose](https://github.com/panva/jose) | JWT creation and verification (HS256) |
| **HTTP-only cookies** | Session token (`mv_session`, 30-day max age) |

Session flow:

1. User clicks “Continue with Google” → `/api/auth/google` redirects to Google.
2. Callback exchanges the code, upserts the user in SQLite, and issues a signed JWT (`sub` = user id, `email` claim).
3. Token is stored in an `httpOnly`, `sameSite: lax` cookie.
4. `getCurrentUser()` verifies the JWT and loads the user from SQLite.
5. Protected routes call `requireUser()` and return `401` when unauthenticated.

Server utilities live in `lib/server/` (`session.ts`, `google-oauth.ts`, `google-user.ts`, `validation.ts`, `handler.ts`, `api-error.ts`).

### Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| `AUTH_SECRET` | Production (min 16 chars) | JWT signing key |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth client secret |
| `NODE_ENV` | Auto | Enables `secure` cookie flag in production |

Local secrets belong in `.env.local` (gitignored). Configure the Google OAuth redirect URI as `{origin}/api/auth/google/callback`.

> **Note:** `better-sqlite3` writes to the filesystem (`data/app.sqlite`). On serverless hosts, the database file is ephemeral unless backed by persistent storage. For production persistence on Vercel, consider migrating to a hosted database (e.g. Neon Postgres via the Vercel Marketplace).

---

## Data flow summary

```
Browser                          Server
───────                          ──────
Web Audio API ──► FFT bands ──►  VisualEngine (Three.js)
essentia Worker ──► MIR data ──►  Audio-reactive shaders

Guest: IndexedDB ◄── projects
Logged in: fetch /api/projects ◄── SQLite (users + projects)
```

---

## Tooling & build

| Tool | Role |
|------|------|
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| Webpack (via Next.js) | Bundling; custom externals for `canvas` |

Path aliases: `@/*` and `~/*` map to the project root (`tsconfig.json`).

---

## What this project does *not* use

For clarity when comparing to common stacks:

- **Not** a Turborepo / next-forge monorepo
- **Not** Prisma, Drizzle, or another ORM
- **Not** Clerk, Auth.js, or NextAuth
- **Not** Redis, Postgres, or Vercel Blob (current persistence is SQLite + IndexedDB)
- **Not** AI SDK or server-side AI features
