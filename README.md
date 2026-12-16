# L1FT Remastered

**L1FT** is an open-source, privacy-first facial and posture geometry analysis tool. MediaPipe landmarks are computed locally in your browser, then exported as clean JSON or markdown to the AI agent you already use - ChatGPT, Claude, DeepSeek, OpenCode, Cursor or your own tooling.

No subscriptions. No paywalls. No built-in chatbot.

## Features

- **On-device analysis**: Google `@mediapipe/tasks-vision` runs in the browser. Images are not sent to L1FT for processing.
- **Measured geometry**: symmetry, facial thirds, proportions, jawline, eye spacing and posture angles.
- **Agent Connect**: one-click deep links, copyable context markdown, optional BYOK keys stored only in `localStorage`, and a personal `/api/context` JSON endpoint for coding agents.
- **Routines**: build multi-day routines (tasks, focus, duration), check in daily, export/import as JSON and share via link.
- **Community Challenges**: practical sprints such as posture alignment, nasal breathing and desk ergonomics - progress and streaks, no XP.
- **Gallery**: saved scans in your own Firebase account or in this browser, with filters and deletion.
- **Optional accounts**: Firebase Authentication (Google and Email/Password). Guests can use every feature locally.

## Routes

| Route | Purpose |
|---|---|
| `/` | Product overview, interactive analysis previews, privacy and FAQ |
| `/routines` | My Routines and Community Challenges (`/habits`, `/challenges` redirect here) |
| `/connect` | Agent Connect, BYOK and context endpoint (`/coach` redirects here) |
| `/api/analyze` | Optional AI enrichment for a scan |
| `/api/context` | Stateless personal JSON context for agents (GET/POST) |

## Technology Stack

- **Framework**: Next.js 15 (App Router)
- **UI**: React 19, Tailwind CSS, Framer Motion, Lucide
- **Vision**: `@mediapipe/tasks-vision`
- **Auth & data**: Firebase (Firestore & Authentication)
- **State**: Zustand
- **Charts**: Recharts

## Privacy

- Landmark detection and geometry run locally with WASM models.
- API keys saved through BYOK never leave `localStorage` and are never sent to L1FT.
- `/api/context` is stateless: it encodes/decodes context in the request and stores nothing.
- Saved scans live in your own Firebase account (signed in) or `localStorage` (guest), and can be deleted from the Gallery.
- Firebase configuration is loaded from `.env.local`, which is git-ignored.

## Getting Started

1. **Clone and install**
   ```bash
   git clone https://github.com/carnoba/L1FT-Rmastered.git
   cd L1FT-Rmastered
   npm install
   ```

2. **Environment**
   Create `.env.local` with your Firebase configuration (and optionally `GEMINI_API_KEY` for AI enrichment):
   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_storage_bucket
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
   NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id
   GEMINI_API_KEY=optional
   ```
   Never commit `.env.local` or real keys.

3. **Run**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` - development server
- `npm run build` - production build
- `npm run start` - production server
- `npm run lint` - ESLint

## Design

Warm Architectural Daylight: `#F6F4EF` canvas, white cards, `#141413` ink, hairline `#D8D2C7` borders, forest `#1B3B2B` and bronze `#8C5A2B` accents. Editorial serif display, DM Sans body, DM Mono for metrics.

## License

Open source. See the repository for license details.
