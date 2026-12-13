(() => {
  "use strict";

  const MAX_PLAYERS = 10;
  const MIN_PLAYERS = 2;
  const WIN_BONUS = -20;
  const DEFAULT_LIMIT = 501;
  const STORAGE_KEY = "uno-counter-v1";

  const $ = (id) => document.getElementById(id);

  // ---------- State ----------
  // game = { name, limit, players: [string],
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
  function sortedOrder(t = totals()) {
    return game.players.map((_, i) => i).sort((a, b) => t[b] - t[a] || a - b);
  }

  function isOver() {
    return game.rounds.length > 0 && Math.max(...totals()) >= game.limit;
  }

  function freshCurrent() {
    return { scores: game.players.map(() => ""), winner: null };
  }

  function namesOf(indexes) {
    const names = indexes.map((i) => game.players[i]);
    return names.length > 1
      ? `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`
      : names[0];
  }

  // ---------- Setup screen ----------
  const playerInputs = $("playerInputs");

  function addPlayerInput(value = "") {
    if (playerInputs.children.length >= MAX_PLAYERS) return;
    const li = document.createElement("li");
    li.innerHTML = `
      <span class="num"></span>
      <input type="text" maxlength="20" placeholder="Player name" />
      <button type="button" class="btn-icon" title="Remove player" aria-label="Remove player">&times;</button>`;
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
      li.querySelector("button").disabled = items.length <= MIN_PLAYERS;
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
      err.textContent = "Score limit must be a whole number above 0.";
      return;
    }
    if (filled.length < MIN_PLAYERS) {
      err.textContent = `Enter at least ${MIN_PLAYERS} player names.`;
      return;
    }
    const lower = filled.map((n) => n.toLowerCase());
    if (new Set(lower).size !== lower.length) {
      err.textContent = "Player names must be unique.";
      return;
    }

    startWith($("gameName").value.trim() || "UNO Scoreboard", filled, limit);
  }

  function startWith(name, players, limit) {
    game = { name, limit, players, rounds: [], current: null };
    game.current = freshCurrent();
    detailsOpen = false;
    save();
    show();
  }

  function resetSetup() {
    $("gameName").value = "";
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
    btn.title = `Tap if ${name} won this round (−20)`;
    btn.addEventListener("click", () =>
      setWinner(game.current.winner === i ? null : i)
    );
    return btn;
  }

  function totalCell(i, t, best) {
    const td = el("td", "total-cell", t[i]);
    if (t[i] < 0) td.classList.add("negative");
    if (game.rounds.length > 0 && t[i] === best) td.classList.add("leader");
    return td;
  }

  function inputCell(i) {
    const td = el("td", "current-cell");
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "numeric";
    input.pattern = "[0-9]*";
    input.step = "1";
    input.placeholder = "0";
    input.setAttribute("aria-label", `${game.players[i]} points for round ${game.rounds.length + 1}`);
    input.value = game.current.scores[i];
    input.addEventListener("input", () => {
      game.current.scores[i] = input.value;
      $("boardError").textContent = "";
      save();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") finishRound();
    });
    td.appendChild(input);
    return td;
  }

  function lastRoundCell(i) {
    const last = game.rounds[game.rounds.length - 1];
    if (!last) return el("td", "last-cell empty", "–");
    const td = el("td", "last-cell", roundValue(last, i));
    if (last.winner === i) {
      td.classList.add("won");
      td.title = "Won the last round (−20 included)";
    }
    return td;
  }

  function renderBoard() {
    $("boardTitle").textContent = game.name;
    $("limitValue").textContent = game.limit;
    $("roundNumber").textContent = game.rounds.length + 1;
    $("boardError").textContent = "";
    $("undoBtn").disabled = game.rounds.length === 0;

    const mobile = mobileQuery.matches;
    $("scoreTable").classList.toggle("rotated", mobile);

    const t = totals();
    const best = Math.min(...t);
    const order = sortedOrder(t);
    const roundNo = game.rounds.length + 1;

    thead.replaceChildren();
    tbody.replaceChildren();

    if (mobile) {
      // Header: Player | Total | Round N | Last
      const head = el("tr");
      head.append(
        el("th", "col-label", "Player"),
        el("th", "col-label", "Total"),
        el("th", "col-label current-head", `Round ${roundNo}`),
        el("th", "col-label", "Last")
      );
      thead.appendChild(head);

      for (const i of order) {
        const tr = el("tr");
        const nameTd = el("th", "player-cell");
        nameTd.scope = "row";
        nameTd.appendChild(nameButton(i));
        tr.append(nameTd, totalCell(i, t, best), inputCell(i), lastRoundCell(i));
        tbody.appendChild(tr);
      }
    } else {
      // Columns are players (sorted); rows are Player / Total / Round N / Last round.
      const head = el("tr");
      head.append(el("th", "row-label", "Player"));
      for (const i of order) {
        const th = el("th", "player-cell");
        th.appendChild(nameButton(i));
        head.appendChild(th);
      }
      thead.appendChild(head);

      const rows = [
        ["total-row", "Total", (i) => totalCell(i, t, best)],
        ["current-row", `Round ${roundNo}`, inputCell],
        ["last-row", "Last round", lastRoundCell],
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
    $("finishRoundBtn").disabled = w === null;
    $("finishHint").hidden = w !== null;
  }

  function finishRound() {
    const { scores, winner } = game.current;
    const err = $("boardError");

    if (winner === null) {
      err.textContent = "Tap the name of the player who won this round before finishing it.";
      return;
    }
    if (scores.some((s) => s !== "" && !Number.isInteger(Number(s)))) {
      err.textContent = "Scores must be whole numbers.";
      return;
    }

    game.rounds.push({ scores: scores.map((s) => Number(s) || 0), winner });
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
    if (game && game.rounds.length && !isOver() &&
        !confirm("Start a new scoreboard? The current scores will be cleared.")) return;
    game = null;
    save();
    resetSetup();
    show();
  }

  function rematch() {
    startWith(game.name, [...game.players], game.limit);
  }

  // ---------- Detail view (all rounds) ----------
  function renderDetails(container, { open, remember }) {
    const t = totals();
    const wins = winCounts();
    const order = sortedOrder(t);

    const details = el("details", "details-view");
    details.open = open;
    if (remember) details.addEventListener("toggle", () => { detailsOpen = details.open; });

    const summary = el("summary");
    summary.append(
      el("span", "details-title", "Detail view"),
      el("span", "details-count", `${game.rounds.length} round${game.rounds.length === 1 ? "" : "s"}`)
    );
    details.appendChild(summary);

    // Standings
    const standings = el("table", "standings");
    standings.innerHTML = `<thead><tr><th>#</th><th class="left">Player</th><th>Total</th><th>Wins</th></tr></thead>`;
    const sb = el("tbody");
    order.forEach((i, rank) => {
      const tr = el("tr");
      tr.append(
        el("td", "muted", rank + 1),
        el("td", "left strong", game.players[i]),
        el("td", "strong", t[i]),
        el("td", null, wins[i])
      );
      sb.appendChild(tr);
    });
    standings.appendChild(sb);
    details.appendChild(standings);

    // Every round, newest first
    if (!game.rounds.length) {
      details.appendChild(el("p", "muted empty-note", "No rounds played yet."));
    } else {
      const list = el("div", "round-list");
      for (let r = game.rounds.length - 1; r >= 0; r--) {
        const round = game.rounds[r];
        const running = totals(r + 1);
        const card = el("div", "round-card");
        const head = el("div", "round-card-head");
        head.append(
          el("span", "round-card-title", `Round ${r + 1}`),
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
    const t = totals();
    const wins = winCounts();
    const idx = game.players.map((_, i) => i);
    const hi = Math.max(...t);
    const lo = Math.min(...t);
    const mostWins = Math.max(...wins);

    const losers = idx.filter((i) => t[i] === hi);
    const lowest = idx.filter((i) => t[i] === lo);
    const winners = idx.filter((i) => wins[i] === mostWins);

    $("finalTitle").textContent = game.name;
    $("finalSub").textContent =
      `${game.rounds.length} round${game.rounds.length === 1 ? "" : "s"} played · score limit ${game.limit}`;
    $("lostName").textContent = namesOf(losers);
    $("lostValue").textContent = `${hi} points`;
    $("lowestName").textContent = namesOf(lowest);
    $("lowestValue").textContent = `${lo} points`;
    $("winsName").textContent = namesOf(winners);
    $("winsValue").textContent = `${mostWins} win${mostWins === 1 ? "" : "s"}`;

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
    if (over) {
      renderFinal();
      window.scrollTo(0, 0);
    } else if (playing) {
      renderBoard();
    }
  }

  // ---------- Wire up ----------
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

  resetSetup();
  show();
})();
