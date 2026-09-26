import "./style.css";
import "./community.css";
import { setupCommunity } from "./community";
import { mountOnlineMines, mountOnlineSnake } from "./online-games";
import { bestMove, result, type Board, type Mark } from "./game";

type GameId = "tic" | "snake" | "mines";
type Theme = "system" | "dark" | "light";
const root = document.querySelector<HTMLDivElement>("#app")!;

root.innerHTML = `<header class="topbar"><a class="brand" href="./" aria-label="Retro Arcade home"><span class="brand-icon">✳</span><span>RETRO</span><em>ARCADE</em></a><span class="edition">VOL. 02 / THREE CLASSICS</span><button id="theme" class="icon-button" aria-label="Change color theme"></button></header><main><section class="intro"><span class="eyebrow">PICK A CLASSIC</span><h1>RETRO<span>.</span>ARCADE</h1><p>Quick games. Sharp pixels. One more round.</p></section><nav class="game-tabs" aria-label="Choose a game"><button class="game-tab active" data-game="tic"><span class="tab-art">× ○</span><span><b>Tic Tac Toe</b><small>OUTSMART THE GRID</small></span><i>01</i></button><button class="game-tab" data-game="snake"><span class="tab-art snake-art">●••</span><span><b>Snake</b><small>GROW. DON'T CRASH.</small></span><i>02</i></button><button class="game-tab" data-game="mines"><span class="tab-art">✦</span><span><b>Minesweeper</b><small>CLEAR THE FIELD</small></span><i>03</i></button></nav><section id="game-stage" class="game-stage"></section></main><footer><span>NO COINS. JUST GOOD TIMES.</span><a href="https://github.com/techbuzzs/retro-arcade" target="_blank" rel="noopener noreferrer">VIEW ON GITHUB ↗</a><span>RETRO ARCADE © ${new Date().getFullYear()}</span></footer>`;

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
const stage = $("#game-stage");
let cleanup = () => {};
let sound = false;
let audio: AudioContext | undefined;

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "") as T;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be unavailable. */
  }
}
function beep(tone = 360, duration = 0.08) {
  if (!sound) return;
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "square";
    oscillator.frequency.value = tone;
    gain.gain.setValueAtTime(0.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch {
    /* Sound is optional. */
  }
}

let theme = read<Theme>("retro-arcade:theme", "system");
const themeButton = $("#theme");
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  themeButton.textContent =
    theme === "light" ? "☀ Light" : theme === "dark" ? "◐ Dark" : "◒ System";
  themeButton.setAttribute(
    "aria-label",
    `Color theme: ${theme}. Activate to change.`,
  );
}
themeButton.onclick = () => {
  theme = theme === "system" ? "light" : theme === "light" ? "dark" : "system";
  write("retro-arcade:theme", theme);
  applyTheme();
};
applyTheme();

document
  .querySelectorAll<HTMLButtonElement>(".game-tab")
  .forEach(
    (button) =>
      (button.onclick = () => selectGame(button.dataset.game as GameId)),
  );
function selectGame(game: GameId) {
  cleanup();
  cleanup = () => {};
  document.querySelectorAll(".game-tab").forEach((tab) => {
    const selected = (tab as HTMLElement).dataset.game === game;
    tab.classList.toggle("active", selected);
    tab.setAttribute("aria-pressed", String(selected));
  });
  if (game === "tic") mountTic();
  if (game === "snake")
    cleanup = mountOnlineSnake(stage, { toolbar, wireSound, beep });
  if (game === "mines")
    cleanup = mountOnlineMines(stage, { toolbar, wireSound, beep });
}
function toolbar(title: string, subtitle: string) {
  return `<div class="stage-head"><div><span class="eyebrow">NOW PLAYING</span><h2>${title}</h2><p>${subtitle}</p></div><button class="sound-button" aria-pressed="${sound}">${sound ? "Sound on" : "Sound off"}</button></div>`;
}
function wireSound() {
  const button = $<HTMLButtonElement>(".sound-button");
  button.onclick = () => {
    sound = !sound;
    button.textContent = sound ? "Sound on" : "Sound off";
    button.setAttribute("aria-pressed", String(sound));
    beep(520);
  };
}

