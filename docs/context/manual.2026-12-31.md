# Operator manual · 2026-12-31

## Local and release

1. Use Node 22.12+ or 24. From the repository root run npm ci, npm run dev, npm test, npm run check:edge and npm run build. npm run preview serves the static output. Use the allowed development origin for online checks.
2. Review git status -sb and the staged diff. Scan new docs with gitleaks dir docs/context --redact and check separately for personal data. Keep secrets, backups, session links and personal files outside Git. Commit scoped paths with a short subject and push main to origin.
3. Connected Vercel and Netlify projects rebuild dist from main. Check both build logs and compare the script in each live page with dist/index.html. Check the title, tabs, a guest game and public rankings. The Pages workflow also runs on main or manual dispatch, subject to Pages setup. Cloudflare requires separate setup in README.
4. Run npm run test:live deliberately. It creates temporary guest rooms against the configured production endpoint. Test invitations in separate browsers and confirm identical boards. Never use real player data as fixtures.

## Backend changes and rotation

Use the pinned CLI through npx supabase. Authenticate privately with SUPABASE_ACCESS_TOKEN and supply SUPABASE_DB_PASSWORD via a secure environment when required. Confirm the intended project before writes.

- Run npx supabase link --project-ref oomvynukzgictulhulac then npx supabase migration list and npx supabase db push --dry-run. Review backups and planned SQL before npx supabase db push. Apply compatible schema changes before releasing dependent code.
- Deploy function changes with npx supabase functions deploy arcade --no-verify-jwt only with internal identity validation intact. Git pushes alone do not release SQL or function changes.
- For custom configuration use npx supabase secrets set --env-file <private-env-file> with a protected file outside the checkout. ARCADE_ORIGINS accepts comma-separated extra origins. Keep managed SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY server-side in the function environment. Rotate managed server credentials through the provider, verify function access and expect old guest signatures to fail. Never paste server values into Vite.
- Rotate OAuth credentials in Google Cloud, update the Google provider privately in Supabase Auth, verify a fresh login and revoke the superseded credential. For backend replacement update browser public configuration in src/platform.ts, the live test endpoint and allowed origins. Do not commit new key values. Move changed browser configuration to deployment variables before switching.

## Authentication acceptance

Use the Google Web client callback https://oomvynukzgictulhulac.supabase.co/auth/v1/callback. In Supabase Auth URL Configuration set Site URL to https://retro-arcade-ashy.vercel.app and allow https://retro-arcade-ashy.vercel.app/** and https://jolly-crepe-b37d7e.netlify.app/** plus http://localhost:5173/** for development. Save and start fresh from each host.

Verify the return stays on the initiating site and retains an invitation. Set a display name and country. Finish Snake, check My history and rankings, then post a lower score and confirm only the best ranks. Disable Minesweeper publication, finish a run and publish manually. Check a failed clear stays out of rankings. Sign out and confirm guests cannot publish.

## Refresh, recovery and content

- Reopen history or rankings to refresh. There is no cross-host file sync. Preserve the invitation tab for guest reconnect. Check function logs, provider status and cron.job_run_details for arcade-expiry if stale records accumulate.
- No application daemon needs restart. Restart local Vite by stopping it and rerunning npm run dev. Redeploy the known-good build on each affected provider if needed. For durable rollback revert the offending commit on main after review. Redeploy prior compatible Edge source separately. Prefer a corrective migration over reversing SQL against live data.
- Before database changes verify available provider backups. Export schema and data with the linked CLI db dump and a separate --data-only export to encrypted private storage. Record Auth settings separately and confirm coverage of managed users, roles and cron. Never assume a public-schema dump restores Auth. Restore to an isolated project first, check account references, RLS, rankings, expiry and guest tests. Obtain owner approval before production recovery. No restore drill is recorded.
- To add a game, add tested pure rules, a tab and controller with teardown, theme styles and accessible controls. Update README and the game count. For rankings add server validation, migrations, settings and history tests first. Game results enter through normal play and publication. No manual score imports or CMS are required.
