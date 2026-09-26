export type Game = "snake" | "mines";
export type Direction = "up" | "down" | "left" | "right";
export type Point = { x: number; y: number };
export const SNAKE_TICK_MS = 125;
export const MAX_TICKS = 14400;
export function random(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
export type Snake = {
  body: Point[];
  direction: Direction;
  food: Point | null;
  score: number;
  over: boolean;
  won: boolean;
};
export function newSnake(): Snake {
  return {
    body: [
      { x: 8, y: 9 },
      { x: 7, y: 9 },
      { x: 6, y: 9 },
    ],
    direction: "right",
    food: { x: 13, y: 9 },
    score: 0,
    over: false,
    won: false,
  };
}
export const opposite: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};
export function stepSnake(
  state: Snake,
  direction: Direction,
  rng: () => number,
) {
  if (state.over) throw new Error("Game has finished");
  if (
    !Object.hasOwn(opposite, direction) ||
    opposite[state.direction] === direction
  )
    throw new Error("Invalid turn");
  const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[
    direction
  ];
  const head = { x: state.body[0].x + delta[0], y: state.body[0].y + delta[1] };
  const ate = head.x === state.food?.x && head.y === state.food?.y;
  const body = ate ? state.body : state.body.slice(0, -1);
  if (
    head.x < 0 ||
    head.y < 0 ||
    head.x >= 18 ||
    head.y >= 18 ||
    body.some((p) => p.x === head.x && p.y === head.y)
  ) {
    state.over = true;
    return;
  }
  state.direction = direction;
  state.body = [head, ...body];
  if (ate) {
    state.score++;
    const free: Point[] = [];
    for (let y = 0; y < 18; y++)
      for (let x = 0; x < 18; x++)
        if (!state.body.some((p) => p.x === x && p.y === y))
          free.push({ x, y });
    state.food = free.length ? free[Math.floor(rng() * free.length)] : null;
    state.won = !free.length;
    state.over = state.won;
  }
}
export function verifySnake(seed: number, moves: unknown, elapsed: number) {
  if (!Array.isArray(moves) || moves.length < 1 || moves.length > MAX_TICKS)
    throw new Error("Invalid replay length");
  if (elapsed + 500 < moves.length * SNAKE_TICK_MS)
    throw new Error("Replay is faster than game speed");
  const state = newSnake(),
    rng = random(seed);
  for (const move of moves) stepSnake(state, move as Direction, rng);
  if (moves.length === MAX_TICKS) state.over = true;
  if (!state.over) throw new Error("Finish your run first");
  return state;
}
export type MineCell = {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
};
export type Mines = {
  cells: MineCell[];
  started: boolean;
  over: boolean;
  won: boolean;
};
export function neighbors(index: number) {
  const x = index % 9,
    y = Math.floor(index / 9),
    result: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx,
        ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < 9 && ny < 9)
        result.push(ny * 9 + nx);
    }
  return result;
}
export function newMines(): Mines {
  return {
    cells: Array.from({ length: 81 }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
    started: false,
    over: false,
    won: false,
  };
}
export function mineAction(
  state: Mines,
  index: number,
  flag: boolean,
  seed: number,
) {
  if (!Number.isInteger(index) || index < 0 || index >= 81)
    throw new Error("Invalid tile");
  if (state.over) return;
  const cell = state.cells[index];
  if (cell.revealed) return;
  if (flag) {
    cell.flagged = !cell.flagged;
    return;
  }
  if (cell.flagged) return;
  if (!state.started) {
    const rng = random(seed),
      safe = new Set([index, ...neighbors(index)]);
    const choices = state.cells.map((_, i) => i).filter((i) => !safe.has(i));
    for (let i = 0; i < 10; i++)
      state.cells[
        choices.splice(Math.floor(rng() * choices.length), 1)[0]
      ].mine = true;
    state.cells.forEach(
      (c, i) =>
        (c.adjacent = neighbors(i).filter((n) => state.cells[n].mine).length),
    );
    state.started = true;
  }
  if (cell.mine) {
    cell.revealed = true;
    state.over = true;
    return;
  }
  const stack = [index],
    seen = new Set<number>();
  while (stack.length) {
    const current = stack.pop()!,
      c = state.cells[current];
    if (seen.has(current) || c.mine || c.flagged) continue;
    seen.add(current);
    c.revealed = true;
    if (!c.adjacent) stack.push(...neighbors(current));
  }
  state.won = state.cells.every((c) => c.mine || c.revealed);
  state.over = state.won;
}
// Hidden mines and adjacent counts must never leave the server while a game is live.
export function publicMines(state: Mines) {
  return {
    started: state.started,
    over: state.over,
    won: state.won,
    progress: state.cells.filter((c) => c.revealed && !c.mine).length,
    cells: state.cells.map((c) => ({
      flagged: c.flagged,
      revealed: c.revealed,
      mine: state.over ? c.mine : c.revealed && c.mine,
      adjacent: c.revealed ? c.adjacent : 0,
    })),
  };
}
export type Period = "all" | "today" | "week" | "month" | "year";
export function periodStart(period: Period, now = new Date()) {
  if (period === "all") return "1970-01-01T00:00:00.000Z";
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  if (period === "week")
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  if (period === "month") start.setUTCDate(1);
  if (period === "year") {
    start.setUTCMonth(0, 1);
  }
  return start.toISOString();
}
