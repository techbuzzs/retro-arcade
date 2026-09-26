import { createClient, type User } from "@supabase/supabase-js";
import type {
  Game,
  Period,
  MineCell,
} from "../supabase/functions/_shared/rules.ts";

// Publishable credentials only. Access is enforced by the Edge Function and RLS.
export const backendUrl = "https://oomvynukzgictulhulac.supabase.co";
export const publicKey = "sb_publishable_Y3USskCJuAju5enTo7lHdA_aO93Ndgb";
export const client = createClient(backendUrl, publicKey, {
  auth: { flowType: "pkce", detectSessionInUrl: true },
});
export type Profile = {
  user_id: string;
  display_name: string;
  country: string | null;
  auto_snake: boolean;
  auto_mines: boolean;
};
export type Run = {
  id: string;
  game: Game;
  seed?: number;
  version: number;
  startedAt: string | null;
  finishedAt: string | null;
  published: boolean;
  score: number | null;
  elapsedMs: number | null;
  won: boolean;
  board?: {
    cells: MineCell[];
    progress: number;
    started: boolean;
    over: boolean;
    won: boolean;
  };
};
export type HistoryRow = {
  id: string;
  game: Game;
  score: number;
  elapsed_ms: number;
  won: boolean;
  finished_at: string;
  published: boolean;
  room_id: string | null;
};
export type Entry = {
  rank: number;
  user_id: string;
  display_name: string;
  country: string | null;
  score: number;
  elapsed_ms: number;
  finished_at: string;
};
export type Room = {
  id: string;
  startedAt: string | null;
  serverNow: string;
  expiresAt: string;
  players: {
    name: string;
    me: boolean;
    ready: boolean;
    progress: number;
    finished: boolean;
    won: boolean;
    winner: boolean;
  }[];
  run: Run | null;
};
export let currentUser: User | null = null;
export let currentProfile: Profile | null = null;
let guest = "";
try {
  guest = sessionStorage.getItem("arcade:guest") || "";
} catch {
  /* In-memory sessions work too. */
}
let guestRequest: Promise<void> | null = null;
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function request<T>(
  action: string,
  data: object = {},
  credentials = true,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: publicKey,
  };
  if (credentials) {
    const { data: auth } = await client.auth.getSession();
    if (auth.session)
      headers.Authorization = `Bearer ${auth.session.access_token}`;
    else if (guest) headers["x-guest-token"] = guest;
  }
  const response = await fetch(`${backendUrl}/functions/v1/arcade`, {
    method: "POST",
    headers,
    body: JSON.stringify({ ...data, action }),
    signal: AbortSignal.timeout(20000),
  });
  const body = await response.json();
  if (!response.ok)
    throw new ApiError(
      body.error || "The arcade service is unavailable.",
      response.status,
    );
  return body as T;
}
export async function api<T>(action: string, data: object = {}): Promise<T> {
  if (action === "leaderboard") return request<T>(action, data, false);
  if (!currentUser && !guest) {
    guestRequest ??= request<{ token: string }>("guest", {}, false)
      .then(({ token }) => {
        guest = token;
        try {
          sessionStorage.setItem("arcade:guest", token);
        } catch {
          /* optional */
        }
      })
      .finally(() => {
        guestRequest = null;
      });
    await guestRequest;
  }
  try {
    return await request<T>(action, data);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && !currentUser) {
      guest = "";
      try {
        sessionStorage.removeItem("arcade:guest");
      } catch {
        /* optional */
      }
    }
    throw error;
  }
}
export async function initializeAccount(onChange: () => void) {
  const { data, error } = await client.auth.getSession();
  if (error) notify(error.message);
  currentUser = data.session?.user || null;
  await refreshProfile();
  onChange();
  client.auth.onAuthStateChange((_event, session) => {
    const changed = currentUser?.id !== session?.user?.id;
    currentUser = session?.user || null;
    if (changed) {
      currentProfile = null;
      setTimeout(() => {
        void refreshProfile().then(onChange);
      }, 0);
    }
  });
}
export async function refreshProfile() {
  if (!currentUser) {
    currentProfile = null;
    return;
  }
  try {
    currentProfile = (await api<{ profile: Profile }>("profile")).profile;
  } catch (error) {
    notify(errorMessage(error));
  }
}
export async function signIn() {
  const redirect = new URL(location.pathname, location.origin);
  const room = new URL(location.href).searchParams.get("room");
  if (room) redirect.searchParams.set("room", room);
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: redirect.toString() },
  });
  if (error) throw error;
}
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Please try again.";
export function notify(message: string) {
  let toast = document.querySelector<HTMLElement>("#arcade-notice");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "arcade-notice";
    toast.setAttribute("role", "status");
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.hidden = false;
  setTimeout(() => {
    if (toast?.textContent === message) toast.hidden = true;
  }, 7000);
}
export function escape(value: unknown) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}
export const gameName = (game: Game) =>
  game === "snake" ? "Snake" : "Minesweeper";
export const duration = (ms: number) => `${(ms / 1000).toFixed(2)}s`;
export const points = (game: Game, score: number, ms: number, won = true) =>
  game === "snake" ? `${score} points` : won ? duration(ms) : "Mine hit";
export async function loadLeaderboard(
  game: Game,
  period: Period,
  country: string,
) {
  return api<{ entries: Entry[] }>("leaderboard", { game, period, country });
}
export function resultPanel(
  container: HTMLElement,
  run: Run | null,
  replay?: () => Promise<Run>,
) {
  container.replaceChildren();
  if (!currentUser) {
    container.textContent =
      "Guest game · not saved to history or leaderboards.";
    return;
  }
  if (!run) {
    container.textContent =
      "Result not sent. Your replay is still available until you leave this game. ";
    if (replay) {
      const button = document.createElement("button");
      button.textContent = "Retry result";
      button.onclick = async () => {
        button.disabled = true;
        try {
          resultPanel(container, await replay());
        } catch (error) {
          notify(errorMessage(error));
          button.disabled = false;
        }
      };
      container.append(button);
    }
    return;
  }
  if (run.published) {
    container.textContent =
      run.game === "mines" && !run.won
        ? "Saved to history. Only successful clears qualify for the leaderboard."
        : "Published to history and leaderboard. Only your best result counts.";
    return;
  }
  container.textContent =
    "Unpublished · publish within 24 hours to save this result. ";
  const button = document.createElement("button");
  button.textContent = "Publish result";
  button.onclick = async () => {
    button.disabled = true;
    try {
      await api("publish", { id: run.id });
      run.published = true;
      resultPanel(container, run);
    } catch (error) {
      notify(errorMessage(error));
      button.disabled = false;
    }
  };
  container.append(button);
}
