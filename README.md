# Retro Arcade

A browser arcade with Tic Tac Toe, Snake, and Minesweeper. It includes responsive controls, synthesized sound, light/dark/system themes, and device-local scores.

## Deploy your own

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/techbuzzs/retro-arcade)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Ftechbuzzs%2Fretro-arcade)

You need an account with your chosen provider. Free plans have usage limits; Vercel Hobby is for personal, non-commercial use. No API keys, database, or environment variables are required.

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
npm run build
npm run preview
```

Deploy only the generated `dist` directory. Relative asset paths support GitHub Pages project URLs as well as root-domain hosts.

## Code and future mobile support

- `src/game.ts`: framework-independent TypeScript rules and minimax computer opponent.
- `src/main.ts`: arcade interface, game controllers, optional audio, themes, and local scores.
- `src/snake.ts`: Snake movement and collision rules.
- `src/minesweeper.ts`: safe-first-click mine generation and reveal rules.
- `src/style.css`: responsive arcade styling.

The same web code can later be packaged with Capacitor for Android/iOS. Native packaging, store setup, and device testing are outside v1. There is no online multiplayer or player login. Scores are browser-local, not synced. Fonts load from Google Fonts with local fallbacks; gameplay has no external service dependency.

Keyboard: Tab to a control or empty square, then Enter or Space to activate it. New Round cancels pending computer moves. Reset scores resets the current mode and starts a fresh round.
