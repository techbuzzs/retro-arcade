# Product brief · 2026-12-31

[Retro Arcade](https://github.com/techbuzzs/retro-arcade) is a quick-play browser arcade. Local checkout E:\Work\codex\retro-arcade, branch main. [Vercel](https://retro-arcade-ashy.vercel.app/) and [Netlify](https://jolly-crepe-b37d7e.netlify.app/) are production frontends. Vercel is the intended default sign-in destination. The actual return should preserve the initiating host and invitation.

## Decisions to preserve

- One shared TypeScript web codebase, playable without installing anything. Maintain responsive retro styling, system/light/dark themes, visible keyboard controls and optional sound. Keep the game immediately accessible without an account wall.
- Keep interface language short. Preserve “My history” and “Pending results” as recognizable destinations. No additional fixed marketing copy was specified.
- Guest sessions are disposable, including multiplayer. Never attach guest results to a later login. Signed-in publication defaults on separately for each ranked game. A published loss can belong in history without qualifying for a ranking.
- Two-player Minesweeper means separate play on identical boards. First clear wins. Cooperative moves are outside this decision. Tic Tac Toe stays local.
- Favor free hosting and short commits. Keep deployment shortcuts in README. Use existing connected projects for production. Never commit credentials or personal records.
- Android and iOS packaging can follow using the web app. Native rewrites, paid infrastructure and additional games have no current approval.

The separate local portfolio registry uses ID retro-arcade under E:\Work\codex_ttm\projects. Its maintenance label is inferred. Registry edits stay local for its maintainer.
