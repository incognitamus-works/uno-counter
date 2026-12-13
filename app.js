(() => {
  "use strict";

  const MAX_PLAYERS = 10;
  const MIN_PLAYERS = 2;
  const WIN_BONUS = -20;
  const DEFAULT_LIMIT = 501;
  const STORAGE_KEY = "uno-counter-v1";
  const LANG_KEY = "uno-counter-lang";

  const $ = (id) => document.getElementById(id);

  // ---------- Translations ----------
  // Bosnian plural: 1 runda, 2–4 runde, 5+ rundi (21 runda, 22 runde, 11–14 rundi).
  function bsPlural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (b === 1 && a !== 11) return one;
    if (b >= 2 && b <= 4 && (a < 12 || a > 14)) return few;
    return many;
  }

  const STRINGS = {
    en: {
      newGame: "New game",
      scoreLimit: "Score limit",
      scoreLimitHint: "The game ends when a player reaches this score. That player loses.",
      players: "Players",
      addPlayer: "+ Add player",
      playerName: "Player name",
      removePlayer: "Remove player",
      startGame: "Start game",
      errLimit: "Score limit must be a whole number above 0.",
      errMinPlayers: (n) => `Enter at least ${n} player names.`,
      errUnique: "Player names must be different.",
      round: (n) => `Round ${n}`,
      boardHint: "Tap the <strong>winner's name</strong>, then enter everyone else's points. The winner gets <strong>&minus;20</strong> (totals can go negative).",
      finishHint: "Tap the winner's name first",
      undo: "Undo",
      finishRound: "Finish round",
      colPlayer: "Player",
      colTotal: "Total",
      colLast: "Last",
      rowLastRound: "Last round",
      tapWinner: (name) => `Tap if ${name} won this round (−20)`,
      wonLast: "Won the last round (−20 included)",
      pointsFor: (name, n) => `${name}: points for round ${n}`,
      errNoWinner: "Tap the name of the player who won this round before finishing it.",
      errWhole: "Scores must be whole numbers.",
      confirmNew: "Start a new game? The current scores will be cleared.",
      detailView: "Detail view",
      rounds: (n) => `${n} round${n === 1 ? "" : "s"}`,
      thPlayer: "Player",
      thTotal: "Total",
      thWins: "Wins",
      noRounds: "No rounds played yet.",
      gameOver: "Game over",
      finalSub: (r, l) => `Rounds played: ${r} · Score limit: ${l}`,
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
      players: "Igrači",
      addPlayer: "+ Dodaj igrača",
      playerName: "Ime igrača",
      removePlayer: "Ukloni igrača",
      startGame: "Započni igru",
      errLimit: "Limit bodova mora biti cijeli broj veći od 0.",
      errMinPlayers: (n) => `Unesite imena najmanje ${n} igrača.`,
      errUnique: "Imena igrača moraju biti različita.",
      round: (n) => `Runda ${n}`,
      boardHint: "Dodirnite <strong>ime pobjednika</strong>, zatim unesite bodove ostalih igrača. Pobjednik dobija <strong>&minus;20</strong> (zbir može ići u minus).",
      finishHint: "Prvo dodirnite ime pobjednika",
      undo: "Poništi",
      finishRound: "Završi rundu",
      colPlayer: "Igrač",
      colTotal: "Ukupno",
      colLast: "Zadnja",
      rowLastRound: "Zadnja runda",
      tapWinner: (name) => `Dodirnite ako je ${name} pobijedio/la u ovoj rundi (−20)`,
      wonLast: "Pobjeda u zadnjoj rundi (uključeno −20)",
      pointsFor: (name, n) => `${name}: bodovi za rundu ${n}`,
      errNoWinner: "Prije završetka runde dodirnite ime igrača koji je pobijedio.",
      errWhole: "Bodovi moraju biti cijeli brojevi.",
      confirmNew: "Započeti novu igru? Trenutni rezultati će biti obrisani.",
      detailView: "Detaljan pregled",
      rounds: (n) => `${n} ${bsPlural(n, "runda", "runde", "rundi")}`,
      thPlayer: "Igrač",
      thTotal: "Ukupno",
      thWins: "Pobjede",
      noRounds: "Još nije odigrana nijedna runda.",
      gameOver: "Kraj igre",
      finalSub: (r, l) => `Odigrane runde: ${r} · Limit bodova: ${l}`,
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
    const v = STRINGS[lang][key] ?? STRINGS.en[key];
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
  // game = { limit, players: [string],
  //          rounds: [{ scores: [number], winner: number }],
  //          current: { scores: [string], winner: number|null } }
  let game = load();
  let detailsOpen = false; // remembers whether the board's Detail view is expanded

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const g = raw ? JSON.parse(raw) : null;
      if (g && !g.limit) g.limit = DEFAULT_LIMIT; // games saved before limits existed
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
  // Points a player gets for a round: entered points, minus 20 if they won.
  function roundValue(round, i) {
    return (Number(round.scores[i]) || 0) + (round.winner === i ? WIN_BONUS : 0);
  }

  function totals(upTo = game.rounds.length) {
    return game.players.map((_, i) =>
      game.rounds.slice(0, upTo).reduce((sum, r) => sum + roundValue(r, i), 0)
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
      <span class="num"></span>
      <input type="text" maxlength="20" />
      <button type="button" class="btn-icon">&times;</button>`;
    const input = li.querySelector("input");
    input.value = value;
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const next = li.nextElementSibling?.querySelector("input");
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

  function refreshSetup() {
    const items = [...playerInputs.children];
    items.forEach((li, i) => {
      li.querySelector(".num").textContent = `${i + 1}.`;
      li.querySelector("input").placeholder = t("playerName");
      const btn = li.querySelector("button");
      btn.disabled = items.length <= MIN_PLAYERS;
      btn.title = t("removePlayer");
      btn.setAttribute("aria-label", t("removePlayer"));
    });
    $("playerCount").textContent = `(${items.length}/${MAX_PLAYERS})`;
    $("addPlayerBtn").disabled = items.length >= MAX_PLAYERS;
    $("setupError").textContent = "";
  }

  function startGame() {
    const names = [...playerInputs.querySelectorAll("input")].map((i) => i.value.trim());
    const filled = names.filter(Boolean);
    const limit = Number($("scoreLimit").value);
    const err = $("setupError");

    if (!Number.isInteger(limit) || limit < 1) {
      err.textContent = t("errLimit");
      return;
    }
    if (filled.length < MIN_PLAYERS) {
      err.textContent = t("errMinPlayers", MIN_PLAYERS);
      return;
    }
    const lower = filled.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) {
      err.textContent = t("errUnique");
      return;
    }

    startWith(filled, limit);
  }

  function startWith(players, limit) {
    game = { limit, players, rounds: [], current: null };
    game.current = freshCurrent();
    detailsOpen = false;
    save();
    show();
  }

  function resetSetup() {
    $("scoreLimit").value = DEFAULT_LIMIT;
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
  // Phones get a rotated table: one row per player instead of one column per player.
  const mobileQuery = window.matchMedia("(max-width: 640px)");
  mobileQuery.addEventListener("change", () => { if (game) show(); });

  const thead = document.querySelector("#scoreTable thead");
  const tbody = document.querySelector("#scoreTable tbody");

  // Player name doubles as the "won this round" button.
  function nameButton(i) {
    const name = game.players[i];
    const btn = el("button", "name-btn", name);
    btn.type = "button";
    btn.dataset.player = i;
    btn.title = t("tapWinner", name);
    btn.addEventListener("click", () => {
      setWinner(game.current.winner === i ? null : i);
      btn.blur(); // no lingering focus ring after a tap
    });
    return btn;
  }

  function totalCell(i, tot, best) {
    const td = el("td", "total-cell", tot[i]);
    if (tot[i] < 0) td.classList.add("negative");
    if (game.rounds.length > 0 && tot[i] === best) td.classList.add("leader");
    return td;
  }

  // Score entry for the ongoing round. For the winner the field is swapped for a trophy.
  function inputCell(i) {
    const td = el("td", "current-cell");
    td.dataset.player = i;
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.pattern = "[0-9]*";
    input.step = "1";
    input.placeholder = "0";
    input.setAttribute("aria-label", t("pointsFor", game.players[i], game.rounds.length + 1));
    input.value = game.current.scores[i];
    input.addEventListener("input", () => {
      game.current.scores[i] = input.value;
      $("boardError").textContent = "";
      save();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") finishRound();
    });
    const trophy = el("span", "winner-mark");
    trophy.innerHTML = `<span class="trophy" aria-hidden="true">🏆</span><span>&minus;20</span>`;
    td.append(input, trophy);
    return td;
  }

  function lastRoundCell(i) {
    const last = game.rounds[game.rounds.length - 1];
    if (!last) return el("td", "last-cell empty", "–");
    const td = el("td", "last-cell", roundValue(last, i));
    if (last.winner === i) {
      td.classList.add("won");
      td.title = t("wonLast");
    }
    return td;
  }

  function renderBoard() {
    $("limitValue").textContent = game.limit;
    $("roundBadge").textContent = t("round", game.rounds.length + 1);
    $("boardError").textContent = "";
    $("undoBtn").disabled = game.rounds.length === 0;

    const mobile = mobileQuery.matches;
    $("scoreTable").classList.toggle("rotated", mobile);

    const tot = totals();
    const best = Math.min(...tot);
    const order = sortedOrder(tot);
    const roundNo = game.rounds.length + 1;

    thead.replaceChildren();
    tbody.replaceChildren();

    if (mobile) {
      // Header: Player | Total | Round N | Last
      const head = el("tr");
      head.append(
        el("th", "col-label", t("colPlayer")),
        el("th", "col-label", t("colTotal")),
        el("th", "col-label current-head", t("round", roundNo)),
        el("th", "col-label", t("colLast"))
      );
      thead.appendChild(head);

      for (const i of order) {
        const tr = el("tr");
        const nameTd = el("th", "player-cell");
        nameTd.scope = "row";
        nameTd.appendChild(nameButton(i));
        tr.append(nameTd, totalCell(i, tot, best), inputCell(i), lastRoundCell(i));
        tbody.appendChild(tr);
      }
    } else {
      // Columns are players (sorted); rows are Player / Total / Round N / Last round.
      const head = el("tr");
      head.append(el("th", "row-label", t("colPlayer")));
      for (const i of order) {
        const th = el("th", "player-cell");
        th.appendChild(nameButton(i));
        head.appendChild(th);
      }
      thead.appendChild(head);

      const rows = [
        ["total-row", t("colTotal"), (i) => totalCell(i, tot, best)],
        ["current-row", t("round", roundNo), inputCell],
        ["last-row", t("rowLastRound"), lastRoundCell],
      ];
      for (const [cls, label, make] of rows) {
        const tr = el("tr", cls);
        tr.append(el("td", "row-label", label));
        for (const i of order) tr.appendChild(make(i));
        tbody.appendChild(tr);
      }
    }

    renderDetails($("boardDetails"), { open: detailsOpen, remember: true });
    syncWinnerUI();
  }

  function setWinner(i) {
    game.current.winner = i;
    // The winner takes no card points this round, only the −20.
    if (i !== null) {
      game.current.scores[i] = "";
      const input = tbody.querySelector(`.current-cell[data-player="${i}"] input`);
      if (input) input.value = "";
    }
    $("boardError").textContent = "";
    save();
    syncWinnerUI();
  }

  // Highlight the chosen winner without re-rendering inputs (keeps focus & typing).
  function syncWinnerUI() {
    const w = game.current.winner;
    $("scoreTable").querySelectorAll(".name-btn").forEach((btn) => {
      const on = Number(btn.dataset.player) === w;
      btn.classList.toggle("selected", on);
      btn.setAttribute("aria-pressed", on);
    });
    $("scoreTable").querySelectorAll(".current-cell").forEach((td) => {
      td.classList.toggle("is-winner", Number(td.dataset.player) === w);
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
    if (others.some((s) => s !== "" && !Number.isInteger(Number(s)))) {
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
      scores: last.scores.map((s) => (s === 0 ? "" : String(s))),
      winner: last.winner,
    };
    save();
    show();
  }

  function newGame() {
    if (game && game.rounds.length && !isOver() && !confirm(t("confirmNew"))) return;
    game = null;
    save();
    resetSetup();
    show();
  }

  function rematch() {
    startWith([...game.players], game.limit);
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
        el("td", "left strong", game.players[i]),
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
          el("span", "round-card-winner", `🏆 ${game.players[round.winner] ?? "—"}`)
        );
        card.appendChild(head);

        const grid = el("div", "round-grid");
        for (const i of order) {
          const cell = el("div", "round-entry");
          if (round.winner === i) cell.classList.add("won");
          cell.append(
            el("span", "re-name", game.players[i]),
            el("span", "re-value", roundValue(round, i)),
            el("span", "re-total", `= ${running[i]}`)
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

    $("finalSub").textContent = t("finalSub", game.rounds.length, game.limit);
    $("lostName").textContent = namesOf(idx.filter((i) => tot[i] === hi));
    $("lostValue").textContent = t("points", hi);
    $("lowestName").textContent = namesOf(idx.filter((i) => tot[i] === lo));
    $("lowestValue").textContent = t("points", lo);
    $("winsName").textContent = namesOf(idx.filter((i) => wins[i] === mostWins));
    $("winsValue").textContent = t("wins", mostWins);

    renderDetails($("finalDetails"), { open: true, remember: false });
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
    playerInputs.lastElementChild?.querySelector("input").focus();
  });
  $("startBtn").addEventListener("click", startGame);
  $("finishRoundBtn").addEventListener("click", finishRound);
  $("undoBtn").addEventListener("click", undoRound);
  $("newGameBtn").addEventListener("click", newGame);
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
