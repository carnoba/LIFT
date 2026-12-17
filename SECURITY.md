# Security Policy

L1FT is a privacy-first, local-first biometric analysis app. Security issues are taken seriously.

## Reporting a vulnerability

Please **do not open a public issue** for a vulnerability. Use GitHub's private reporting:

- Open a draft advisory: https://github.com/carnoba/L1FT-Rmastered/security/advisories/new
- Or use the repository's **Security** tab → **Report a vulnerability**.

Include affected version, steps to reproduce, impact, and any proof-of-concept. We aim to acknowledge within 72 hours.

## Supported versions

| Version | Supported |
|---|---|
| `main` / `1.x` | Yes |
| Older tags | Security fixes land on `main` first |

## Architecture and privacy model

- **On-device vision.** Facial landmarks, hairline classification, pixel-based skin audit and posture geometry run in the browser with MediaPipe WASM. Photos are never sent to L1FT for analysis.
- **Local-first storage.** Scan images are cached in IndexedDB; small metadata, settings and BYOK keys live in `localStorage`. Signed-in data syncs to the user's own Firebase account.
- **No image sharing with agents.** The MCP/context endpoints expose numeric metrics and routine data only, never photos.

## BYOK API keys

- Provider keys (OpenRouter, OpenAI, Anthropic, DeepSeek) are stored **only** in the user's browser `localStorage`.
- They are sent directly from the browser to the provider's API, never to a L1FT server.
- Signing out clears cached keys and session state (`lib/session-cleanup.js`).
- Never commit keys. `.env*` files are git-ignored; `.env.example` contains names only.

## Firebase and Firestore isolation

- Authentication is Firebase Auth (Google / email).
- Per-user documents live under `users/{uid}/**` and are readable/writable only by that UID.
- Legacy top-level `scans`/`routines` are constrained to the owning `userId`.
- `communityChallenges` is public-read; creates are authenticated and capped, updates are restricted to `activeCount`, `participants`, `updatedAt`, and deletes require `createdBy == uid`.
- Client Firebase config (`NEXT_PUBLIC_FIREBASE_*`) is public by design; it is not a secret.

## Sync keys and MCP

- Sync keys are minted in the browser and carry only the data slices the user allows. They are sent as `Authorization: Bearer` headers - never in URLs.
- `/api/mcp` and `/api/context` validate the key format, require the key to be registered on the instance, and compare registered keys with `crypto.timingSafeEqual`.
- Raw landmark vectors are off by default; photos are never included.

## Rate limiting and payload caps

- Sliding-window limits: `/api/analyze` 15/min/IP, `/api/sync` 30/min/IP+token, `/api/mcp` and `/api/context` 60/min/IP+token.
- Request bodies over 100 KB are rejected with `413`.

## Security headers

`Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin-allow-popups` are set in `next.config.mjs`.

## Known limitations

- Rate limiting is per server instance (in-memory), not global.
- Sync keys are minted client-side; server checks (format, registration, constant-time comparison) reduce risk but a server-signed token would be stronger.
- The MCP/context endpoints intentionally allow any origin (`Access-Control-Allow-Origin: *`) because they are bearer-authenticated and never use cookies; keep your sync key private.

## Out of scope

- Findings that require a compromised device or browser extension.
- Social engineering or physical access.
- Denial of service through massive traffic (no SLA).
