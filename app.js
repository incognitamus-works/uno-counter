(() => {
  "use strict";

  // Written to run on older phones too (Safari on iOS 12+, older Samsung Internet):
  // no ?? or ?. syntax, and a stand-in for replaceChildren (missing before iOS 14).
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function (...nodes) {
      while (this.firstChild) this.removeChild(this.firstChild);
      this.append(...nodes);
    };
  }

  const MAX_PLAYERS = 10;
  const MIN_PLAYERS = 2;
  const DEFAULT_WIN_BONUS = 20; // points taken off the round winner (host can change it)
  const DEFAULT_LIMIT = 501;
  const MAX_POINTS = 999; // cap for round points and the score limit
  const STORAGE_KEY = "uno-counter-v1";
  const LANG_KEY = "uno-counter-lang";

  const PLAYER_COLORS = [
    "#e5484d", "#3e63dd", "#30a46c", "#f5a524", "#8e4ec6",
    "#12a594", "#e93d82", "#f76b15", "#0090ff", "#6e56cf",
  ];

  const $ = (id) => document.getElementById(id);

  // ---------- Translations ----------
  // Bosnian plural: 1 runda, 2–4 runde, 5+ rundi (21 runda, 22 runde, 11–14 rundi).
  function bsPlural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (b === 1 && a !== 11) return one;
    if (b >= 2 && b <= 4 && (a < 12 || a > 14)) return few;
    return many;
  }

  // Joins items with " · ", using non-breaking spaces inside each item so a narrow
  // screen wraps only between items, never in the middle of one.
  function keepTogether(items) {
    return items.map((s) => s.replace(/ /g, "\u00a0")).join(" · ");
  }

  const STRINGS = {
    en: {
      newGame: "New game",
      scoreLimit: "Score limit",
      scoreLimitHint: "The game ends when a player reaches this score. That player loses.",
      winBonus: "Winner deduction",
      winBonusHint: "Points taken off the round winner's total each round.",
      errWinBonus: `Winner deduction must be a whole number from 0 to ${MAX_POINTS}.`,
      average: "Average score",
      players: "Players",
      addPlayer: "+ Add player",
      playerName: "Player name",
      removePlayer: "Remove player",
      startGame: "Start game",
      errLimit: `Score limit must be a whole number from 1 to ${MAX_POINTS}.`,
      errMinPlayers: (n) => `Enter at least ${n} player names.`,
      errDuplicate: (name) => `"${name}" is already taken. Each player needs a different name.`,
      round: (n) => `Round ${n}`,
      boardHint: (n) => `Tap the <strong>winner's name</strong>, then enter everyone else's points. The winner gets <strong>&minus;${n}</strong> (totals can go negative).`,
      finishHint: "Tap the winner's name first",
      undo: "Undo",
      finishRound: "Finish round",
      colPlayer: "Player",
      colTotal: "Total",
      colLast: "Last",
      rowLastRound: "Last round",
      tapWinner: (name, n) => `Tap if ${name} won this round (−${n})`,
      wonLast: (n) => `Won the last round (−${n} included)`,
      pointsFor: (name, n) => `${name}: points for round ${n}`,
      errNoWinner: "Tap the name of the player who won this round before finishing it.",
      errWhole: `Scores must be whole numbers from 0 to ${MAX_POINTS}.`,
      confirmNewTitle: "Start a new game?",
      confirmNewText: "The current scores will be cleared. This can't be undone.",
      cancel: "Cancel",
      add: "Add",
      startPoints: "Starting points",
      errStartPoints: (max) => `Starting points must be a whole number from 0 to ${max}.`,
      confirmRemoveTitle: (name) => `Remove ${name}?`,
      confirmRemoveText: "Their points from every round will be deleted. This can't be undone.",
      remove: "Remove",
      detailView: "Detail view",
      rounds: (n) => `${n} round${n === 1 ? "" : "s"}`,
      thPlayer: "Player",
      thTotal: "Total",
      thWins: "Wins",
      runningTotal: (n) => `Total: ${n}`,
      noRounds: "No rounds played yet.",
      gameOver: "Game over",
      finalScores: "Final scores",
      finalSub: (r, l, w) => keepTogether([`Rounds played: ${r}`, `Score limit: ${l}`, `Winner deduction: −${w}`]),
      lost: "Lost",
      lowestPoints: "Lowest points",
      mostWins: "Most wins",
      points: (n) => `${n} point${Math.abs(n) === 1 ? "" : "s"}`,
      wins: (n) => `${n} win${n === 1 ? "" : "s"}`,
      undoLastRound: "Undo last round",
      rematch: "Rematch",
      and: " & ",
    },
    bs: {
      newGame: "Nova igra",
      scoreLimit: "Limit bodova",
      scoreLimitHint: "Igra se završava kada igrač dostigne ovaj broj bodova. Taj igrač gubi.",
      winBonus: "Odbitak za pobjednika",
      winBonusHint: "Bodovi koji se oduzimaju pobjedniku svake runde.",
      errWinBonus: `Odbitak za pobjednika mora biti cijeli broj od 0 do ${MAX_POINTS}.`,
      average: "Prosječan rezultat",
      players: "Igrači",
      addPlayer: "+ Dodaj igrača",
      playerName: "Ime igrača",
      removePlayer: "Ukloni igrača",
      startGame: "Započni igru",
      errLimit: `Limit bodova mora biti cijeli broj od 1 do ${MAX_POINTS}.`,
      errMinPlayers: (n) => `Unesite imena najmanje ${n} igrača.`,
      errDuplicate: (name) => `Ime „${name}“ je već zauzeto. Svaki igrač mora imati drugačije ime.`,
      round: (n) => `Runda ${n}`,
      boardHint: (n) => `Dodirnite <strong>ime pobjednika</strong>, zatim unesite bodove ostalih igrača. Pobjednik dobija <strong>&minus;${n}</strong> (zbir može ići u minus).`,
      finishHint: "Prvo dodirnite ime pobjednika",
      undo: "Poništi",
      finishRound: "Završi rundu",
      colPlayer: "Igrač",
      colTotal: "Ukupno",
      colLast: "Zadnja",
      rowLastRound: "Zadnja runda",
      tapWinner: (name, n) => `Dodirnite ako je ${name} pobijedio/la u ovoj rundi (−${n})`,
      wonLast: (n) => `Pobjeda u zadnjoj rundi (uključeno −${n})`,
      pointsFor: (name, n) => `${name}: bodovi za rundu ${n}`,
      errNoWinner: "Prije završetka runde dodirnite ime igrača koji je pobijedio.",
      errWhole: `Bodovi moraju biti cijeli brojevi od 0 do ${MAX_POINTS}.`,
      confirmNewTitle: "Započeti novu igru?",
      confirmNewText: "Trenutni rezultati će biti obrisani. Ovo se ne može poništiti.",
      cancel: "Odustani",
      add: "Dodaj",
      startPoints: "Početni bodovi",
      errStartPoints: (max) => `Početni bodovi moraju biti cijeli broj od 0 do ${max}.`,
      confirmRemoveTitle: (name) => `Ukloniti igrača ${name}?`,
      confirmRemoveText: "Njegovi/njeni bodovi iz svih rundi bit će obrisani. Ovo se ne može poništiti.",
      remove: "Ukloni",
      detailView: "Detaljan pregled",
      rounds: (n) => `${n} ${bsPlural(n, "runda", "runde", "rundi")}`,
      thPlayer: "Igrač",
      thTotal: "Ukupno",
      thWins: "Pobjede",
      runningTotal: (n) => `Ukupno: ${n}`,
      noRounds: "Još nije odigrana nijedna runda.",
      gameOver: "Kraj igre",
      finalScores: "Konačni rezultati",
      finalSub: (r, l, w) => keepTogether([`Odigrane runde: ${r}`, `Limit bodova: ${l}`, `Odbitak za pobjednika: −${w}`]),
      lost: "Izgubio/la",
      lowestPoints: "Najmanje bodova",
      mostWins: "Najviše pobjeda",
      points: (n) => `${n} ${bsPlural(n, "bod", "boda", "bodova")}`,
      wins: (n) => `${n} ${bsPlural(n, "pobjeda", "pobjede", "pobjeda")}`,
      undoLastRound: "Poništi zadnju rundu",
      rematch: "Revanš",
      and: " i ",
    },
  };

  let lang = loadLang();

  function loadLang() {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && STRINGS[saved]) return saved;
    } catch { /* ignore */ }
    return /^(bs|hr|sr|sh)\b/i.test(navigator.language || "") ? "bs" : "en";
  }

  function t(key, ...args) {
    const v = key in STRINGS[lang] ? STRINGS[lang][key] : STRINGS.en[key];
    return typeof v === "function" ? v(...args) : v;
  }

  function setLang(next) {
    if (!STRINGS[next]) return;
    lang = next;
    try { localStorage.setItem(LANG_KEY, lang); } catch { /* ignore */ }
    applyStaticText();
    refreshSetup();
    show();
  }

  function applyStaticText() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((e) => { e.textContent = t(e.dataset.i18n); });
    document.querySelectorAll("[data-i18n-html]").forEach((e) => { e.innerHTML = t(e.dataset.i18nHtml); });
    document.querySelectorAll(".flag-btn").forEach((b) => {
      const on = b.dataset.lang === lang;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", on);
    });
  }

  // ---------- State ----------
  // game = { limit, winBonus (points taken off each round's winner), players: [string], colors: [string],
  //          starts: [number] (points a player joined with; 0 unless added mid-game),
  //          rounds: [{ scores: [number], winner: number|null }],
  //          (a round's scores can be shorter than players: players added later weren't in it;
  //           winner is null if that round's winner was removed from the game)
  //          current: { scores: [string], winner: number|null } }
  let game = load();
  let detailsOpen = false; // remembers whether the board's Detail view is expanded
  let playersOpen = false;  // same for the board's Players panel

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const g = raw ? JSON.parse(raw) : null;
      if (g && !g.limit) g.limit = DEFAULT_LIMIT; // games saved before limits existed
      if (g && !g.colors) g.colors = g.players.map((_, i) => PLAYER_COLORS[i % PLAYER_COLORS.length]);
      if (g && !g.starts) g.starts = g.players.map(() => 0);
      if (g && typeof g.winBonus !== "number") g.winBonus = DEFAULT_WIN_BONUS; // games saved before it was settable
      return g;
    } catch {
      return null;
    }
  }

  function save() {
    try {
      if (game) localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      else localStorage.removeItem(STORAGE_KEY);
    } catch { /* storage unavailable: app still works for this session */ }
  }

  // ---------- Scoring ----------
  // Points a player gets for a round: entered points, minus the winner deduction if they won.
  function roundValue(round, i) {
    return (Number(round.scores[i]) || 0) - (round.winner === i ? game.winBonus : 0);
  }

  // Sum of every player's total divided by the number of players, rounded to a whole number.
  function averageScore(tot = totals()) {
    return Math.round(tot.reduce((a, b) => a + b, 0) / tot.length);
  }

  function totals(upTo = game.rounds.length) {
    return game.players.map((_, i) =>
      game.rounds.slice(0, upTo).reduce((sum, r) => sum + roundValue(r, i), game.starts[i] || 0)
    );
  }

  function winCounts() {
    const w = game.players.map(() => 0);
    game.rounds.forEach((r) => { if (r.winner !== null) w[r.winner]++; });
    return w;
  }

  // Player indexes ordered by total, highest first (ties keep entry order).
  function sortedOrder(tot = totals()) {
    return game.players.map((_, i) => i).sort((a, b) => tot[b] - tot[a] || a - b);
  }

  function isOver() {
    return game.rounds.length > 0 && Math.max(...totals()) >= game.limit;
  }

  function freshCurrent() {
    return { scores: game.players.map(() => ""), winner: null };
  }

  function namesOf(indexes) {
    const names = indexes.map((i) => game.players[i]);
    if (names.length < 2) return names[0];
    const and = t("and");
    return names.length === 2
      ? names.join(and)
      : `${names.slice(0, -1).join(", ")}${and}${names[names.length - 1]}`;
  }

  // ---------- Setup screen ----------
  const playerInputs = $("playerInputs");

  function addPlayerInput(value = "") {
    if (playerInputs.children.length >= MAX_PLAYERS) return;
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="avatar avatar-sm" aria-hidden="true"></span>
      <input type="text" maxlength="20" />
      <button type="button" class="btn-icon">&times;</button>`;
    const input = li.querySelector("input");
    input.value = value;
    input.addEventListener("input", () => {
      refreshAvatar(li);
      markDuplicates();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const next = li.nextElementSibling && li.nextElementSibling.querySelector("input");
        if (next) next.focus();
        else if (playerInputs.children.length < MAX_PLAYERS) {
          addPlayerInput();
          playerInputs.lastElementChild.querySelector("input").focus();
        }
      }
    });
    li.querySelector("button").addEventListener("click", () => {
      li.remove();
      refreshSetup();
    });
    playerInputs.appendChild(li);
    refreshSetup();
  }

  function refreshAvatar(li, i) {
    const name = li.querySelector("input").value;
    const n = i !== undefined ? i : [...playerInputs.children].indexOf(li);
    li.querySelector(".avatar").textContent = name.trim() ? initialOf(name) : n + 1;
  }

  function refreshSetup() {
    const items = [...playerInputs.children];
    items.forEach((li, i) => {
      const av = li.querySelector(".avatar");
      av.style.setProperty("--c", PLAYER_COLORS[i % PLAYER_COLORS.length]);
      refreshAvatar(li, i);
      li.querySelector("input").placeholder = t("playerName");
      const btn = li.querySelector("button");
      btn.disabled = items.length <= MIN_PLAYERS;
      btn.title = t("removePlayer");
      btn.setAttribute("aria-label", t("removePlayer"));
    });
    $("playerCount").textContent = `(${items.length}/${MAX_PLAYERS})`;
    $("addPlayerBtn").disabled = items.length >= MAX_PLAYERS;
    $("setupError").textContent = "";
    markDuplicates();
  }

  // Names match regardless of case and surrounding spaces ("Dino" = " dino").
  const nameKey = (name) => name.trim().toLowerCase();

  // Turns every repeat of an earlier name red and says which name is taken.
  // Returns true when all names are different.
  function markDuplicates() {
    const seen = new Set();
    let taken = null;
    playerInputs.querySelectorAll("input").forEach((input) => {
      const key = nameKey(input.value);
      const dup = key !== "" && seen.has(key);
      if (key) seen.add(key);
      input.classList.toggle("is-invalid", dup);
      input.setAttribute("aria-invalid", dup);
      if (dup && taken === null) taken = input.value.trim();
    });
    const err = $("setupError");
    if (taken !== null) err.textContent = t("errDuplicate", taken);
    else if (err.dataset.dup) err.textContent = "";
    err.dataset.dup = taken !== null ? "1" : "";
    return taken === null;
  }

  function startGame() {
    const names = [...playerInputs.querySelectorAll("input")].map((i) => i.value.trim());
    const filled = names.filter(Boolean);
    const limit = Number($("scoreLimit").value);
    const bonusRaw = $("winBonus").value;
    const winBonus = Number(bonusRaw);
    const err = $("setupError");

    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_POINTS) {
      err.textContent = t("errLimit");
      return;
    }
    if (bonusRaw === "" || !Number.isInteger(winBonus) || winBonus < 0 || winBonus > MAX_POINTS) {
      err.textContent = t("errWinBonus");
      return;
    }
    if (filled.length < MIN_PLAYERS) {
      err.textContent = t("errMinPlayers", MIN_PLAYERS);
      return;
    }
    if (!markDuplicates()) {
      const bad = playerInputs.querySelector("input.is-invalid");
      if (bad) bad.focus();
      return;
    }

    startWith(filled, limit, winBonus);
  }

  function startWith(players, limit, winBonus) {
    game = { limit, winBonus, players, colors: players.map((_, i) => PLAYER_COLORS[i % PLAYER_COLORS.length]),
      starts: players.map(() => 0), rounds: [], current: null };
    game.current = freshCurrent();
    detailsOpen = false;
    playersOpen = false;
    save();
    show();
  }

  function resetSetup() {
    $("scoreLimit").value = DEFAULT_LIMIT;
    $("winBonus").value = DEFAULT_WIN_BONUS;
    playerInputs.innerHTML = "";
    addPlayerInput();
    addPlayerInput();
  }

  // ---------- Small DOM helper ----------
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // ---------- Scoreboard ----------
  // One row per player on every screen size: avatar + name (tap = winner), total, round entry, last round.

  function avatar(i, extra = "") {
    const a = el("span", `avatar ${extra}`.trim(), initialOf(game.players[i]));
    a.style.setProperty("--c", game.colors[i]);
    a.setAttribute("aria-hidden", "true");
    return a;
  }

  function initialOf(name) {
    return (Array.from((name || "").trim())[0] || "?").toUpperCase();
  }

  // Score entry for the ongoing round. For the winner the field is swapped for a trophy.
  function inputCell(i) {
    const wrap = el("div", "sb-input");
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.pattern = "[0-9]*";
    input.step = "1";
    input.min = "0";
    input.max = String(MAX_POINTS);
    input.placeholder = "0";
    input.setAttribute("aria-label", t("pointsFor", game.players[i], game.rounds.length + 1));
    input.value = game.current.scores[i];
    input.addEventListener("input", () => {
      clampField(input, 0);
      game.current.scores[i] = input.value;
      $("boardError").textContent = "";
      save();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") finishRound();
    });
    const trophy = el("span", "winner-mark");
    trophy.innerHTML = `<span aria-hidden="true">🏆</span><span>&minus;${game.winBonus}</span>`;
    wrap.append(input, trophy);
    return wrap;
  }

  // Keeps a number field between min and MAX_POINTS while typing (e.g. 9999 becomes 999)
  // and drops extra leading zeros (0000 becomes 0, 007 becomes 7).
  function clampField(input, min) {
    if (input.value === "") return;
    const n = Number(input.value);
    if (n > MAX_POINTS) input.value = String(MAX_POINTS);
    else if (n < min) input.value = String(min);
    else if (/^0\d/.test(input.value)) input.value = String(n);
  }

  function renderBoard() {
    $("limitValue").textContent = game.limit;
    $("boardHint").innerHTML = t("boardHint", game.winBonus);
    $("roundTitle").textContent = t("round", game.rounds.length + 1);
    $("boardError").textContent = "";
    $("undoBtn").disabled = game.rounds.length === 0;

    const tot = totals();
    const best = Math.min(...tot);
    const order = sortedOrder(tot);
    const last = game.rounds[game.rounds.length - 1];

    const board = $("scoreboard");
    board.replaceChildren();

    const head = el("div", "sb-head");
    head.append(
      el("span", null, t("colPlayer")),
      el("span", null, t("colTotal")),
      el("span", "sb-head-round", t("round", game.rounds.length + 1)),
      el("span", null, t("colLast"))
    );
    board.appendChild(head);

    for (const i of order) {
      const name = game.players[i];
      const ratio = Math.max(0, Math.min(1, tot[i] / game.limit));
      const row = el("div", "sb-row");
      row.dataset.player = i;
      if (last && tot[i] === best) row.classList.add("is-leader");
      if (ratio >= 0.8) row.classList.add("is-danger");

      // Name + progress toward the limit; the whole block is the winner button.
      const btn = el("button", "player-btn");
      btn.type = "button";
      btn.dataset.player = i;
      btn.title = t("tapWinner", name, game.winBonus);
      btn.addEventListener("click", () => {
        setWinner(game.current.winner === i ? null : i);
        btn.blur(); // no lingering focus ring after a tap
      });
      const info = el("span", "player-info");
      const bar = el("span", "progress");
      const fill = el("span", "progress-fill");
      fill.style.width = `${ratio * 100}%`;
      fill.dataset.level = ratio >= 0.8 ? "high" : ratio >= 0.5 ? "mid" : "low";
      bar.appendChild(fill);
      info.append(el("span", "player-name", name), bar);
      btn.append(avatar(i), info);

      const total = el("div", "sb-total", tot[i]);
      if (tot[i] < 0) total.classList.add("negative");

      const inLast = last && i < last.scores.length;
      const lastEl = el("div", "sb-last", inLast ? roundValue(last, i) : "–");
      if (last && last.winner === i) {
        lastEl.classList.add("won");
        lastEl.title = t("wonLast", game.winBonus);
      }

      row.append(btn, total, inputCell(i), lastEl);
      board.appendChild(row);
    }

    renderPlayersPanel();
    renderDetails($("boardDetails"), { open: detailsOpen, remember: true });
    syncWinnerUI();
  }

  function setWinner(i) {
    game.current.winner = i;
    // The winner takes no card points this round, only the winner deduction.
    if (i !== null) {
      game.current.scores[i] = "";
      const input = $("scoreboard").querySelector(`.sb-row[data-player="${i}"] input`);
      if (input) input.value = "";
    }
    $("boardError").textContent = "";
    save();
    syncWinnerUI();
  }

  // Highlight the chosen winner without re-rendering inputs (keeps focus & typing).
  function syncWinnerUI() {
    const w = game.current.winner;
    $("scoreboard").querySelectorAll(".sb-row").forEach((row) => {
      const on = Number(row.dataset.player) === w;
      row.classList.toggle("is-winner", on);
      const btn = row.querySelector(".player-btn");
      btn.classList.toggle("selected", on);
      btn.setAttribute("aria-pressed", on);
    });
    $("finishRoundBtn").disabled = w === null;
    $("finishHint").hidden = w !== null;
  }

  function finishRound() {
    const { scores, winner } = game.current;
    const err = $("boardError");

    if (winner === null) {
      err.textContent = t("errNoWinner");
      return;
    }
    const others = scores.filter((_, i) => i !== winner);
    if (others.some((s) => s !== "" && !(Number.isInteger(Number(s)) && Number(s) >= 0 && Number(s) <= MAX_POINTS))) {
      err.textContent = t("errWhole");
      return;
    }

    game.rounds.push({
      scores: scores.map((s, i) => (i === winner ? 0 : Number(s) || 0)),
      winner,
    });
    game.current = freshCurrent();
    save();
    show();
  }

  function undoRound() {
    if (!game.rounds.length) return;
    const last = game.rounds.pop();
    // Put the undone round back into the input row so it can be corrected.
    game.current = {
      scores: game.players.map((_, i) => {
        const s = last.scores[i];
        return s === undefined || s === 0 ? "" : String(s);
      }),
      winner: last.winner,
    };
    save();
    show();
  }

  // One confirmation dialog for everything that can't be undone; onYes runs if confirmed.
  let confirmAction = null;
  function askConfirm({ icon, title, text, ok }, onYes) {
    const dlg = $("confirmDialog");
    if (typeof dlg.showModal !== "function") {
      if (confirm(`${title}\n${text}`)) onYes();
      return;
    }
    $("confirmIcon").textContent = icon;
    $("confirmTitle").textContent = title;
    $("confirmText").textContent = text;
    $("confirmOkBtn").textContent = ok;
    $("confirmCancelBtn").textContent = t("cancel");
    confirmAction = onYes;
    dlg.returnValue = "";
    dlg.showModal();
    $("confirmCancelBtn").focus();
  }

  // Header "New game" during a running game asks first; the end screen's button doesn't.
  function askNewGame() {
    askConfirm({ icon: "🔄", title: t("confirmNewTitle"), text: t("confirmNewText"), ok: t("newGame") }, newGame);
  }

  // ---------- Adding / removing players mid-game ----------
  const TRASH_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>' +
    '<path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';
  function renderPlayersPanel() {
    const n = game.players.length;
    const details = el("details", "details-view players-view");
    details.open = playersOpen;
    details.addEventListener("toggle", () => { playersOpen = details.open; });

    const summary = el("summary");
    summary.append(
      el("span", "details-title", t("players")),
      el("span", "details-count", `${n}/${MAX_PLAYERS}`)
    );
    details.appendChild(summary);

    const list = el("ul", "manage-list");
    game.players.forEach((name, i) => {
      const li = el("li");
      const btn = el("button", "btn-icon btn-trash");
      btn.type = "button";
      btn.innerHTML = TRASH_ICON;
      btn.disabled = n <= MIN_PLAYERS;
      btn.title = t("removePlayer");
      btn.setAttribute("aria-label", `${t("removePlayer")}: ${name}`);
      btn.addEventListener("click", () => askRemovePlayer(i));
      li.append(avatar(i, "avatar-sm"), el("span", "manage-name", name), btn);
      list.appendChild(li);
    });
    details.appendChild(list);

    if (n < MAX_PLAYERS) {
      const form = el("form", "manage-add");
      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 20;
      input.id = "newPlayerInput";
      input.placeholder = t("playerName");
      input.setAttribute("aria-label", t("playerName"));
      const pts = document.createElement("input");
      pts.type = "number";
      pts.inputMode = "numeric";
      pts.pattern = "[0-9]*";
      pts.min = "0";
      pts.max = String(MAX_POINTS);
      pts.step = "1";
      pts.id = "newPlayerPoints";
      pts.className = "manage-points";
      pts.placeholder = "0";
      pts.title = t("startPoints");
      pts.setAttribute("aria-label", t("startPoints"));
      const add = el("button", "btn btn-secondary", t("add"));
      add.type = "submit";
      form.append(input, pts, add);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        addPlayerMidGame(input.value, pts.value);
      });
      input.addEventListener("input", checkNewName);
      pts.addEventListener("input", () => {
        clampField(pts, 0);
        $("playersError").textContent = "";
      });
      details.appendChild(form);
    }
    const err = el("p", "error manage-error");
    err.id = "playersError";
    err.setAttribute("role", "alert");
    // Average of everyone's totals, to help pick a new player's starting points.
    const avg = el("p", "muted manage-hint", `${t("average")}: `);
    avg.appendChild(el("strong", null, averageScore()));
    details.append(err, avg);

    $("boardPlayers").replaceChildren(details);
  }

  // Mid-game version of the duplicate check: the new name against everyone playing.
  function checkNewName() {
    const input = $("newPlayerInput");
    const key = nameKey(input.value);
    const dup = key !== "" && game.players.some((p) => nameKey(p) === key);
    input.classList.toggle("is-invalid", dup);
    input.setAttribute("aria-invalid", dup);
    $("playersError").textContent = dup ? t("errDuplicate", input.value.trim()) : "";
    return !dup;
  }

  function addPlayerMidGame(raw, rawPoints) {
    const name = raw.trim();
    if (!name || game.players.length >= MAX_PLAYERS) return;
    if (!checkNewName()) {
      $("newPlayerInput").focus();
      return;
    }
    // Starting at or above the limit would end the game on the spot, so stay below it.
    const maxStart = Math.min(MAX_POINTS, game.limit - 1);
    const points = rawPoints === "" ? 0 : Number(rawPoints);
    if (!Number.isInteger(points) || points < 0 || points > maxStart) {
      $("playersError").textContent = t("errStartPoints", maxStart);
      return;
    }
    const free = PLAYER_COLORS.filter((c) => game.colors.indexOf(c) === -1);
    game.players.push(name);
    game.colors.push(free.length ? free[0] : PLAYER_COLORS[game.players.length % PLAYER_COLORS.length]);
    game.starts.push(points);
    game.current.scores.push(""); // earlier rounds stay as they were: the player wasn't in them
    save();
    show();
    const next = $("newPlayerInput");
    if (next) next.focus();
  }

  function askRemovePlayer(i) {
    const name = game.players[i];
    askConfirm({
      icon: "👋",
      title: t("confirmRemoveTitle", name),
      text: t("confirmRemoveText"),
      ok: t("remove"),
    }, () => removePlayer(i));
  }

  function removePlayer(i) {
    if (game.players.length <= MIN_PLAYERS) return;
    const shift = (w) => (w === i ? null : w !== null && w > i ? w - 1 : w);
    game.players.splice(i, 1);
    game.colors.splice(i, 1);
    game.starts.splice(i, 1);
    game.rounds.forEach((r) => {
      r.scores.splice(i, 1);
      r.winner = shift(r.winner);
    });
    game.current.scores.splice(i, 1);
    game.current.winner = shift(game.current.winner);
    save();
    show();
  }

  function newGame() {
    game = null;
    save();
    resetSetup();
    show();
  }

  function rematch() {
    startWith([...game.players], game.limit, game.winBonus);
  }

  // ---------- Detail view (all rounds) ----------
  function renderDetails(container, { open, remember }) {
    const tot = totals();
    const wins = winCounts();
    const order = sortedOrder(tot);

    const details = el("details", "details-view");
    details.open = open;
    if (remember) details.addEventListener("toggle", () => { detailsOpen = details.open; });

    const summary = el("summary");
    summary.append(
      el("span", "details-title", t("detailView")),
      el("span", "details-count", t("rounds", game.rounds.length))
    );
    details.appendChild(summary);

    // Standings
    const standings = el("table", "standings");
    const sh = el("thead");
    const shr = el("tr");
    shr.append(el("th", null, "#"), el("th", "left", t("thPlayer")),
      el("th", null, t("thTotal")), el("th", null, t("thWins")));
    sh.appendChild(shr);
    standings.appendChild(sh);
    const sb = el("tbody");
    order.forEach((i, rank) => {
      const tr = el("tr");
      tr.append(
        el("td", "muted", rank + 1),
        (() => {
          const td = el("td", "left strong");
          const wrap = el("span", "name-with-avatar");
          wrap.append(avatar(i, "avatar-xs"), el("span", null, game.players[i]));
          td.appendChild(wrap);
          return td;
        })(),
        el("td", "strong", tot[i]),
        el("td", null, wins[i])
      );
      sb.appendChild(tr);
    });
    standings.appendChild(sb);
    details.appendChild(standings);

    // Every round, newest first
    if (!game.rounds.length) {
      details.appendChild(el("p", "muted empty-note", t("noRounds")));
    } else {
      const list = el("div", "round-list");
      for (let r = game.rounds.length - 1; r >= 0; r--) {
        const round = game.rounds[r];
        const running = totals(r + 1);
        const card = el("div", "round-card");
        const head = el("div", "round-card-head");
        head.append(
          el("span", "round-card-title", t("round", r + 1)),
          el("span", "round-card-winner", `🏆 ${game.players[round.winner] !== undefined ? game.players[round.winner] : "—"}`)
        );
        card.appendChild(head);

        const grid = el("div", "round-grid");
        for (const i of order) {
          if (i >= round.scores.length) continue; // joined after this round
          const cell = el("div", "round-entry");
          if (round.winner === i) cell.classList.add("won");
          cell.append(
            (() => {
              const n = el("span", "re-name");
              n.append(avatar(i, "avatar-dot"), document.createTextNode(game.players[i]));
              return n;
            })(),
            el("span", "re-value", roundValue(round, i)),
            el("span", "re-total", t("runningTotal", running[i]))
          );
          grid.appendChild(cell);
        }
        card.appendChild(grid);
        list.appendChild(card);
      }
      details.appendChild(list);
    }

    container.replaceChildren(details);
  }

  // ---------- Final screen ----------
  function renderFinal() {
    const tot = totals();
    const wins = winCounts();
    const idx = game.players.map((_, i) => i);
    const hi = Math.max(...tot);
    const lo = Math.min(...tot);
    const mostWins = Math.max(...wins);

    $("finalSub").textContent = t("finalSub", game.rounds.length, game.limit, game.winBonus);
    $("lostName").textContent = namesOf(idx.filter((i) => tot[i] === hi));
    $("lostValue").textContent = t("points", hi);
    $("lowestName").textContent = namesOf(idx.filter((i) => tot[i] === lo));
    $("lowestValue").textContent = t("points", lo);
    $("winsName").textContent = namesOf(idx.filter((i) => wins[i] === mostWins));
    $("winsValue").textContent = t("wins", mostWins);

    renderFinalScores(tot, wins, hi);
    renderDetails($("finalDetails"), { open: true, remember: false });
  }

  // Every player's final total, highest first (same order as the scoreboard).
  // Places still count from the lowest total; equal totals share a place.
  function renderFinalScores(tot, wins, hi) {
    const order = sortedOrder(tot);
    const lo = Math.min(...tot);
    const medals = ["🥇", "🥈", "🥉"];
    const card = el("div", "final-scores");
    card.appendChild(el("h3", "final-scores-title", t("finalScores")));
    const list = el("ol", "final-list");
    order.forEach((i) => {
      const place = tot.filter((v) => v < tot[i]).length; // 0 = best; ties share a place
      const li = el("li", "final-row");
      if (tot[i] === hi) li.classList.add("is-loser");
      else if (tot[i] === lo) li.classList.add("is-best");
      const placeEl = el("span", "final-place", tot[i] === hi ? "😵" : medals[place] !== undefined ? medals[place] : `${place + 1}.`);
      const who = el("span", "final-who");
      who.append(avatar(i), el("span", "final-name", game.players[i]));
      const meta = el("span", "final-wins", t("wins", wins[i]));
      const total = el("span", "final-total", tot[i]);
      li.append(placeEl, who, meta, total);
      list.appendChild(li);
    });
    card.appendChild(list);
    $("finalScores").replaceChildren(card);
  }

  // ---------- View switching ----------
  function show() {
    const playing = !!game;
    const over = playing && isOver();
    $("setup").hidden = playing;
    $("board").hidden = !playing || over;
    $("final").hidden = !over;
    $("newGameBtn").hidden = !playing || over;
    $("langSwitch").hidden = playing; // language is picked on the start screen
    if (over) {
      renderFinal();
    } else if (playing) {
      renderBoard();
    }
  }

  // ---------- Wire up ----------
  document.querySelectorAll(".flag-btn").forEach((b) =>
    b.addEventListener("click", () => setLang(b.dataset.lang))
  );
  $("addPlayerBtn").addEventListener("click", () => {
    addPlayerInput();
    const lastLi = playerInputs.lastElementChild;
    if (lastLi) lastLi.querySelector("input").focus();
  });
  $("startBtn").addEventListener("click", startGame);
  $("scoreLimit").max = String(MAX_POINTS);
  $("scoreLimit").addEventListener("input", () => clampField($("scoreLimit"), 1));
  $("winBonus").max = String(MAX_POINTS);
  $("winBonus").addEventListener("input", () => clampField($("winBonus"), 0));
  $("finishRoundBtn").addEventListener("click", finishRound);
  $("undoBtn").addEventListener("click", undoRound);
  $("newGameBtn").addEventListener("click", askNewGame);
  $("confirmDialog").addEventListener("close", () => {
    const action = confirmAction;
    confirmAction = null;
    if ($("confirmDialog").returnValue === "confirm" && action) action();
  });
  // Tapping outside the dialog cancels it.
  $("confirmDialog").addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close("cancel");
  });
  $("finalUndoBtn").addEventListener("click", undoRound);
  $("rematchBtn").addEventListener("click", rematch);
  $("finalNewBtn").addEventListener("click", newGame);

  // Scrolling the mouse wheel over a focused number field shouldn't change its value.
  document.addEventListener("wheel", (e) => {
    if (e.target instanceof HTMLInputElement && e.target.type === "number" &&
        document.activeElement === e.target) e.target.blur();
  }, { passive: true });

  applyStaticText();
  resetSetup();
  show();
})();
