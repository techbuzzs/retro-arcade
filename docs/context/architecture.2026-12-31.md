# Architecture · 2026-12-31

## Request path

Vite builds a relative-path static site in dist. Node is a build dependency. No application container, mounted volume or continuously running Node server is required. Google Fonts has local fallbacks. The two sites have separate browser storage but share one backend.

- src/main.ts owns navigation, themes, sound and Tic Tac Toe. src/game.ts implements minimax. src/online-games.ts switches between local guest play and online controllers. Device scores and preferences are browser-local.
- src/platform.ts uses Supabase JS and Google OAuth with PKCE. src/community.ts renders account settings, rankings and history. Guest race credentials are temporary and tab-scoped.
- Supabase project oomvynukzgictulhulac in the techbuzzs organization, Mumbai, provisioned on Free. Auth, managed PostgreSQL and the arcade Edge Function serve both origins. No object bucket is required for gameplay.
- supabase/functions/arcade/index.ts validates users with Auth and guests with signed temporary credentials. It uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY at runtime. ARCADE_ORIGINS extends built-in allowed origins. Gateway JWT verification is disabled to support guests. Keep the handler checks and service-only database access together.
- supabase/functions/_shared/rules.ts supplies deterministic rules. Snake replays timed direction inputs server-side. Minesweeper keeps hidden state on the server for online runs. Version checks protect concurrent moves.

## PostgreSQL

The social migration creates RLS-protected tables in public. Browser roles have no direct game table access. arcade_profiles holds display name, country and two publication switches. arcade_runs holds ownership, seed, state, version, timestamps, room association, outcome, score and country at publication. arcade_rooms tracks players and race lifecycle. arcade_limits stores request counters. RPCs arcade_leaderboard and arcade_rate_limit perform ranking and throttling.

The retention migration schedules pg_cron arcade-expiry at 17 * * * * (minute 17 hourly). Unpublished runs expire 24 hours after start, rooms after two hours and inactive counters are removed after two days. Published history survives this sweep. Logical expiry can precede physical deletion.

## Capacity

Guest issuance allows 30 per digest per hour. Actor traffic is capped at 180 per minute, starts at 30 and room creation at 10 per minute per actor. Two-second polling costs about 30 requests per active player per minute before moves. Provider quotas, usage and backup entitlement were not measured. Check function calls, egress, database size and Auth usage in the dashboard before expanding traffic.

Monitor cleanup and ranking latency first. Reduce idle polling or adopt authenticated realtime updates if polling dominates. Profile filtered ranking queries before indexing or precomputing best results. Keep publication and UTC semantics unchanged.
