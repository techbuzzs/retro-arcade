# Feature inventory · 2026-12-31

## Shipped

| Area | Behavior | Evidence |
| --- | --- | --- |
| Shell | Three game tabs, responsive layout, system/light/dark themes, sound switch, keyboard-accessible buttons | Source and compiled bundle |
| Tic Tac Toe | Minimax computer or two people on one screen, round indicator, draws, per-mode device scores, new round and reset, pending CPU move cancellation | Source and game tests |
| Snake | Direction controls, food, growth, wall/self collisions, board completion, pause/resume, automatic pause on hidden tab or modal, device best | Source and deterministic replay tests |
| Minesweeper | Solo reveal, flag mode, mine count, timed 9×9 field with ten mines | Source and rules tests |
| Race | Share invitation, two slots, both ready, common countdown and center-open board, independent moves, first clear, reconnect in same session | Live guest checks and earlier two-tab play |
| Guest boundary | Local solo, temporary races, public rankings, no publication or account history | Live API denial and database tests |
| Rankings | Global or country, today/week/month/year/all time, Monday weeks in UTC, one best qualifying result per player per filter | Embedded PostgreSQL, calendar tests and live public response |

## Shipped code with partial live verification

- Google sign-up/login, sign-out, display name and self-selected country. The provider opened, but the return went to localhost. Successful production login is unconfirmed.
- Separate automatic publication switches for Snake and Minesweeper, default enabled. Manual publication is available at finish or through Pending results before expiry. Published results appear in My history. Rankings use the country at publication.
- Higher Snake points and faster successful Minesweeper clears qualify. Failed clears remain history only. Snake pauses are excluded from scored play. Verify with a real account after fixing the return URL.

No native client, extra game, cooperative board, Tic Tac Toe leaderboard or verified Cloudflare/Pages deployment is claimed.
