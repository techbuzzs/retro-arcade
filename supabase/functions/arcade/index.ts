import { createClient } from "@supabase/supabase-js";
import {
  mineAction,
  newMines,
  publicMines,
  verifySnake,
  periodStart,
  type Mines,
  type Game,
  type Period,
} from "../_shared/rules.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowed = new Set([
  "https://retro-arcade-ashy.vercel.app",
  "https://jolly-crepe-b37d7e.netlify.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(Deno.env.get("ARCADE_ORIGINS") || "").split(",").filter(Boolean),
]);
const encoder = new TextEncoder();
const signingKey = crypto.subtle.importKey(
  "raw",
  encoder.encode(secret),
  { name: "HMAC", hash: "SHA-256" },
  false,
  ["sign", "verify"],
);
type Actor = { owner: string; userId: string | null };
type Player = {
  owner: string;
  userId: string | null;
  name: string;
  runId: string;
  ready: boolean;
};
class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
function check<T>(result: { data: T; error: unknown }): T {
  if (result.error) {
    console.error("Database operation failed", result.error);
    throw new Problem("The arcade service is temporarily unavailable.", 503);
  }
  return result.data;
}
function uuid(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new Problem("Invalid game or room ID.");
  return value;
}
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
async function limit(key: string, maximum: number, window = 60) {
  if (
    !check(
      await db.rpc("arcade_rate_limit", {
        p_key: key,
        p_max: maximum,
        p_window: window,
      }),
    )
  )
    throw new Problem("Too many requests. Please try again shortly.", 429);
}
function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
async function guestToken() {
  const payload = `${crypto.randomUUID()}.${Date.now() + 86400000}`;
  return `${payload}.${hex(await crypto.subtle.sign("HMAC", await signingKey, encoder.encode(payload)))}`;
}
async function actor(req: Request): Promise<Actor> {
  const authorization = req.headers.get("authorization");
  if (authorization) {
    const token = authorization.replace(/^Bearer /i, "");
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user || data.user.is_anonymous)
      throw new Problem("Please sign in again.", 401);
    return { owner: `u:${data.user.id}`, userId: data.user.id };
  }
  const parts = (req.headers.get("x-guest-token") || "").split(".");
  if (
    parts.length !== 3 ||
    !/^[0-9a-f]{64}$/.test(parts[2]) ||
    Number(parts[1]) < Date.now()
  )
    throw new Problem(
      "Your guest session expired. Refresh to start again.",
      401,
    );
  const signature = Uint8Array.from(parts[2].match(/../g)!, (b) =>
    parseInt(b, 16),
  );
  if (
    !(await crypto.subtle.verify(
      "HMAC",
      await signingKey,
      signature,
      encoder.encode(`${parts[0]}.${parts[1]}`),
    ))
  )
    throw new Problem("Invalid guest session.", 401);
  return { owner: `g:${uuid(parts[0])}`, userId: null };
}
function registered(who: Actor) {
  if (!who.userId)
    throw new Problem(
      "Sign in with Google to publish scores or view history.",
      401,
    );
  return who.userId;
}
async function profile(who: Actor) {
  const userId = registered(who);
  check(
    await db
      .from("arcade_profiles")
      .upsert(
        { user_id: userId },
        { onConflict: "user_id", ignoreDuplicates: true },
      ),
  );
  return check(
    await db.from("arcade_profiles").select("*").eq("user_id", userId).single(),
  );
}
async function getRun(id: unknown, who: Actor) {
  const run = check(
    await db
      .from("arcade_runs")
      .select("*")
      .eq("id", uuid(id))
      .eq("owner", who.owner)
      .maybeSingle(),
  );
  if (!run) throw new Problem("Game not found.", 404);
  if (!run.published && Date.parse(run.expires_at) < Date.now())
    throw new Problem("This game expired. Start a new one.", 410);
  return run;
}
async function getRoom(id: unknown, who: Actor, joining = false) {
  const room = check(
    await db.from("arcade_rooms").select("*").eq("id", uuid(id)).maybeSingle(),
  );
  if (!room || Date.parse(room.expires_at) < Date.now())
    throw new Problem("This invitation has expired or does not exist.", 410);
  if (!joining && !room.players.some((p: Player) => p.owner === who.owner))
    throw new Problem("Join this room first.", 403);
  return room;
}
async function publish(run: any, who: Actor) {
  const p = await profile(who);
  if (!run.finished_at)
    throw new Problem("Finish your game before publishing.");
  if (run.user_id !== who.userId)
    throw new Problem("Guest results cannot be published.", 403);
  if (!run.published)
    check(
      await db
        .from("arcade_runs")
        .update({ published: true, country: p.country })
        .eq("id", run.id)
        .eq("owner", who.owner)
        .eq("published", false),
    );
  return { published: true };
}
async function finishResponse(run: any, who: Actor) {
  if (who.userId && run.finished_at && !run.published) {
    const p = await profile(who);
    if (p[run.game === "snake" ? "auto_snake" : "auto_mines"]) {
      await publish(run, who);
      run.published = true;
    }
  }
  return run;
}
function runView(run: any) {
  return {
    id: run.id,
    game: run.game,
    seed: run.game === "snake" ? run.seed : undefined,
    version: run.version,
    startedAt: run.started_at,
    finishedAt: run.finished_at,
    published: run.published,
    score: run.score,
    elapsedMs: run.elapsed_ms,
    won: run.won,
    board: run.game === "mines" ? publicMines(run.state as Mines) : undefined,
  };
}

