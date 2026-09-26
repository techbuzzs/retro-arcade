# Retro Arcade

A browser arcade with Tic Tac Toe, Snake, and Minesweeper, light/dark/system themes, Google accounts, score history, global/country leaderboards, and invitation-based Minesweeper races.

## Deploy your own

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/techbuzzs/retro-arcade)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Ftechbuzzs%2Fretro-arcade)

The frontend builds on any static host. Online features use Supabase Auth, Postgres and an Edge Function shared by both deployments. Free plans have usage limits. This repository's public Supabase URL/key identify the owner's backend; forks should configure their own project and allowed origins as described below. Never put a service-role key or Google client secret in frontend code.

| Provider | Setup |
| --- | --- |
| Netlify | Use the button above, or import this existing repository. The included configuration supplies build settings. |
| Vercel | Use the button above, or import this existing repository. Vite is configured in `vercel.json`. |
| [Cloudflare Pages](https://dash.cloudflare.com/) | Workers & Pages → Create application → Pages → Import Git repository. Select this repository, build command `npm run build`, output `dist`, Node version 22. |
| [GitHub Pages settings](https://github.com/techbuzzs/retro-arcade/settings/pages) | Set Source to **GitHub Actions**, then run the included Pages workflow. A public repository can use GitHub Free. |

For the repository owner, importing the existing repository avoids creating another copy. Subsequent pushes redeploy through the connected provider. Cloudflare and GitHub links open setup; they are not one-click provisioning buttons.

## Run locally

Use Node.js 22.12+ or 24 and npm.

```sh
npm ci
npm run dev
npm test
npm run check:edge
npm run build
npm run preview
```

Deploy only the generated `dist` directory. Relative asset paths support GitHub Pages project URLs as well as root-domain hosts.

## Code and future mobile support

- `src/game.ts`: framework-independent TypeScript rules and minimax computer opponent.
- `src/main.ts`: arcade shell, Tic Tac Toe, audio and themes.
- `src/online-games.ts`: Snake and solo/race Minesweeper controllers.
- `src/community.ts` and `src/platform.ts`: accounts, settings, history, rankings and API client.
- `supabase/functions/_shared/rules.ts`: shared deterministic Snake and Minesweeper rules.
- `supabase/functions/arcade/index.ts`: server-validated games, guest invitations and score publication.
- `supabase/migrations/`: private tables, leaderboard queries, rate limits and hourly expiry cleanup.
- `src/style.css`: responsive arcade styling.

The same web code can later be packaged with Capacitor for Android/iOS. Native packaging, store setup, and device testing remain outside this version. Guest solo games run locally; accounts and multiplayer require connectivity. Fonts load from Google Fonts with local fallbacks.

Keyboard: Tab to a control or empty square, then Enter or Space to activate it. New Round cancels pending computer moves. Reset scores resets the current mode and starts a fresh round.

## Online play and scoring

- Minesweeper: create a race, share the invitation, and both press Ready. Each player receives the same 9×9/10-mine board with its center opened, separate moves and a shared countdown. First successful clear wins. Invitations expire after two hours; guests reconnect using the same browser tab/session. Room status polls every two seconds.
- Guests need no account and never appear in history or rankings. Guest solo games are local. Temporary online runs expire after 24 hours; hourly cleanup removes them and expired rooms.
- Google accounts default to automatic publication for Snake and Minesweeper separately. Account settings can disable either. Completed unpublished results are private and can be published from the result screen or Pending results within 24 hours of starting the run.
- Published results remain in personal history. Rankings include one best qualifying result per player within the selected calendar period and country. Snake ranks by points; Minesweeper ranks successful clears by elapsed time. Failed clears appear only in history. UTC defines days/months/years; weeks begin Monday. Country is self-selected and captured at publication.
- Hidden Minesweeper tiles stay on the server. Snake scores come from server replay validation, with elapsed-time checks. This prevents arbitrary score submissions but does not prevent bots or automated play. Snake pauses do not count toward scored playing time.
- Tic Tac Toe retains its device-local scores and has no leaderboard.

## Supabase and Google configuration

Current project: `oomvynukzgictulhulac` (Mumbai). The schema and `arcade` function are deployed separately from static-host builds; Git pushes alone do not update the backend.

To finish Google sign-in:

1. In Google Cloud, configure the OAuth consent screen and create a **Web application** OAuth client. Authorized redirect URI: `https://oomvynukzgictulhulac.supabase.co/auth/v1/callback`. Add test users while the consent app is in Testing, or publish its consent configuration for general access.
2. In Supabase Authentication → Sign-in / Providers → Google, enable Google and enter the client ID and secret. Keep the secret in that dashboard.
3. In Authentication → URL Configuration, set Site URL to `https://retro-arcade-ashy.vercel.app`. Allow redirect URLs `https://retro-arcade-ashy.vercel.app/**`, `https://jolly-crepe-b37d7e.netlify.app/**`, and `http://localhost:5173/**` (the wildcards retain room invitation query parameters).
4. Test login on both live hosts, save a display name/country, finish a game, then test automatic and manual publication and history. OAuth requires dashboard configuration; a working build alone does not verify sign-in.

For a new backend, apply the migrations with the Supabase CLI, deploy `arcade` with `--no-verify-jwt`, and replace the **public** URL/key in `src/platform.ts`. The function validates signed-in access tokens with Auth and HMAC-signed temporary guest tokens itself. Database tables deny browser-role access. Add your frontend origins through the function's `ARCADE_ORIGINS` secret (comma-separated) and Auth redirect allowlist. Built-in origins cover this project's Netlify, Vercel and local development URLs.

`npm test` runs game/ranking rules plus embedded PostgreSQL access-control and ranking tests. `npm run test:live` explicitly creates temporary guest rooms on the configured backend and checks invitation, ownership and concurrency behavior; it requires internet. OAuth/account UI verification requires a configured Google provider and a real test login.
