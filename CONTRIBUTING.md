# Contributing to L1FT

Thanks for helping. Keep it small, tested and private.

## Setup

```bash
git clone https://github.com/carnoba/L1FT-Rmastered.git
cd L1FT-Rmastered
npm install
cp .env.example .env.local   # fill Firebase keys; never commit .env.local
npm run dev
```

Optional offline vision assets: `npm run vision:assets` (downloads WASM + model into git-ignored `public/`).

## Before you open a PR

- `npm run lint` and `npm run build` must pass.
- Keep changes surgical: no unrelated reformatting or dependency churn.
- Do not commit secrets, `.env*` values, service-account files, API keys or personal data.
- New user data must be sanitized (`lib/sanitize.js`), scoped to the owning UID, and mirrored locally where the app expects it.
- New routes or agents must stay within the permission slices in `lib/permissions.js`; never expose photos or raw landmarks by default.
- Add or update the relevant docs (`README.md`, `SECURITY.md`) when behaviour changes.

## Style

- Next.js 15 App Router, React 19, Tailwind. Match the surrounding Warm Architectural Daylight design tokens.
- Prefer existing helpers (`lib/cloud-sync.js`, `lib/idb-cache.js`, `lib/trash-store.js`) over new abstractions.
- Comments explain *why*, not *what*.

## Security

Report vulnerabilities privately via the Security tab (see `SECURITY.md`), not a public issue.

## License

By contributing you agree that your work is licensed under the MIT License.
