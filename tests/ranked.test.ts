import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mineAction,
  newMines,
  publicMines,
  random,
  newSnake,
  stepSnake,
  verifySnake,
  periodStart,
} from "../supabase/functions/_shared/rules.ts";

test("same Minesweeper seed and first tile give identical race boards", () => {
  const first = newMines(),
    second = newMines();
  mineAction(first, 40, false, 42);
  mineAction(second, 40, false, 42);
  assert.deepEqual(first, second);
  assert.equal(first.cells.filter((c) => c.mine).length, 10);
  assert.equal(first.cells[40].adjacent, 0);
  const safe = publicMines(first);
  assert.equal(
    safe.cells.some((c) => !c.revealed && (c.mine || c.adjacent)),
    false,
  );
});
test("flags before first click survive generation and cannot be revealed", () => {
  const game = newMines();
  mineAction(game, 0, true, 12);
  mineAction(game, 0, false, 12);
  assert.equal(game.started, false);
  mineAction(game, 40, false, 12);
  assert.equal(game.cells[0].flagged, true);
  assert.equal(game.cells[0].revealed, false);
});
test("mine win, loss and final reveal are authoritative", () => {
  const won = newMines();
  mineAction(won, 40, false, 52);
  won.cells.forEach((cell, index) => {
    if (!cell.mine) mineAction(won, index, false, 52);
  });
  assert.equal(won.won, true);
  assert.equal(publicMines(won).progress, 71);
  const lost = newMines();
  mineAction(lost, 40, false, 52);
  mineAction(
    lost,
    lost.cells.findIndex((c) => c.mine),
    false,
    52,
  );
  assert.equal(lost.over, true);
  assert.equal(lost.won, false);
  assert.equal(publicMines(lost).cells.filter((c) => c.mine).length, 10);
  assert.throws(() => mineAction(newMines(), -1, false, 1));
});
test("Snake replay derives score and rejects fabricated unfinished or accelerated runs", () => {
  const moves = Array(10).fill("right");
  assert.equal(verifySnake(42, moves, 1250).score, 1);
  assert.throws(() => verifySnake(42, moves, 0), /faster/);
  assert.throws(() => verifySnake(42, ["right"], 1000), /Finish/);
  assert.throws(() => verifySnake(42, ["left"], 1000), /Invalid/);
  assert.throws(() => verifySnake(42, [...moves, "right"], 3000), /finished/);
});
test("Snake replay and browser engine remain deterministic", () => {
  const first = newSnake(),
    second = newSnake(),
    a = random(42),
    b = random(42);
  for (let i = 0; i < 6; i++) {
    stepSnake(first, "right", a);
    stepSnake(second, "right", b);
  }
  assert.deepEqual(first, second);
});
test("leaderboard periods use UTC and Monday starts across year boundaries", () => {
  const now = new Date("2027-01-01T23:20:00-05:00");
  assert.equal(periodStart("today", now), "2027-01-02T00:00:00.000Z");
  assert.equal(periodStart("week", now), "2026-12-28T00:00:00.000Z");
  assert.equal(periodStart("month", now), "2027-01-01T00:00:00.000Z");
  assert.equal(periodStart("year", now), "2027-01-01T00:00:00.000Z");
});