export async function handle(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") || "";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-guest-token",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (allowed.has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  const reply = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), { status, headers });
  if (origin && !allowed.has(origin))
    return reply({ error: "Origin is not allowed." }, 403);
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Use POST." }, 405);
  try {
    if (Number(req.headers.get("content-length")) > 150000)
      throw new Problem("Request is too large.", 413);
    const raw = await req.text();
    if (raw.length > 150000) throw new Problem("Request is too large.", 413);
    const body = JSON.parse(raw),
      action = body.action;
    if (typeof action !== "string") throw new Problem("Missing action.");
    if (action === "guest") {
      // Hash the IP for abuse prevention; do not retain the raw IP or derive country from it.
      const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown";
      const digest = hex(
        await crypto.subtle.digest(
          "SHA-256",
          encoder.encode(`${secret}:${ip}`),
        ),
      );
      await limit(`guest:${digest}`, 30, 3600);
      return reply({ token: await guestToken() });
    }
    if (action === "leaderboard") {
      const game = body.game as Game,
        period = body.period as Period;
      if (
        !["snake", "mines"].includes(game) ||
        !["all", "today", "week", "month", "year"].includes(period)
      )
        throw new Problem("Invalid leaderboard filter.");
      const country = body.country || null;
      if (country && !/^[A-Z]{2}$/.test(country))
        throw new Problem("Invalid country.");
      return reply({
        entries: check(
          await db.rpc("arcade_leaderboard", {
            p_game: game,
            p_since: periodStart(period),
            p_country: country,
          }),
        ),
      });
    }
    const who = await actor(req);
    await limit(`actor:${who.owner}`, 180);
    if (action === "profile") return reply({ profile: await profile(who) });
    if (action === "settings") {
      registered(who);
      const name = String(body.displayName || "").trim();
      if (!/^[\p{L}\p{N} _.-]{1,24}$/u.test(name))
        throw new Problem(
          "Use 1–24 letters, numbers, spaces, dots, underscores or hyphens.",
        );
      const country = body.country || null;
      if (
        country &&
        (typeof country !== "string" || !/^[A-Z]{2}$/.test(country))
      )
        throw new Problem("Choose a country.");
      if (
        typeof body.autoSnake !== "boolean" ||
        typeof body.autoMines !== "boolean"
      )
        throw new Problem("Invalid publish settings.");
      check(
        await db
          .from("arcade_profiles")
          .upsert({
            user_id: who.userId,
            display_name: name,
            country,
            auto_snake: body.autoSnake,
            auto_mines: body.autoMines,
          }),
      );
      return reply({ profile: await profile(who) });
    }
    if (action === "history" || action === "pending") {
      registered(who);
      const offset = Math.max(0, Math.min(100000, Number(body.offset) || 0));
      let query = db
        .from("arcade_runs")
        .select("id,game,score,elapsed_ms,won,finished_at,published,room_id")
        .eq("user_id", who.userId)
        .eq("published", action === "history")
        .not("finished_at", "is", null);
      if (action === "pending")
        query = query.gt("expires_at", new Date().toISOString());
      return reply({
        results: check(
          await query
            .order("finished_at", { ascending: false })
            .range(offset, offset + 24),
        ),
      });
    }
    if (action === "publish")
      return reply(await publish(await getRun(body.id, who), who));
    if (action === "start") {
      if (!["snake", "mines"].includes(body.game))
        throw new Problem("Unknown game.");
      await limit(`start:${who.owner}`, 30);
      if (who.userId) await profile(who);
      const run = check(
        await db
          .from("arcade_runs")
          .insert({
            owner: who.owner,
            user_id: who.userId,
            game: body.game,
            seed: seed(),
            state: body.game === "mines" ? newMines() : {},
            started_at: body.game === "snake" ? new Date().toISOString() : null,
          })
          .select("*")
          .single(),
      );
      return reply(runView(run));
    }
    if (action === "snake-finish") {
      const run = await getRun(body.id, who);
      if (run.game !== "snake") throw new Problem("Wrong game.");
      if (!run.finished_at) {
        const elapsed = Date.now() - Date.parse(run.started_at);
        const state = verifySnake(run.seed, body.moves, elapsed);
        check(
          await db
            .from("arcade_runs")
            .update({
              finished_at: new Date().toISOString(),
              score: state.score,
              elapsed_ms: body.moves.length * 125,
              won: state.won,
              version: run.version + 1,
            })
            .eq("id", run.id)
            .eq("version", run.version),
        );
      }
      return reply(
        runView(await finishResponse(await getRun(run.id, who), who)),
      );
    }
    if (action === "mine-move") {
      const run = await getRun(body.id, who);
      if (run.game !== "mines") throw new Problem("Wrong game.");
      if (run.finished_at)
        return reply(runView(await finishResponse(run, who)));
      if (body.version !== run.version)
        throw new Problem("Board changed. Reload the latest board.", 409);
      let start = run.started_at;
      if (run.room_id) {
        const room = await getRoom(run.room_id, who);
        if (!room.started_at || Date.parse(room.started_at) > Date.now())
          throw new Problem("Wait for both players to be ready.");
        start = room.started_at;
      }
      const state = run.state as Mines;
      mineAction(state, body.index, body.flag === true, run.seed);
      if (!start && state.started) start = new Date().toISOString();
      const finished = state.over ? new Date().toISOString() : null;
      const updated = check(
        await db
          .from("arcade_runs")
          .update({
            state,
            started_at: start,
            finished_at: finished,
            won: state.won,
            score: state.cells.filter((c) => c.revealed && !c.mine).length,
            elapsed_ms: finished
              ? Math.max(1, Date.parse(finished) - Date.parse(start))
              : null,
            version: run.version + 1,
          })
          .eq("id", run.id)
          .eq("version", run.version)
          .select("*")
          .maybeSingle(),
      );
      if (!updated)
        throw new Problem(
          "Another move arrived first. Refresh the board.",
          409,
        );
      return reply(runView(await finishResponse(updated, who)));
    }
    if (action === "run") return reply(runView(await getRun(body.id, who)));
    if (action === "room-create" || action === "room-join") {
      await limit(`room:${who.owner}`, 10);
      const name = who.userId ? (await profile(who)).display_name : "Guest";
      const runId = crypto.randomUUID(),
        player: Player = {
          owner: who.owner,
          userId: who.userId,
          name,
          runId,
          ready: false,
        };
      let room;
      if (action === "room-create") {
        room = check(
          await db
            .from("arcade_rooms")
            .insert({ seed: seed(), players: [player] })
            .select("*")
            .single(),
        );
      } else {
        room = await getRoom(body.id, who, true);
        if (room.players.some((p: Player) => p.owner === who.owner))
          return reply({ id: room.id });
        if (room.players.length >= 2 || room.started_at)
          throw new Problem("This room is full.");
        const updated = check(
          await db
            .from("arcade_rooms")
            .update({
              players: [...room.players, player],
              version: room.version + 1,
            })
            .eq("id", room.id)
            .eq("version", room.version)
            .select("*")
            .maybeSingle(),
        );
        if (!updated)
          throw new Problem(
            "Someone else joined first. Try joining again.",
            409,
          );
        room = updated;
      }
      return reply({ id: room.id });
    }
    if (action === "room-ready") {
      const room = await getRoom(body.id, who);
      const players: Player[] = room.players;
      players.find((p) => p.owner === who.owner)!.ready = true;
      if (!room.started_at) {
        const started =
          players.length === 2 && players.every((p) => p.ready)
            ? new Date(Date.now() + 3000).toISOString()
            : null;
        const updated = check(
          await db
            .from("arcade_rooms")
            .update({ players, started_at: started, version: room.version + 1 })
            .eq("id", room.id)
            .eq("version", room.version)
            .select("id")
            .maybeSingle(),
        );
        if (!updated)
          throw new Problem("Room changed. Please press Ready again.", 409);
      }
      return reply({ ok: true });
    }
    if (action === "room") {
      const room = await getRoom(body.id, who);
      const me = (room.players as Player[]).find((p) => p.owner === who.owner)!;
      if (room.started_at) {
        const state = newMines();
        mineAction(state, 40, false, room.seed);
        check(
          await db
            .from("arcade_runs")
            .upsert(
              {
                id: me.runId,
                owner: who.owner,
                user_id: who.userId,
                game: "mines",
                seed: room.seed,
                state,
                score: state.cells.filter((c) => c.revealed && !c.mine).length,
                room_id: room.id,
                started_at: room.started_at,
              },
              { onConflict: "id", ignoreDuplicates: true },
            ),
        );
      }
      const runs =
        check(
          await db
            .from("arcade_runs")
            .select("id,score,won,finished_at")
            .eq("room_id", room.id),
        ) || [];
      const winner = runs
        .filter((r) => r.won)
        .sort(
          (a, b) => Date.parse(a.finished_at) - Date.parse(b.finished_at),
        )[0];
      return reply({
        id: room.id,
        startedAt: room.started_at,
        serverNow: new Date().toISOString(),
        expiresAt: room.expires_at,
        players: room.players.map((p: Player) => {
          const run = runs.find((r) => r.id === p.runId);
          return {
            name: p.name,
            me: p.owner === who.owner,
            ready: p.ready,
            progress: run?.score || 0,
            finished: !!run?.finished_at,
            won: !!run?.won,
            winner: winner?.id === p.runId,
          };
        }),
        run: room.started_at ? runView(await getRun(me.runId, who)) : null,
      });
    }
    throw new Problem("Unknown action.", 404);
  } catch (error) {
    if (error instanceof Problem)
      return reply({ error: error.message }, error.status);
    if (error instanceof SyntaxError)
      return reply({ error: "Invalid request." }, 400);
    if (
      error instanceof Error &&
      /Invalid|Replay|Finish|Game has finished/.test(error.message)
    )
      return reply({ error: error.message }, 400);
    console.error("Arcade request failed", error);
    return reply({ error: "Something went wrong. Please try again." }, 500);
  }
}
Deno.serve(handle);
