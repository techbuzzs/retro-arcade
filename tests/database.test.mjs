import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("database enforces private tables, publication and best-score period ranking", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      grant usage on schema public to anon,authenticated,service_role;`);
    await db.exec(
      await readFile(
        new URL(
          "../supabase/migrations/20260926174700_arcade_social.sql",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    // PGlite has no cron worker: capture the actual scheduled SQL, then execute it below.
    await db.exec(`create schema cron; create table cron.job(command text);
      create function cron.schedule(text,text,text) returns integer language plpgsql as $$
      begin insert into cron.job values($3); return 1; end $$;`);
    const retention = await readFile(
      new URL(
        "../supabase/migrations/20260926180638_arcade_retention.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(
      retention.replace("create extension if not exists pg_cron;", ""),
    );
    const a = "00000000-0000-4000-8000-000000000001",
      b = "00000000-0000-4000-8000-000000000002";
    await db.query("insert into auth.users(id) values ($1),($2)", [a, b]);
    await db.query(
      "insert into arcade_profiles(user_id,display_name,country) values ($1,'Alice','IN'),($2,'Bob','US')",
      [a, b],
    );
    async function run(
      user,
      game,
      score,
      elapsed,
      published,
      won,
      date,
      country,
    ) {
      await db.query(
        `insert into arcade_runs(owner,user_id,game,seed,score,elapsed_ms,published,won,finished_at,country)
        values($1,$2,$3,1,$4,$5,$6,$7,$8,$9)`,
        [
          `u:${user}`,
          user,
          game,
          score,
          elapsed,
          published,
          won,
          date,
          country,
        ],
      );
    }
    await run(a, "snake", 25, 20000, true, false, "2026-09-01", "IN");
    await run(a, "snake", 10, 10000, true, false, "2026-09-26", "IN");
    await run(a, "snake", 30, 40000, false, false, "2026-09-26", "IN");
    await run(b, "snake", 15, 15000, true, false, "2026-09-26", "US");
    let ranks = (
      await db.query(
        "select * from arcade_leaderboard('snake','1970-01-01',null)",
      )
    ).rows;
    assert.deepEqual(
      ranks.map((r) => [r.display_name, r.score]),
      [
        ["Alice", 25],
        ["Bob", 15],
      ],
    );
    ranks = (
      await db.query(
        "select * from arcade_leaderboard('snake','2026-09-26',null)",
      )
    ).rows;
    assert.deepEqual(
      ranks.map((r) => [r.display_name, r.score]),
      [
        ["Bob", 15],
        ["Alice", 10],
      ],
    );
    ranks = (
      await db.query(
        "select * from arcade_leaderboard('snake','1970-01-01','IN')",
      )
    ).rows;
    assert.equal(ranks.length, 1);
    assert.equal(ranks[0].score, 25);
    await run(a, "mines", 71, 12000, true, true, "2026-09-26", "IN");
    await run(a, "mines", 71, 9000, true, true, "2026-09-26", "IN");
    await run(b, "mines", 0, 500, true, false, "2026-09-26", "US");
    ranks = (
      await db.query(
        "select * from arcade_leaderboard('mines','1970-01-01',null)",
      )
    ).rows;
    assert.equal(ranks.length, 1);
    assert.equal(ranks[0].elapsed_ms, 9000);
    await assert.rejects(
      db.query(
        "insert into arcade_runs(owner,game,seed,published,finished_at) values('g:test','snake',1,true,now())",
      ),
    );
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      await assert.rejects(
        db.query("select * from arcade_runs"),
        /permission denied/,
      );
      await assert.rejects(
        db.query("select * from arcade_rooms"),
        /permission denied/,
      );
      await assert.rejects(
        db.query("select * from arcade_leaderboard('snake','1970-01-01',null)"),
        /permission denied/,
      );
      await db.exec("reset role");
    }
    await db.exec("set role service_role");
    assert.equal(
      (await db.query("select arcade_rate_limit('test',1,60) allowed")).rows[0]
        .allowed,
      true,
    );
    assert.equal(
      (await db.query("select arcade_rate_limit('test',1,60) allowed")).rows[0]
        .allowed,
      false,
    );
    await db.exec("reset role");
    await db.exec(
      "update arcade_runs set expires_at=now()-interval '1 day'; update arcade_limits set touched_at=now()-interval '3 days';",
    );
    await db.exec(
      (await db.query("select command from cron.job")).rows[0].command,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from arcade_runs where not published",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from arcade_runs where published",
        )
      ).rows[0].n,
      6,
    );
    assert.equal(
      (await db.query("select count(*)::int n from arcade_limits")).rows[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});