function mountTic() {
  type Scores = { X: number; O: number; draw: number };
  let mode: "cpu" | "friend" = "cpu",
    board: Board = Array(9).fill(null),
    turn: Mark = "X",
    round = 1,
    timer: ReturnType<typeof setTimeout> | undefined;
  let scores = read<Scores>("retro-arcade:tic:cpu", { X: 0, O: 0, draw: 0 });
  stage.innerHTML = `${toolbar("Tic Tac Toe", "Three in a row. You know the drill.")}<div class="tic-layout"><aside class="side-panel"><span class="panel-label">PICK YOUR OPPONENT</span><button class="choice active" data-mode="cpu"><b>VS COMPUTER</b><small>Challenge the machine</small></button><button class="choice" data-mode="friend"><b>VS A FRIEND</b><small>Two players, one screen</small></button><div class="score-row"><div><small id="x-name">YOU / X</small><b id="score-x">00</b></div><div><small id="o-name">COMPUTER / O</small><b id="score-o">00</b></div><div><small>DRAWS</small><b id="score-draw">00</b></div></div><button class="text-button" id="reset-tic">↺ Reset scores</button></aside><div class="play-panel"><div class="play-meta"><span>PLAYER <b id="turn-mark">X</b></span><span id="round-label">ROUND 01</span></div><div class="tic-board" aria-label="Tic Tac Toe board"></div><p class="game-status" id="tic-status" role="status"></p><button class="primary" id="new-round">NEW ROUND <span>↗</span></button></div></div>`;
  wireSound();
  const boardEl = $(".tic-board");
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement("button");
    cell.className = "tic-cell";
    cell.onclick = () => play(i);
    boardEl.append(cell);
  }
  const persist = () => write(`retro-arcade:tic:${mode}`, scores);
  function render() {
    const outcome = result(board);
    const thinking = mode === "cpu" && turn === "O" && !outcome.winner;
    Array.from(boardEl.children).forEach((el, i) => {
      const cell = el as HTMLButtonElement;
      cell.textContent = board[i] || "";
      cell.className = `tic-cell ${board[i]?.toLowerCase() || ""} ${outcome.line.includes(i) ? "winner" : ""}`;
      cell.disabled = !!board[i] || !!outcome.winner || thinking;
      cell.setAttribute(
        "aria-label",
        `Row ${Math.floor(i / 3) + 1}, column ${(i % 3) + 1}: ${board[i] || "empty"}`,
      );
    });
    $("#tic-status").textContent =
      outcome.winner === "draw"
        ? "A perfect standoff."
        : outcome.winner
          ? `${outcome.winner === "X" ? (mode === "cpu" ? "You win" : "Player X wins") : mode === "cpu" ? "Computer wins" : "Player O wins"}!`
          : thinking
            ? "Computer is thinking…"
            : mode === "cpu"
              ? "Your turn. Pick a square."
              : `Player ${turn}, your move.`;
    $("#turn-mark").textContent = outcome.winner ? "—" : turn;
    $("#round-label").textContent = `ROUND ${String(round).padStart(2, "0")}`;
    (["X", "O", "draw"] as const).forEach(
      (key) =>
        ($(`#score-${key.toLowerCase()}`).textContent = String(
          scores[key],
        ).padStart(2, "0")),
    );
    $("#x-name").textContent = mode === "cpu" ? "YOU / X" : "PLAYER ONE / X";
    $("#o-name").textContent =
      mode === "cpu" ? "COMPUTER / O" : "PLAYER TWO / O";
  }
  function place(i: number) {
    board[i] = turn;
    const outcome = result(board);
    beep(outcome.winner ? 660 : 360);
    if (outcome.winner) {
      scores[outcome.winner]++;
      persist();
    } else turn = turn === "X" ? "O" : "X";
    render();
  }
  function play(i: number) {
    if (board[i] || result(board).winner || (mode === "cpu" && turn === "O"))
      return;
    place(i);
    if (mode === "cpu" && turn === "O" && !result(board).winner)
      timer = setTimeout(() => {
        const move = bestMove(board);
        if (move >= 0) place(move);
      }, 360);
  }
  function restart() {
    clearTimeout(timer);
    board = Array(9).fill(null);
    turn = "X";
    render();
  }
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach(
    (button) =>
      (button.onclick = () => {
        const next = button.dataset.mode as "cpu" | "friend";
        if (mode === next) return;
        mode = next;
        round = 1;
        scores = read<Scores>(`retro-arcade:tic:${mode}`, {
          X: 0,
          O: 0,
          draw: 0,
        });
        document
          .querySelectorAll("[data-mode]")
          .forEach((x) =>
            x.classList.toggle(
              "active",
              (x as HTMLElement).dataset.mode === mode,
            ),
          );
        restart();
      }),
  );
  $("#new-round").addEventListener("click", () => {
    round++;
    restart();
  });
  $("#reset-tic").addEventListener("click", () => {
    scores = { X: 0, O: 0, draw: 0 };
    round = 1;
    persist();
    restart();
  });
  cleanup = () => clearTimeout(timer);
  render();
}

const initialRoom = new URL(location.href).searchParams.has("room");
selectGame("tic");
void setupCommunity().then(() => {
  if (initialRoom) selectGame("mines");
});
