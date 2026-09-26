import {
  api,
  client,
  currentProfile,
  currentUser,
  duration,
  errorMessage,
  escape,
  gameName,
  initializeAccount,
  loadLeaderboard,
  notify,
  points,
  refreshProfile,
  signIn,
  type HistoryRow,
  type Profile,
} from "./platform";
import type { Game, Period } from "../supabase/functions/_shared/rules.ts";

const codes =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  );
const names = new Intl.DisplayNames(["en"], { type: "region" });
function countries(value: string | null, label: string) {
  return (
    `<option value="">${label}</option>` +
    codes
      .map((code) => ({ code, name: names.of(code) || code }))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(
        ({ code, name }) =>
          `<option value="${code}" ${code === value ? "selected" : ""}>${escape(name)}</option>`,
      )
      .join("")
  );
}
const dialog = document.createElement("dialog");
dialog.className = "community-dialog";
document.body.append(dialog);
let viewId = 0;
function open(title: string) {
  window.dispatchEvent(new Event("arcade:modal"));
  viewId++;
  dialog.innerHTML = `<div class="dialog-head"><h2>${title}</h2><button aria-label="Close dialog" class="icon-button">✕</button></div><div class="dialog-content"></div>`;
  dialog.querySelector("button")!.onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
  return dialog.querySelector<HTMLDivElement>(".dialog-content")!;
}
dialog.addEventListener("close", () => {
  viewId++;
});
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      dialog.close();
  }
});

