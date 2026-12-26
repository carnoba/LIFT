# L1FT 


<img width="2688" height="1512" alt="Lift_Image (1)" src="https://github.com/user-attachments/assets/0737c269-d5b2-40fc-ad61-3eb6753f3e1f" />



**On-device facial & posture geometry analysis - with an open bridge to your own AI coach.**

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=111)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-on--device-0097A7)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=111)
![License: MIT](https://img.shields.io/badge/License-MIT-1B3B2B)

**Live demo:** [https://l1ft.vercel.app](https://l1ft.vercel.app/)

L1FT reads facial and posture geometry locally in your browser with MediaPipe, turns it into an honest biometric report, and hands clean JSON to the AI agent you already use. No image uploads, no subscription, no lock-in.

## Features

- **Local MediaPipe analysis** - 478 landmarks on-device: calibrated bilateral symmetry (roll-normalized), facial thirds, canthal tilt, jaw/cheekbone and gonial ratios, midface and eye spacing, head alignment.
- **Pixel-level skin audit** - redness clusters, T-zone congestion/whiteheads and under-eye shadow measured from actual image pixels against your own skin baseline.
- **Hairline proportion** - visible-forehead estimate with hair-coverage detection and receding-hairline flagging.
- **Calibrated overall index** - weighted across every dimension and mapped to a fair human distribution.
- **BYOK AI Coach** - bring your own OpenRouter, OpenAI, Anthropic or DeepSeek key (stored only in your browser), with the Elite Coach Skill, saved multi-chat threads and one-click routine application.
- **24-challenge community catalog** - rotating weekly cohorts across posture, skin, breathing, mobility, jaw, eyes and recovery.
- **Date-locked routines** - one check-in per calendar day, 28-day progress, per-task countdown timers, streaks and a live monitor.
- **Gallery with 24h Trash** - scans stored in IndexedDB, soft delete with restore or permanent delete.
- **Real-time sync** - Firestore listeners and IndexedDB caching for multi-device, multi-window updates.
- **MCP server** - `POST /api/mcp` exposes scan, routine and coaching context to Claude, OpenCode, Cursor, Windsurf and any MCP client with granular user permissions.

## How it works

1. **Local capture** - camera or photo, decoded and normalized in the browser.
2. **On-device geometry** - MediaPipe landmarks become ratios, angles and a pixel skin audit.
3. **Your AI, connected** - export markdown or JSON, or let an agent pull live context from `/api/context` / `/api/mcp`.

## Architecture & security

- **Privacy first:** images never leave the device for analysis. Saved scans live in your own Firebase account or IndexedDB.
- **Data isolation:** Firestore data is scoped to `users/{uid}/**`; public community docs are read-only to visitors with tightly constrained writes.
- **BYOK isolation:** provider keys stay in `localStorage` and are sent directly to the provider; signing out clears them.
- **Hardened API:** CSP and strict security headers, payload caps (100 KB), sliding-window rate limits, constant-time bearer comparison, HTML/control-character sanitization.
- **Sync keys:** bearer tokens only (never URLs), carrying just the permission slices the user enables.

See [SECURITY.md](SECURITY.md) for the full model and responsible disclosure.

## Quick start

```bash
git clone https://github.com/carnoba/L1FT-Rmastered.git
cd L1FT-Rmastered
npm install
cp .env.example .env.local   # add Firebase keys
npm run dev
```

Open http://localhost:3000.

Optional offline vision assets (WASM + face model, git-ignored):

```bash
npm run vision:assets
```

### Firebase / Firestore

Create a Firebase project, enable Google and Email/Password auth, add `localhost` and your deployment domain to Authorized domains, and create a Firestore database. The access model is documented in [`firestore.rules.example`](firestore.rules.example) - review and adapt it before deploying your own rules.

## Agent / MCP integration

- `POST /api/mcp` - JSON-RPC 2.0 tools (`get_latest_scan`, `get_full_track_record`, `get_routines`, `log_routine_progress`, `create_routine`), the `elite-coach-skill` prompt and resources.
- `GET /api/context` - permitted JSON context with `Authorization: Bearer <sync key>`.
- Generate a sync key and per-client configs in **Connect** inside the app.

## Scripts

- `npm run dev` - development server
- `npm run build` - production build (fetches vision assets first)
- `npm run start` - production server
- `npm run lint` - ESLint
- `npm run vision:assets` - copy MediaPipe WASM and download the face model into git-ignored `public/`

## Contributing

Issues and pull requests are welcome - see [CONTRIBUTING.md](CONTRIBUTING.md). For vulnerabilities, use the Security tab, not a public issue.

## License

[MIT](LICENSE) © 2026 Syed Muhammad Haris / carnoba
