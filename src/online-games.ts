import {
  api,
  ApiError,
  currentUser,
  errorMessage,
  notify,
  resultPanel,
  type Run,
  type Room,
} from "./platform";
import {
  newSnake,
  stepSnake,
  random,
  opposite,
  newMines,
  mineAction,
  publicMines,
  SNAKE_TICK_MS,
  MAX_TICKS,
  type Direction,
} from "../supabase/functions/_shared/rules.ts";

type Helpers = {
  toolbar: (name: string, text: string) => string;
  wireSound: () => void;
  beep: (tone?: number, duration?: number) => void;
};
function readBest(key: string) {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
}
function saveBest(key: string, value: number) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* optional */
  }
}
function seed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

export function mountOnlineSnake(stage: HTMLElement, helpers: Helpers) {
  stage.innerHTML = `${helpers.toolbar("Snake", "Eat the pixels. Avoid the walls and yourself.")}<div class="action-strip"><div><span>SCORE</span><b id="snake-score">000</b></div><div><span>DEVICE BEST</span><b id="snake-best">000</b></div><p id="snake-status" role="status">Press Start or an arrow key.</p><button class="primary compact" id="snake-start">START</button></div><div class="snake-wrap"><div class="snake-board" role="img" aria-label="Snake game board"></div><div class="dpad" aria-label="Snake direction controls"><button data-dir="up" aria-label="Move up">↑</button><button data-dir="left" aria-label="Move left">←</button><button data-dir="down" aria-label="Move down">↓</button><button data-dir="right" aria-label="Move right">→</button></div><p class="hint">Arrow keys or WASD · Space to pause · Pauses when you leave the tab</p><div class="result-publication" role="status"></div></div>`;
  helpers.wireSound();
  const board = stage.querySelector<HTMLElement>(".snake-board")!,
    status = stage.querySelector<HTMLElement>("#snake-status")!,
    button = stage.querySelector<HTMLButtonElement>("#snake-start")!,
    result = stage.querySelector<HTMLElement>(".result-publication")!;
  let state = newSnake(),
    rng = random(seed()),
    queued: Direction = "right",
    best = readBest("retro-arcade:snake-best"),
    run: Run | null = null;
  let moves: Direction[] = [],
    playing = false,
    loading = false,
    begun = false,
    disposed = false,
    loop: ReturnType<typeof setInterval> | undefined;
  let generation = 0;
  board.style.setProperty("--grid", "18");
  for (let i = 0; i < 324; i++) board.append(document.createElement("i"));
  function draw() {
    Array.from(board.children).forEach((c) => (c.className = ""));
    state.body.forEach(
      (p, i) =>
        (board.children[p.y * 18 + p.x].className = i
          ? "snake-body"
          : "snake-head"),
    );
    if (state.food)
      board.children[state.food.y * 18 + state.food.x].className = "snake-food";
    stage.querySelector("#snake-score")!.textContent = String(
      state.score,
    ).padStart(3, "0");
    stage.querySelector("#snake-best")!.textContent = String(best).padStart(
      3,
      "0",
    );
  }
  function pause() {
    if (!playing) return;
    playing = false;
    clearInterval(loop);
    button.textContent = "RESUME";
    status.textContent = "Paused.";
  }
  async function finish() {
    playing = false;
    clearInterval(loop);
    button.textContent = "PLAY AGAIN";
    const personalBest = state.score > best;
    if (personalBest) {
      best = state.score;
      saveBest("retro-arcade:snake-best", best);
    }
    status.textContent = `${state.won ? "Board filled!" : "Game over."}${personalBest ? " New device best!" : ""}`;
    helpers.beep(state.won ? 720 : 150, 0.2);
    draw();
    if (!run) {
      result.textContent = currentUser
        ? "Practice run · no leaderboard submission."
        : "Guest game · not saved to history or leaderboards.";
      return;
    }
    const finishedRun = run,
      replay = [...moves],
      token = generation;
    const submit = () =>
      api<Run>("snake-finish", { id: finishedRun.id, moves: replay });
    result.textContent = "Checking your result…";
    try {
      const saved = await submit();
      if (!disposed && token === generation) resultPanel(result, saved);
    } catch (error) {
      if (!disposed && token === generation) {
        notify(errorMessage(error));
        resultPanel(result, null, submit);
      }
    }
  }
  function tick() {
    const before = state.score;
    moves.push(queued);
    stepSnake(state, queued, rng);
    if (moves.length === MAX_TICKS) state.over = true;
    if (state.score > before) helpers.beep(620);
    draw();
    if (state.over) void finish();
  }
  async function toggle() {
    if (loading || disposed) return;
    if (playing) {
      pause();
      return;
    }
    if (!begun || state.over) {
      generation++;
      result.replaceChildren();
      state = newSnake();
      queued = "right";
      moves = [];
      run = null;
      rng = random(seed());
      if (currentUser) {
        loading = true;
        button.disabled = true;
        status.textContent = "Preparing your ranked run…";
        try {
          run = await api<Run>("start", { game: "snake" });
          rng = random(run.seed!);
        } catch (error) {
          status.textContent = `${errorMessage(error)} Press Start to retry.`;
          loading = false;
          button.disabled = false;
          begun = false;
          return;
        }
        loading = false;
        button.disabled = false;
        if (disposed) return;
      }
      begun = true;
    }
    playing = true;
    status.textContent = run
      ? "Ranked run · keep moving."
      : "Guest run · just for fun.";
    button.textContent = "PAUSE";
    loop = setInterval(tick, SNAKE_TICK_MS);
    draw();
  }
  function steer(direction: Direction) {
    if (!begun || state.over) {
      void toggle();
      return;
    }
    if (opposite[state.direction] !== direction) queued = direction;
    if (!playing) void toggle();
  }
  const key = (event: KeyboardEvent) => {
    if (
      document.querySelector("dialog[open]") ||
      (event.target instanceof HTMLElement &&
        event.target.closest("input, select, textarea"))
    )
      return;
    const direction = (
      {
        ArrowUp: "up",
        w: "up",
        W: "up",
        ArrowDown: "down",
        s: "down",
        S: "down",
        ArrowLeft: "left",
        a: "left",
        A: "left",
        ArrowRight: "right",
        d: "right",
        D: "right",
      } as Record<string, Direction>
    )[event.key];
    if (direction) {
      event.preventDefault();
      steer(direction);
    }
    if (
      event.code === "Space" &&
      !(event.target instanceof HTMLButtonElement)
    ) {
      event.preventDefault();
      if (!event.repeat) void toggle();
    }
  };
  const visibility = () => {
    if (document.hidden) pause();
  };
  window.addEventListener("keydown", key);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("arcade:modal", pause);
  stage
    .querySelectorAll<HTMLButtonElement>("[data-dir]")
    .forEach((b) => (b.onclick = () => steer(b.dataset.dir as Direction)));
  button.onclick = () => void toggle();
  draw();
  return () => {
    disposed = true;
    clearInterval(loop);
    window.removeEventListener("keydown", key);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("arcade:modal", pause);
  };
}