export function setupCommunity() {
  const nav = document.createElement("nav");
  nav.className = "community-nav";
  nav.setAttribute("aria-label", "Community");
  nav.innerHTML =
    '<button id="leaderboards">Leaderboards</button><button id="history">My history</button><button id="account">Sign in with Google</button>';
  document.querySelector(".intro")!.after(nav);
  nav.querySelector<HTMLButtonElement>("#leaderboards")!.onclick = () =>
    void showLeaderboard();
  nav.querySelector<HTMLButtonElement>("#history")!.onclick = () =>
    void showHistory();
  nav.querySelector<HTMLButtonElement>("#account")!.onclick = () =>
    void showAccount();
  return initializeAccount(() => {
    nav.querySelector("#account")!.textContent = currentUser
      ? currentProfile?.display_name || "My account"
      : "Sign in with Google";
    if (dialog.open) dialog.close();
  });
}
function loginPrompt(container: HTMLElement) {
  container.innerHTML =
    '<p>Play freely as a guest. Sign in to publish scores, build your history and join the rankings.</p><button class="primary">Continue with Google</button><p class="community-help">Your email stays private. A public display name and optional country appear beside published scores.</p>';
  container.querySelector<HTMLButtonElement>("button")!.onclick = async () => {
    try {
      await signIn();
    } catch (error) {
      notify(errorMessage(error));
    }
  };
}
async function showAccount() {
  const content = open(currentUser ? "Your account" : "Join the arcade");
  if (!currentUser) {
    loginPrompt(content);
    return;
  }
  content.textContent = "Loading account…";
  await refreshProfile();
  if (!dialog.open) return;
  const p = currentProfile;
  if (!p) {
    content.textContent = "Could not load your account. Close and try again.";
    return;
  }
  content.innerHTML = `<form class="account-form"><label>Public display name<input name="displayName" value="${escape(p.display_name)}" maxlength="24" required autocomplete="nickname"></label><label>Country<select name="country">${countries(p.country, "Prefer not to say")}</select></label><p class="community-help">Country is self-selected. It is saved with each published result.</p><fieldset><legend>Automatically publish completed games</legend><label class="toggle-row"><input name="autoSnake" type="checkbox" ${p.auto_snake ? "checked" : ""}> Snake</label><label class="toggle-row"><input name="autoMines" type="checkbox" ${p.auto_mines ? "checked" : ""}> Minesweeper</label></fieldset><p class="community-help">When off, use Publish result after a game or from Pending results within 24 hours. Publishing adds the result to your history. Only your best qualifying score appears in each leaderboard. Existing published results stay published.</p><button class="primary">Save settings</button><p class="form-message" role="status"></p></form><button class="text-button" id="sign-out">Sign out</button>`;
  const form = content.querySelector<HTMLFormElement>("form")!;
  form.onsubmit = async (event) => {
    event.preventDefault();
    const fields = new FormData(form),
      button = form.querySelector("button")!;
    button.disabled = true;
    try {
      await api<{ profile: Profile }>("settings", {
        displayName: fields.get("displayName"),
        country: fields.get("country"),
        autoSnake: fields.has("autoSnake"),
        autoMines: fields.has("autoMines"),
      });
      await refreshProfile();
      document.querySelector("#account")!.textContent =
        currentProfile?.display_name || "My account";
      form.querySelector(".form-message")!.textContent = "Settings saved.";
    } catch (error) {
      form.querySelector(".form-message")!.textContent = errorMessage(error);
    } finally {
      button.disabled = false;
    }
  };
  content.querySelector<HTMLButtonElement>("#sign-out")!.onclick = async () => {
    const { error } = await client.auth.signOut();
    if (error) notify(error.message);
    else {
      dialog.close();
      location.reload();
    }
  };
}
async function showLeaderboard() {
  const content = open("Leaderboards");
  content.innerHTML = `<div class="leaderboard-filters"><label>Game<select id="rank-game"><option value="snake">Snake</option><option value="mines">Minesweeper</option></select></label><label>Period<select id="rank-period"><option value="all">All time</option><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="year">This year</option></select></label><label>Country<select id="rank-country">${countries(null, "Global")}</select></label></div><p class="community-help">Top 100 · one best result per player in this period. Periods use UTC; weeks begin Monday. Snake: most points. Minesweeper: fastest successful clear on the 9 × 9 field.</p><div class="ranking-results" aria-live="polite"></div>`;
  let serial = 0;
  const load = async () => {
    const thisRequest = ++serial,
      thisView = viewId,
      results = content.querySelector(".ranking-results")!;
    results.textContent = "Loading rankings…";
    const game = content.querySelector<HTMLSelectElement>("#rank-game")!
      .value as Game;
    try {
      const { entries } = await loadLeaderboard(
        game,
        content.querySelector<HTMLSelectElement>("#rank-period")!
          .value as Period,
        content.querySelector<HTMLSelectElement>("#rank-country")!.value,
      );
      if (thisRequest !== serial || viewId !== thisView) return;
      results.innerHTML = entries.length
        ? `<div class="table-scroll"><table><thead><tr><th>Rank</th><th>Player</th><th>Country</th><th>Best result</th></tr></thead><tbody>${entries.map((e) => `<tr class="${e.user_id === currentUser?.id ? "your-rank" : ""}"><td>${e.rank}</td><td>${escape(e.display_name)}${e.user_id === currentUser?.id ? " · you" : ""}</td><td>${escape(e.country ? names.of(e.country) : "—")}</td><td>${game === "snake" ? `${e.score} points` : duration(e.elapsed_ms)}</td></tr>`).join("")}</tbody></table></div>`
        : '<div class="empty-state">No published results in this category yet. Set the first record.</div>';
    } catch (error) {
      if (thisRequest === serial && thisView === viewId)
        results.textContent = errorMessage(error);
    }
  };
  content
    .querySelectorAll("select")
    .forEach((select) => (select.onchange = () => void load()));
  await load();
}
async function showHistory() {
  const content = open("Your game history");
  if (!currentUser) {
    loginPrompt(content);
    return;
  }
  content.innerHTML =
    '<div class="history-tabs"><button data-history="history" aria-pressed="true">Published history</button><button data-history="pending" aria-pressed="false">Pending results</button></div><p class="community-help">Only published games appear in history. Unpublished results expire after 24 hours. Guest games are never saved here.</p><div class="history-results" aria-live="polite"></div><div class="pagination"><button id="previous">Previous</button><span id="page-number"></span><button id="next">Next</button></div>';
  let offset = 0,
    mode = "history",
    serial = 0;
  const load = async () => {
    const token = ++serial,
      thisView = viewId,
      results = content.querySelector(".history-results")!;
    results.textContent = "Loading results…";
    try {
      const { results: rows } = await api<{ results: HistoryRow[] }>(mode, {
        offset,
      });
      if (token !== serial || thisView !== viewId) return;
      results.innerHTML = rows.length
        ? rows
            .map(
              (row) =>
                `<article class="history-item"><div><b>${gameName(row.game)}</b><span>${escape(new Date(row.finished_at).toLocaleString())}${row.room_id ? " · race" : ""}</span></div><strong>${points(row.game, row.score, row.elapsed_ms, row.won)}</strong>${mode === "pending" ? `<button data-publish="${row.id}">Publish</button>` : ""}</article>`,
            )
            .join("")
        : `<p class="empty-state">${mode === "history" ? "No published games yet." : "No unpublished results waiting."}</p>`;
      content.querySelector<HTMLButtonElement>("#previous")!.disabled =
        offset === 0;
      content.querySelector<HTMLButtonElement>("#next")!.disabled =
        rows.length < 25;
      content.querySelector("#page-number")!.textContent =
        `Page ${offset / 25 + 1}`;
      results.querySelectorAll<HTMLButtonElement>("[data-publish]").forEach(
        (button) =>
          (button.onclick = async () => {
            button.disabled = true;
            try {
              await api("publish", { id: button.dataset.publish });
              await load();
              notify("Published to history and qualifying leaderboards.");
            } catch (error) {
              notify(errorMessage(error));
              button.disabled = false;
            }
          }),
      );
    } catch (error) {
      if (token === serial && thisView === viewId)
        results.textContent = errorMessage(error);
    }
  };
  content.querySelectorAll<HTMLButtonElement>("[data-history]").forEach(
    (button) =>
      (button.onclick = () => {
        mode = button.dataset.history!;
        offset = 0;
        content
          .querySelectorAll<HTMLButtonElement>("[data-history]")
          .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
        void load();
      }),
  );
  content.querySelector<HTMLButtonElement>("#previous")!.onclick = () => {
    offset = Math.max(0, offset - 25);
    void load();
  };
  content.querySelector<HTMLButtonElement>("#next")!.onclick = () => {
    offset += 25;
    void load();
  };
  await load();
}
