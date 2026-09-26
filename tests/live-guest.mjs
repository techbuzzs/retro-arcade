// Explicit integration check against the configured project's guest API.
import assert from "node:assert/strict";
const endpoint = "https://oomvynukzgictulhulac.supabase.co/functions/v1/arcade";
async function call(action, body = {}, token, expected = 200) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "x-guest-token": token } : {}),
    },
    body: JSON.stringify({ ...body, action }),
  });
  const data = await response.json();
  assert.equal(response.status, expected, JSON.stringify(data));
  return data;
}
const host = (await call("guest")).token,
  friend = (await call("guest")).token,
  stranger = (await call("guest")).token;
const room = await call("room-create", {}, host);
await call("room-join", { id: room.id }, friend);
await call("room-join", { id: room.id }, stranger, 400);
await call("room", { id: room.id }, stranger, 403);
await call("room-ready", { id: room.id }, host);
await call("room-ready", { id: room.id }, friend);
const first = await call("room", { id: room.id }, host),
  second = await call("room", { id: room.id }, friend);
assert.equal(first.players.length, 2);
assert.equal(first.startedAt, second.startedAt);
assert.deepEqual(first.run.board, second.run.board);
assert.equal(
  first.run.board.cells.some((c) => !c.revealed && (c.mine || c.adjacent)),
  false,
);
await call("run", { id: first.run.id }, stranger, 404);
await call("publish", { id: first.run.id }, host, 401);
await call("history", {}, host, 401);
await new Promise((resolve) =>
  setTimeout(
    resolve,
    Math.max(0, Date.parse(first.startedAt) - Date.now() + 100),
  ),
);
const hidden = first.run.board.cells.findIndex((c) => !c.revealed);
const moved = await call(
  "mine-move",
  { id: first.run.id, index: hidden, flag: true, version: first.run.version },
  host,
);
assert.equal(moved.board.cells[hidden].flagged, true);
await call(
  "mine-move",
  { id: first.run.id, index: hidden, flag: true, version: first.run.version },
  host,
  409,
);
await call("profile", {}, `${host}bad`, 401);
const board = await call("leaderboard", { game: "snake", period: "all" });
assert.ok(Array.isArray(board.entries));
console.log(
  "Live guest checks passed: invite, join, capacity, shared start/board, ownership, flags, stale moves, publication denial, leaderboard.",
);