export function mountOnlineMines(stage: HTMLElement, helpers: Helpers) {
  stage.innerHTML = `${helpers.toolbar("Minesweeper", "Clear the 9 × 9 field, or race a friend on the same board.")}<div class="room-tools"><button id="create-room">Race a friend</button><p>Share an invitation. No login needed.</p></div><section class="room-panel" hidden aria-label="Multiplayer room"></section><div class="action-strip"><div><span>MINES</span><b id="mines-left">010</b></div><div><span>TIME</span><b id="mine-time">0.0s</b></div><div><span>SAFE TILES</span><b id="mine-progress">0/71</b></div><button class="flag-button" id="flag-mode" aria-pressed="false">⚑ Flag mode</button><button class="primary compact" id="mine-new">NEW FIELD</button></div><div class="mine-wrap"><div class="mine-board" aria-label="Minesweeper board"></div><p class="game-status" id="mine-status" role="status">Pick any tile to begin. Your first move is safe.</p><p class="community-help">Right-click to flag, or turn on Flag mode for touch controls.</p><div class="result-publication" role="status"></div></div>`;
  helpers.wireSound();
  const board = stage.querySelector<HTMLElement>(".mine-board")!,
    status = stage.querySelector<HTMLElement>("#mine-status")!,
    result = stage.querySelector<HTMLElement>(".result-publication")!,
    roomPanel = stage.querySelector<HTMLElement>(".room-panel")!;
  let local = newMines(),
    localSeed = seed(),
    run: Run | null = null,
    view = publicMines(local),
    flagMode = false,
    busy = false,
    disposed = false,
    generation = 0;
  let startTime: number | null = null,
    finishMs: number | null = null,
    room: Room | null = null,
    roomId: string | null = null,
    poll: ReturnType<typeof setTimeout> | undefined,
    offset = 0;
  let publishedFor = "",
    guestGame = !currentUser;
  function draw() {
    const focused = board.contains(document.activeElement)
      ? Number((document.activeElement as HTMLElement).dataset.index)
      : null;
    board.replaceChildren();
    view.cells.forEach((cell, i) => {
      const b = document.createElement("button");
      b.dataset.index = String(i);
      b.className = `mine-cell ${cell.revealed ? "revealed" : ""} ${cell.mine ? "mine" : ""}`;
      b.textContent = cell.mine
        ? "✦"
        : cell.flagged
          ? "⚑"
          : cell.revealed && cell.adjacent
            ? String(cell.adjacent)
            : "";
      if (cell.revealed) b.dataset.count = String(cell.adjacent);
      b.setAttribute(
        "aria-label",
        `Tile ${i + 1}, ${cell.mine ? "mine" : cell.flagged ? "flagged" : cell.revealed ? `${cell.adjacent} nearby mines` : "hidden"}`,
      );
      b.setAttribute(
        "aria-disabled",
        String(
          view.over ||
            busy ||
            (!!roomId &&
              (!room?.startedAt ||
                Date.parse(room.startedAt) > Date.now() + offset)),
        ),
      );
      b.onclick = () => void act(i, flagMode);
      b.oncontextmenu = (event) => {
        event.preventDefault();
        void act(i, true);
      };
      board.append(b);
    });
    if (focused !== null)
      (board.children[focused] as HTMLElement)?.focus({ preventScroll: true });
    stage.querySelector("#mines-left")!.textContent = String(
      10 - view.cells.filter((c) => c.flagged).length,
    ).padStart(3, "0");
    stage.querySelector("#mine-progress")!.textContent = `${view.progress}/71`;
  }
  function accept(next: Run) {
    if (run && run.id === next.id && next.version < run.version) return;
    run = next;
    view = next.board!;
    startTime = next.startedAt ? Date.parse(next.startedAt) : null;
    finishMs = next.elapsedMs;
    draw();
    if (view.over) {
      status.textContent = view.won
        ? `Field cleared in ${(finishMs! / 1000).toFixed(2)}s!`
        : "Mine hit. Try a new field.";
      if (publishedFor !== next.id || next.published) {
        resultPanel(result, next);
        publishedFor = next.id;
      }
    }
  }
  async function act(index: number, flag: boolean) {
    if (
      busy ||
      disposed ||
      view.over ||
      (roomId &&
        (!room?.startedAt || Date.parse(room.startedAt) > Date.now() + offset))
    )
      return;
    if ((!flag && view.cells[index].flagged) || view.cells[index].revealed)
      return;
    const token = generation;
    if (guestGame && !roomId) {
      mineAction(local, index, flag, localSeed);
      view = publicMines(local);
      if (local.started && !startTime) startTime = Date.now();
      if (view.over) {
        finishMs = Date.now() - startTime!;
        status.textContent = view.won
          ? "Field cleared!"
          : "Mine hit. Try a new field.";
        resultPanel(result, null);
      } else
        status.textContent = local.started
          ? "Clear every safe tile."
          : "Pick any tile to begin.";
      helpers.beep(view.over && !view.won ? 130 : 460);
      draw();
      return;
    }
    busy = true;
    board.setAttribute("aria-busy", "true");
    try {
      if (!run) {
        const started = await api<Run>("start", { game: "mines" });
        if (disposed || token !== generation) return;
        run = started;
      }
      const next = await api<Run>("mine-move", {
        id: run.id,
        index,
        flag,
        version: run.version,
      });
      if (disposed || token !== generation) return;
      accept(next);
      if (!view.over) status.textContent = "Clear every safe tile.";
      helpers.beep(view.over && !view.won ? 130 : 460);
    } catch (error) {
      if (disposed || token !== generation) return;
      status.textContent = errorMessage(error);
      if (run) {
        try {
          const latest = await api<Run>("run", { id: run.id });
          if (!disposed && token === generation) accept(latest);
        } catch {
          /* Keep last confirmed board; next click retries. */
        }
      }
    } finally {
      if (token === generation) {
        busy = false;
        board.setAttribute("aria-busy", "false");
        draw();
      }
    }
  }
  function reset() {
    generation++;
    local = newMines();
    localSeed = seed();
    run = null;
    view = publicMines(local);
    startTime = null;
    finishMs = null;
    publishedFor = "";
    busy = false;
    guestGame = !currentUser;
    result.replaceChildren();
    status.textContent = "Pick any tile to begin. Your first move is safe.";
    draw();
  }
  let countdown = false;
  function renderRoom() {
    if (!room) return;
    countdown =
      !!room.startedAt && Date.parse(room.startedAt) > Date.now() + offset;
    const winner = room.players.find((p) => p.winner);
    roomPanel.querySelector(".room-players")!.replaceChildren(
      ...room.players.map((p) => {
        const item = document.createElement("p");
        item.textContent = `${p.name}${p.me ? " (you)" : ""} · ${p.finished ? (p.won ? "cleared" : "mine hit") : room!.startedAt ? `${p.progress}/71 safe` : p.ready ? "ready" : "not ready"}`;
        return item;
      }),
    );
    const info = roomPanel.querySelector(".room-state")!;
    info.textContent = winner
      ? `${winner.name}${winner.me ? " (you)" : ""} won the race!`
      : room.players.every((p) => p.finished)
        ? "Both players hit a mine. Create a room for a rematch."
        : room.startedAt
          ? Date.parse(room.startedAt) > Date.now() + offset
            ? "Starting together in a moment…"
            : "Race on! First clear wins."
          : room.players.length < 2
            ? "Waiting for a friend to join…"
            : "Both players: press Ready to start.";
    const ready = roomPanel.querySelector<HTMLButtonElement>("#room-ready")!;
    ready.disabled =
      !!room.startedAt || !!room.players.find((p) => p.me)?.ready;
    ready.textContent = room.players.find((p) => p.me)?.ready
      ? "Ready ✓"
      : "Ready";
    if (!view.over && !busy)
      status.textContent = room.startedAt
        ? countdown
          ? "Get ready…"
          : "Clear every safe tile. First clear wins."
        : "Waiting for the race to start.";
  }
  async function refreshRoom(token: number) {
    if (!roomId || disposed || token !== generation) return;
    try {
      const next = await api<Room>("room", { id: roomId });
      if (disposed || token !== generation) return;
      room = next;
      offset = Date.parse(next.serverNow) - Date.now();
      if (next.run) accept(next.run);
      else draw();
      renderRoom();
    } catch (error) {
      if (disposed || token !== generation) return;
      roomPanel.querySelector(".room-state")!.textContent =
        `${errorMessage(error)} Reconnecting…`;
      if (error instanceof ApiError && [401, 403, 410].includes(error.status)) {
        roomPanel.querySelector(".room-state")!.textContent = error.message;
        return;
      }
    }
    if (!disposed && token === generation)
      poll = setTimeout(() => void refreshRoom(token), 2000);
  }
  async function enterRoom(id?: string) {
    if (busy) return;
    const token = generation;
    busy = true;
    status.textContent = id ? "Joining the race…" : "Creating an invitation…";
    stage.querySelector<HTMLButtonElement>("#mine-new")!.disabled = true;
    const create = stage.querySelector<HTMLButtonElement>("#create-room")!;
    create.disabled = true;
    try {
      const response = await api<{ id: string }>(
        id ? "room-join" : "room-create",
        id ? { id } : {},
      );
      if (disposed || token !== generation) return;
      reset();
      roomId = response.id;
      guestGame = false;
      const url = new URL(location.href);
      url.searchParams.set("room", roomId);
      url.hash = "";
      history.replaceState(null, "", url);
      roomPanel.hidden = false;
      roomPanel.innerHTML =
        '<p class="room-state" role="status">Loading room…</p><div class="room-players"></div><label>Invitation link<input id="room-link" readonly aria-label="Invitation link"></label><div class="room-buttons"><button id="copy-room">Copy invitation</button><button id="room-ready">Ready</button><button id="room-leave">Leave room</button></div><p class="community-help">Same board, separate moves, shared countdown. Invitations expire after two hours. Leaving the tab keeps your place; use this link to reconnect in the same browser.</p>';
      roomPanel.querySelector<HTMLInputElement>("#room-link")!.value =
        url.toString();
      roomPanel.querySelector<HTMLButtonElement>("#copy-room")!.onclick =
        async () => {
          try {
            await navigator.clipboard.writeText(url.toString());
            notify("Invitation copied.");
          } catch {
            roomPanel.querySelector<HTMLInputElement>("#room-link")!.select();
            notify("Select and copy the invitation link.");
          }
        };
      roomPanel.querySelector<HTMLButtonElement>("#room-ready")!.onclick =
        async () => {
          const ready =
            roomPanel.querySelector<HTMLButtonElement>("#room-ready")!;
          ready.disabled = true;
          try {
            await api("room-ready", { id: roomId });
            clearTimeout(poll);
            await refreshRoom(generation);
          } catch (error) {
            notify(errorMessage(error));
            ready.disabled = false;
          }
        };
      roomPanel.querySelector<HTMLButtonElement>("#room-leave")!.onclick =
        leaveRoom;
      stage.querySelector<HTMLButtonElement>("#mine-new")!.disabled = true;
      status.textContent = "Waiting for the race to start.";
      await refreshRoom(generation);
    } catch (error) {
      status.textContent = errorMessage(error);
      create.disabled = false;
      stage.querySelector<HTMLButtonElement>("#mine-new")!.disabled = false;
    } finally {
      busy = false;
    }
  }
  function leaveRoom() {
    clearTimeout(poll);
    roomId = null;
    room = null;
    offset = 0;
    roomPanel.hidden = true;
    const url = new URL(location.href);
    url.searchParams.delete("room");
    history.replaceState(null, "", url);
    stage.querySelector<HTMLButtonElement>("#create-room")!.disabled = false;
    stage.querySelector<HTMLButtonElement>("#mine-new")!.disabled = false;
    reset();
  }
  const timer = setInterval(() => {
    stage.querySelector("#mine-time")!.textContent =
      `${((finishMs ?? (startTime ? Math.max(0, Date.now() + offset - startTime) : 0)) / 1000).toFixed(1)}s`;
    if (
      countdown &&
      room?.startedAt &&
      Date.parse(room.startedAt) <= Date.now() + offset
    ) {
      renderRoom();
      draw();
    }
  }, 100);
  stage.querySelector<HTMLButtonElement>("#create-room")!.onclick = () =>
    void enterRoom();
  stage.querySelector<HTMLButtonElement>("#mine-new")!.onclick = reset;
  stage.querySelector<HTMLButtonElement>("#flag-mode")!.onclick = (event) => {
    flagMode = !flagMode;
    const b = event.currentTarget as HTMLButtonElement;
    b.classList.toggle("active", flagMode);
    b.setAttribute("aria-pressed", String(flagMode));
  };
  draw();
  const invitation = new URL(location.href).searchParams.get("room");
  if (invitation) void enterRoom(invitation);
  return () => {
    disposed = true;
    generation++;
    clearInterval(timer);
    clearTimeout(poll);
  };
}
