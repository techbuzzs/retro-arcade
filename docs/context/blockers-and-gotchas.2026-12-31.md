# Blockers and lessons · 2026-12-31

## Google returned to localhost

The owner reached Google but landed on localhost port 3000 after authorization. A default Site URL or a missing redirect allowlist entry is the leading explanation. The current dashboard values are unverified. Google sends users to the Supabase callback first. Supabase then returns them to the web app. Fixing only the Google client does not configure both hops. Follow the [manual](manual.2026-12-31.md) and begin a fresh flow in the original browser. Never reuse or share a callback URL containing a code.

## Operational traps

- A successful build, provider screen or public rankings response does not prove signed-in publication. The two domains share data but not browser sessions. A different tab can lose guest identity.
- Static clones inherit the configured backend unless explicitly changed. New domains need both CORS and Auth approval. Use the existing host projects to avoid accidental forks. Pages setup and Cloudflare import are not automatic production endpoints.
- Free-tier quotas are finite. Polling multiplies traffic with each player. Avoid retry loops and repeated live tests. The cleanup job removes expired records on its next hourly run. Manual publication time runs from game start.
- RLS without browser policies is intentional. Do not add public table grants to resolve client errors. Verify handler authentication before any gateway change. Replay checks reject arbitrary scores but cannot eliminate automated players. Country is self-reported.
- A new score may be absent from a board because a better qualifying run already exists, UTC rolled over, a country filter excludes it or a Minesweeper clear failed. Local bests and unpublished runs are separate.
- Git Credential Manager previously required interactive sign-in. Verify remote SHA after a push. Never put credentials in remote URLs.
- The separate portfolio build previously stopped on an unrelated exposure enum. Its runtime catalog lacked Vercel and Netlify. Keep runtime unknown until a supported value exists. An isolated page preview does not regenerate the central dashboard.
