// Plan Next Season: the planner's logic, for part 4 of the guide. No libraries. Every number about the farm comes from farm-data.js
// (window.FARM), which tools/make_data.py writes.
//
// A plan is a number of 0.05-acre steps for each crop. For a plan and a set of numbers ("budget" or "records"), each
// crop grows acres x yield; the market buys up to its limit and the rest isn't sold at market; what's left is sales
// less crop costs (her own labor isn't counted). Hours add up month by month. A plan fits when it stays inside her
// land, her hours in every month, and her money for the season.
(function () {
  "use strict";
  const F = window.FARM;
  // Its parts (records, plan, prompts) sit in separate blocks of part 4, and every id and class it uses starts with
  // "pl-", so it looks them up across the page.
  const root = document;
  if (!F || !root.getElementById("pl-crops")) return;

  const crops = F.crops, months = F.months, farm = F.farm;
  const step = farm.step, maxSteps = Math.round(farm.maxAcresPerCrop / step);
  const toSteps = (plan) => crops.map((c) => Math.round((plan[c.id] || 0) / step));
  const state = { set: "budget", steps: toSteps(F.plans.season1), second: false, search: null, stepNo: 1, note: "" };

  // ---------- formatting ----------
  const money = (v) => (v < 0 ? "−$" : "$") + Math.round(Math.abs(v)).toLocaleString("en-US");
  const price = (v) => "$" + v.toFixed(2);
  const num = (v) => Math.round(v).toLocaleString("en-US");
  const pct = (v) => Math.round(100 * v) + "%";
  const acreText = (k) => (k === 0 ? "none" : `${Math.round(k * step * 100) / 100} acre`);
  const cropUnits = (c, n) => (c.units === "melons" ? `${num(n)} melons` : `${num(n)} ${c.units} of ${c.name.toLowerCase()}`);
  const MONTH_NAMES = { Apr: "April", May: "May", Jun: "June", Jul: "July", Aug: "August", Sep: "September", Oct: "October" };
  const listText = (xs) => (xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1]);

  // ---------- the arithmetic ----------
  const demand = () => (state.second ? farm.secondMarket.demand : 1);
  const hoursHave = () => farm.hours.map((h, m) => h - (state.second ? farm.secondMarket.hoursLost[m] : 0));

  function cropResult(i, k, setName) {
    const n = F.sets[setName].crops[crops[i].id];
    const a = k * step;
    const limit = n.marketLimit == null ? null : n.marketLimit * demand();
    const out = { acres: a, cost: a * n.cost, hours: n.hours.map((h) => a * h) };
    for (const [year, y] of [["typical", n.yield], ["dry", n.dryYield]]) {
      if (y == null) { out[year] = null; continue; }
      const grown = a * y, sold = limit == null ? grown : Math.min(grown, limit);
      out[year] = { grown, sold, notSold: grown - sold, kept: sold * n.price - out.cost };
    }
    return out;
  }

  function planResult(steps, setName) {
    const per = steps.map((k, i) => cropResult(i, k, setName));
    const have = hoursHave();
    const hours = months.map((_, m) => per.reduce((s, r) => s + r.hours[m], 0));
    const land = per.reduce((s, r) => s + r.acres, 0);
    const cost = per.reduce((s, r) => s + r.cost, 0);
    const kept = per.reduce((s, r) => s + r.typical.kept, 0);
    const dryKnown = per.every((r) => r.dry != null);
    const dry = dryKnown ? per.reduce((s, r) => s + r.dry.kept, 0) : null;
    const over = months.map((name, m) => ({ name, need: hours[m], have: have[m] })).filter((x) => x.need > x.have + 1e-9);
    const problems = [];
    if (land > farm.acres + 1e-9) problems.push(`it needs ${num(land)} acres and she has ${farm.acres}`);
    for (const o of over) problems.push(`${MONTH_NAMES[o.name]} needs ${num(o.need)} field hours and she has ${num(o.have)}`);
    if (cost > farm.cash + 1e-9) problems.push(`the crops cost ${money(cost)} and she spends ${money(farm.cash)}`);
    const totalHours = hours.reduce((s, h) => s + h, 0);
    return { per, have, hours, land, cost, kept, dry, over, problems, fits: problems.length === 0, totalHours };
  }

  // Find the plan that leaves the most after crop costs and still fits. It's arithmetic, not AI: it walks crop by
  // crop through every plan, drops a branch as soon as land, money or a month's hours run out (more acres only make
  // that worse), and drops a branch that can't beat the best plan so far even if every crop left did its best.
  function search(setName) {
    const C = crops.length, M = months.length, have = hoursHave();
    const pre = crops.map((_, i) => Array.from({ length: maxSteps + 1 }, (_, k) => cropResult(i, k, setName)));
    const bestAlone = pre.map((rs) => Math.max(...rs.map((r) => r.typical.kept)));
    const tail = new Array(C + 1).fill(0);
    for (let i = C - 1; i >= 0; i--) tail[i] = tail[i + 1] + bestAlone[i];
    const hours = new Float64Array(M), steps = new Array(C).fill(0);
    let best = null, bestScore = -Infinity, bestHours = Infinity;
    function walk(i, land, cost, score) {
      if (score + tail[i] < bestScore - 0.5) return;
      if (i === C) {
        let h = 0;
        for (let m = 0; m < M; m++) h += hours[m];
        if (score > bestScore + 0.5 || (Math.abs(score - bestScore) <= 0.5 && h < bestHours)) {
          bestScore = score; bestHours = h; best = steps.slice();
        }
        return;
      }
      for (let k = 0; k <= maxSteps; k++) {
        const r = pre[i][k];
        const l = land + r.acres, c = cost + r.cost;
        if (l > farm.acres + 1e-9 || c > farm.cash + 1e-9) break;
        let ok = true;
        for (let m = 0; m < M; m++) { hours[m] += r.hours[m]; if (hours[m] > have[m] + 1e-9) ok = false; }
        if (ok) { steps[i] = k; walk(i + 1, l, c, score + r.typical.kept); }
        for (let m = 0; m < M; m++) hours[m] -= r.hours[m];
        if (!ok) break;
      }
      steps[i] = 0;
    }
    walk(0, 0, 0, 0);
    return { best, plans: Math.pow(maxSteps + 1, C) };
  }

  // ---------- the page ----------
  const $ = (sel) => root.querySelector(sel);
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else e.setAttribute(k, v);
    }
    for (const kid of kids) if (kid != null) e.append(kid);
    return e;
  };

  // What her records said: season 1 against season 3, and each crop's harvest against what sold.
  (function recordsPanel() {
    const [s1, , s3] = F.seasons;
    const july = months.indexOf("Jul");
    const cards = [
      ["Left after crop costs", money(s1.kept), money(s3.kept)],
      ["Field hours in July", num(s1.hours[july]), num(s3.hours[july])],
      ["Not sold at her market", pct(s1.notSoldShare), pct(s3.notSoldShare)],
      ["Acres planted", String(s1.acres), String(s3.acres)],
    ];
    $("#pl-rec-cards").replaceChildren(...cards.map(([label, a, b]) => el("div", { class: "pl-rec-card" },
      el("p", { class: "pl-rec-label", text: label }),
      el("p", { class: "pl-rec-change" },
        el("span", { class: "pl-rec-from", text: a }),
        el("span", { class: "pl-rec-arrow", "aria-hidden": "true", text: " → " }),
        el("span", { class: "visually-hidden", text: " in season 1, " }),
        el("span", { class: "pl-rec-to", text: b }),
        el("span", { class: "visually-hidden", text: " in season 3" })))));
    const head = el("tr", {}, el("th", { scope: "col", text: "Crop" }),
      ...F.seasons.map((s) => el("th", { scope: "col", text: `Season ${s.season}${s.weather === "ordinary" ? "" : ` (${s.weather})`}` })));
    const body = crops.map((c) => el("tr", {}, el("th", { scope: "row", text: c.name }),
      ...F.seasons.map((s) => {
        const r = s.crops[c.name];
        if (!r) return el("td", { class: "pl-rec-none", text: "not planted" });
        const share = r.harvested ? r.sold / r.harvested : 1;
        return el("td", {},
          el("span", { class: "pl-rec-cell", text: `sold ${num(r.sold)} of ${num(r.harvested)} ${c.units}` }),
          el("span", { class: "pl-rec-bar", "aria-hidden": "true" },
            el("span", { class: "pl-rec-bar-sold", style: `width:${Math.round(100 * share)}%` })));
      })));
    $("#pl-rec-table").replaceChildren(el("thead", {}, head), el("tbody", {}, ...body));
  })();

  // Crop rows: a slider each, and a line saying what that many acres grows, sells and leaves.
  crops.forEach((c, i) => {
    const id = `pl-c-${c.id}`;
    const input = el("input", { type: "range", id, min: "0", max: String(maxSteps), step: "1", value: "0", "aria-describedby": `${id}-out` });
    input.addEventListener("input", () => { state.steps[i] = +input.value; state.search = null; state.note = ""; state.stepNo = 0; render(); });
    $("#pl-crops").append(el("div", { class: "pl-crop" },
      el("div", { class: "pl-crop-head" },
        el("label", { for: id, class: "pl-crop-name" },
          el("span", { class: `swatch crop-${c.id}`, "aria-hidden": "true", text: c.letter }), c.name + (c.drip ? "" : " "),
          c.drip ? null : el("span", { class: "pl-nodrip", text: "no irrigation" })),
        el("span", { class: "pl-crop-acres", id: `${id}-acres`, "aria-hidden": "true" })),
      input,
      el("p", { class: "pl-crop-out", id: `${id}-out` })));
  });

  root.querySelectorAll('input[name="pl-set"]').forEach((r) => r.addEventListener("change", () => {
    if (r.checked) { state.set = r.value; state.search = null; state.note = ""; state.stepNo = 0; render(); }
  }));
  $("#pl-second").addEventListener("change", (e) => { state.second = e.target.checked; state.search = null; state.note = ""; state.stepNo = 0; render(); });
  $("#pl-best").addEventListener("click", () => { runSearch(); render(); $("#pl-search").focus(); });
  $("#pl-clear").addEventListener("click", () => { state.steps = crops.map(() => 0); state.search = null; state.note = ""; state.stepNo = 0; render(); });

  function runSearch() {
    const t0 = performance.now();
    const s = search(state.set);
    if (s.best) state.steps = s.best;
    state.search = { ...s, set: state.set, second: state.second, ms: performance.now() - t0 };
  }

  // The four steps of the story
  const STEPS = {
    1: () => { state.set = "budget"; state.second = false; state.steps = toSteps(F.plans.season1); state.search = null;
      const r = planResult(state.steps, "budget");
      const july = months.indexOf("Jul");
      state.note = `Her first plan, made from published budgets. On paper it fits, and if she sold everything it would leave ${money(r.kept)} after crop costs. ` +
        `On paper its July needs ${num(r.hours[july])} field hours. Her real first July took ${num(F.seasons[0].hours[july])}.`; },
    2: () => { state.set = "records"; state.second = false; state.steps = toSteps(F.plans.season1); state.search = null;
      const paper = planResult(state.steps, "budget"), r = planResult(state.steps, "records");
      const big = r.per.map((p, i) => ({ c: crops[i], n: p.typical.notSold, v: p.typical.notSold * F.sets.records.crops[crops[i].id].price }))
        .filter((x) => x.n > 0.5).sort((a, b) => b.v - a.v).slice(0, 2);
      const over = r.over.map((o) => `${MONTH_NAMES[o.name]} runs ${num(o.need - o.have)} hours over`);
      state.note = `The same plan with her own numbers leaves ${money(r.kept)}, not ${money(paper.kept)}. Her yields are lower than the budgets', ` +
        `and her market doesn't buy ${big.map((x) => cropUnits(x.c, x.n)).join(" or ")}.` + (over.length ? ` ${listText(over)}.` : "") +
        ` (This is the plan at today's prices and market. In season 1 it left ${money(F.seasons[0].kept)}.)`; },
    3: () => { state.set = "records"; state.second = false; runSearch();
      const r = planResult(state.steps, "records");
      const s3 = toSteps(F.plans.season3);
      const near = state.steps.reduce((d, k, i) => d + Math.abs(k - s3[i]), 0) * step <= 0.15 + 1e-9;
      state.note = `The best plan from her own numbers leaves ${money(r.kept)} and uses ${Math.round(r.land * 100) / 100} of her ${farm.acres} acres.` +
        (near ? " It's almost what she planted in season 3: her records had already moved her most of the way." : "") +
        " Her market, not her land, is the limit. What would you tell her next?"; },
    4: () => {
      state.set = "records";
      state.second = false;
      const before = search("records").best, beforeKept = planResult(before, "records").kept;
      state.second = true;
      runSearch();
      const r = planResult(state.steps, "records");
      const full = r.hours.map((h, m) => ({ m, left: r.have[m] - h })).filter((x) => x.left < 5).map((x) => MONTH_NAMES[months[x.m]]);
      const name = (i) => crops[i].name.toLowerCase();
      const dropped = [], shrank = [], grew = [];
      state.steps.forEach((k, i) => {
        if (k === 0 && before[i] > 0) dropped.push(name(i));
        else if (k < before[i]) shrank.push(name(i));
        else if (k > before[i]) grew.push(name(i));
      });
      const changes = [];
      if (dropped.length) changes.push(`${listText(dropped)} ${dropped.length > 1 ? "drop" : "drops"} out`);
      if (shrank.length) changes.push(`${listText(shrank)} ${shrank.length > 1 ? "shrink" : "shrinks"}`);
      if (grew.length) changes.push(`${listText(grew)} ${grew.length > 1 ? "grow" : "grows"}`);
      state.note = `A second market day brings more customers, and costs her about 7 field hours a week. The best plan now leaves ` +
        `${money(r.kept)}, up from ${money(beforeKept)}.` +
        (full.length ? ` ${listText(full)} ${full.length > 1 ? "are" : "is"} full, so her hours are the limit now.` : "") +
        (changes.length ? ` Compared with step 3: ${changes.join("; ")}.` : "");
    },
  };
  root.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => {
    state.stepNo = +b.dataset.step;
    STEPS[state.stepNo]();
    render();
    $("#pl-note").focus();
  }));

  // Copy buttons
  root.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const node = document.getElementById(b.dataset.copy);
    try { await navigator.clipboard.writeText(node.textContent); } catch (e) {
      const range = document.createRange(); range.selectNodeContents(node);
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range); document.execCommand("copy"); sel.removeAllRanges();
    }
    b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600);
  }));

  function chart(res) {
    // Bars: the hours the plan needs each month. The dark line over each bar: the hours she has.
    const W = 560, H = 230, padL = 44, padB = 28, padT = 16, padR = 8;
    const top = Math.max(...res.have, ...res.hours) * 1.15;
    const y = (v) => padT + (H - padT - padB) * (1 - v / top);
    const bw = (W - padL - padR) / months.length;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Field hours by month: what the plan needs and what she has. The table below has the numbers.");
    const add = (tag, attrs, text) => {
      const e = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
      if (text != null) e.textContent = text;
      svg.append(e);
    };
    const raw = top / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const tick = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= raw);
    for (let v = 0; v <= top; v += tick) {
      add("line", { x1: padL, x2: W - padR, y1: y(v), y2: y(v), class: "pl-grid" });
      add("text", { x: padL - 6, y: y(v) + 4, class: "pl-axis", "text-anchor": "end" }, num(v));
    }
    months.forEach((name, m) => {
      const x = padL + m * bw, need = res.hours[m], have = res.have[m];
      const within = Math.min(need, have);
      if (need > 0) add("rect", { x: x + bw * 0.18, width: bw * 0.64, y: y(within), height: y(0) - y(within), class: "pl-bar" });
      if (need > have) {
        add("rect", { x: x + bw * 0.18, width: bw * 0.64, y: y(need), height: y(have) - y(need), class: "pl-bar-over" });
        add("text", { x: x + bw / 2, y: y(need) - 4, class: "pl-over-label", "text-anchor": "middle" }, "+" + num(need - have));
      }
      add("line", { x1: x + bw * 0.08, x2: x + bw * 0.92, y1: y(have), y2: y(have), class: "pl-have" });
      add("text", { x: x + bw / 2, y: H - 9, class: "pl-axis", "text-anchor": "middle" }, name);
    });
    return svg;
  }

  // Her field: the plan as plots of one slider step (0.05 acre), 20 to a row so each row is an acre, filled in the
  // sliders' order. Crop colors (site.scss) and letters match the farm map in Welcome. A plan bigger than her land
  // fills her acres; the land line and the status say by how much it's over.
  function field(steps) {
    const ns = "http://www.w3.org/2000/svg";
    const perRow = Math.round(1 / step), rowsN = Math.round(farm.acres), total = perRow * rowsN;
    const cell = 21, pitch = cell + 3;
    const plots = [];
    steps.forEach((k, i) => { for (let j = 0; j < k; j++) plots.push(crops[i]); });
    const acresOf = (n) => { const a = Math.round(n * step * 100) / 100; return `${a} acre${a > 1 ? "s" : ""}`; };
    const parts = crops.map((c, i) => (steps[i] ? `${c.name.toLowerCase()} ${acresOf(steps[i])}` : null)).filter(Boolean);
    const empty = Math.max(0, total - plots.length);
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${perRow * pitch - 3} ${rowsN * pitch - 3}`);
    svg.setAttribute("class", "pl-field-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Her field, ${farm.acres} acres in plots of ${step} acre: ` +
      (parts.length ? listText(parts) : "nothing planted") + (empty ? `; ${acresOf(empty)} not planted` : "") + ".");
    for (let n = 0; n < total; n++) {
      const c = plots[n], x = (n % perRow) * pitch, y = Math.floor(n / perRow) * pitch;
      const g = document.createElementNS(ns, "g");
      g.setAttribute("class", `crop crop-${c ? c.id : "empty"}`);
      const title = document.createElementNS(ns, "title");
      title.textContent = c ? `${c.name}: ${step} acre` : "Not planted";
      const rect = document.createElementNS(ns, "rect");
      for (const [k, v] of Object.entries({ x, y, width: cell, height: cell, rx: 3 })) rect.setAttribute(k, v);
      g.append(title, rect);
      if (c) {
        const t = document.createElementNS(ns, "text");
        t.setAttribute("x", x + cell / 2);
        t.setAttribute("y", y + cell / 2 + 4);
        t.textContent = c.letter;
        g.append(t);
      }
      svg.append(g);
    }
    return svg;
  }

  function planSentence(steps) {
    const parts = steps.map((k, i) => (k ? `${acreText(k)} of ${crops[i].name.toLowerCase()}` : null)).filter(Boolean);
    return parts.length ? parts.join(", ") : "nothing planted";
  }

  let announceTimer = null;
  function render() {
    const setName = state.set, set = F.sets[setName];
    const res = planResult(state.steps, setName);

    root.querySelectorAll("[data-step]").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.step === state.stepNo)));
    root.querySelector(`input[name="pl-set"][value="${setName}"]`).checked = true;
    $("#pl-second").checked = state.second;
    $("#pl-setnote").textContent = set.note;
    const note = $("#pl-note");
    note.textContent = state.note;
    note.hidden = !state.note;

    crops.forEach((c, i) => {
      const k = state.steps[i], id = `pl-c-${c.id}`, r = res.per[i].typical;
      const input = document.getElementById(id);
      input.value = String(k);
      input.setAttribute("aria-valuetext", acreText(k));
      document.getElementById(`${id}-acres`).textContent = acreText(k);
      const n = set.crops[c.id];
      const out = document.getElementById(`${id}-out`);
      const share = r.grown > 0 ? r.notSold / r.grown : 0;
      if (!k) out.textContent = `${price(n.price)} a ${c.unit} · ${num(n.yield)} ${c.units} an acre`;
      else {
        let line = `Grows ${num(r.grown)} ${c.units}`;
        line += r.notSold > 0.5 ? ` · sells ${num(r.sold)} at market` : " · sells it all";
        line += ` · ${money(r.kept)} left after costs`;
        if (share > 0.25) line += ` · ${pct(share)} not sold`;
        out.textContent = line;
      }
      out.classList.toggle("pl-warn", k > 0 && share > 0.25);
    });

    $("#pl-kept").textContent = money(res.kept);
    $("#pl-dry").textContent = res.dry == null ? "Unknown" : money(res.dry);
    $("#pl-perhour").textContent = res.totalHours > 0 ? money(res.kept / res.totalHours) : "—";
    $("#pl-land").textContent = `${Math.round(res.land * 100) / 100} of ${farm.acres} acres`;
    $("#pl-land").classList.toggle("pl-over", res.land > farm.acres + 1e-9);
    $("#pl-field").replaceChildren(field(state.steps));
    $("#pl-cash").textContent = `${money(res.cost)} of ${money(farm.cash)}`;
    $("#pl-cash-bar").style.width = Math.min(100, (100 * res.cost) / farm.cash) + "%";
    $("#pl-cash-bar").parentElement.classList.toggle("pl-meter-over", res.cost > farm.cash);

    $("#pl-chart").replaceChildren(chart(res));
    $("#pl-hours-table tbody").replaceChildren(...months.map((name, m) => el("tr", {},
      el("th", { scope: "row", text: name }), el("td", { text: num(res.hours[m]) }), el("td", { text: num(res.have[m]) }),
      el("td", { text: res.hours[m] > res.have[m] + 1e-9 ? `${num(res.hours[m] - res.have[m])} over` : "fits" }))));

    const empty = state.steps.every((k) => k === 0);
    let msg;
    if (empty) msg = "Move a slider to start a plan, or press “Find the best plan”.";
    else if (res.fits) msg = "This plan fits her land, her hours in every month, and her money for the season.";
    else msg = `This plan doesn't fit: ${res.problems.join("; ")}.`;
    const status = $("#pl-status");
    status.textContent = msg;
    status.className = "pl-status" + (empty ? "" : res.fits ? " pl-ok" : " pl-bad");
    $("#pl-mini").textContent = `${money(res.kept)} left after crop costs · ` + (empty ? "no plan yet" : res.fits ? "fits" : `doesn't fit: ${res.over.length ? MONTH_NAMES[res.over[0].name] + " is over" : "over a limit"}`);
    // Screen readers hear the status once the sliders settle, not on every step of a slider.
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => { $("#pl-live").textContent = `${money(res.kept)} left after crop costs. ${msg}`; }, 700);

    const sr = $("#pl-search");
    const s = state.search;
    if (s && s.set === setName && s.second === state.second) {
      sr.hidden = false;
      sr.textContent = s.best
        ? `This button is arithmetic, not AI. It checked all ${num(s.plans)} plans (up to ${farm.maxAcresPerCrop} acre of each crop, in ${step}-acre steps) ` +
          `and kept the one that leaves the most after crop costs while fitting her land, her hours and her money: ${planSentence(s.best)}.` +
          (setName === "budget" ? " With no limit on what her market buys, it leans on the crops that pay most per acre. The plan can only respect the limits you give it." : "")
        : `None of the ${num(s.plans)} plans fit.`;
    } else sr.hidden = true;

    $("#pl-ask-text").textContent = askPrompt(setName);
    $("#pl-calc-text").textContent = calcPrompt(setName);
    $("#pl-calc-check").textContent = empty ? "set a plan on the sliders above first."
      : `set its sliders to ${planSentence(state.steps)}. It should show ${money(res.kept)} left after crop costs.`;
    $("#pl-argue-text").textContent = arguePrompt(res, setName);
  }

  function numbersList(setName) {
    const set = F.sets[setName];
    return crops.map((c) => {
      const n = set.crops[c.id];
      let line = `- ${c.name}${c.drip ? " (drip irrigated)" : " (no irrigation)"}: ${num(n.yield)} ${c.units} an acre in a typical year`;
      if (n.dryYield != null) line += ` (${num(n.dryYield)} in a dry year)`;
      line += `; sells for ${price(n.price)} a ${c.unit}; crop costs ${money(n.cost)} an acre; field hours an acre by month: ` +
        months.map((m, i) => `${m} ${num(n.hours[i])}`).join(", ");
      if (n.marketLimit != null) line += `; ${state.second ? "her two markets buy" : "her market buys"} at most ${num(n.marketLimit * demand())} ${c.units} a season`;
      return line;
    }).join("\n");
  }

  function askPrompt(setName) {
    const have = hoursHave();
    return `I'm an Extension agent helping a farmer plan next season. She has ${farm.acres} acres in Kent County, Delaware, works alone, ` +
      `and sells at ${state.second ? "two weekly farmers markets" : "one weekly farmers market"}. Her numbers for each crop:\n\n` +
      numbersList(setName) +
      `\n\nHer limits: ${farm.acres} acres; ${money(farm.cash)} for crop costs; and these field hours each month: ` +
      months.map((m, i) => `${m} ${num(have[i])}`).join(", ") + `. ` +
      `She can plant each crop in ${step}-acre steps, up to ${farm.maxAcresPerCrop} acre.\n\n` +
      `Which mix of crops leaves her the most after crop costs in a typical year without going over any limit? ` +
      `Show the hours the plan needs each month next to the hours she has, and add up its acres and its costs, so I can check them.`;
  }

  // The same numbers as the ask prompt, but the tool builds the arithmetic instead of answering: a calculator the
  // agent and the farmer can check against this one.
  function calcPrompt(setName) {
    const have = hoursHave();
    return `Build a simple calculator as an interactive web page, for an Extension agent and a farmer planning next season. ` +
      `She has ${farm.acres} acres in Kent County, Delaware, works alone, and sells at ` +
      `${state.second ? "two weekly farmers markets" : "one weekly farmers market"}. Her numbers for each crop:\n\n` +
      numbersList(setName) +
      `\n\nHer limits: ${farm.acres} acres; ${money(farm.cash)} for crop costs; and these field hours each month: ` +
      months.map((m, i) => `${m} ${num(have[i])}`).join(", ") + `.\n\n` +
      `Give each crop a slider from 0 to ${farm.maxAcresPerCrop} acre in ${step}-acre steps. For the plan on the sliders, show:\n` +
      `- what's left after crop costs in a typical year: each crop sells what it grows, up to what her market buys, ` +
      `at its price, less its crop costs;\n` +
      `- the land it uses and its crop costs, next to her limits;\n` +
      `- its field hours each month next to the hours she has, marking any month that's over.\n\n` +
      `Use large, plain numbers. Don't count her own labor.`;
  }

  function arguePrompt(res, setName) {
    return `An Extension agent and a farmer are planning next season for a ${farm.acres}-acre vegetable farm in Kent County, Delaware. ` +
      `She works alone and sells at ${state.second ? "two weekly markets" : "one weekly market"}. The plan: ${planSentence(state.steps)}. ` +
      `Based on ${setName === "records" ? "her own three seasons of records" : "published crop budgets"}, it should leave about ${money(res.kept)} ` +
      `after crop costs in a typical year (not counting her own labor)` + (res.dry == null ? ".\n\n" : ` and ${money(res.dry)} in a dry year.\n\n`) +
      `Don't tell me it's a good plan. Act as an experienced farm business advisor and list the five most likely reasons this plan ` +
      `could fail, including things the numbers leave out. For each one, say what she could record this season that would warn her early.`;
  }

  // The records prompt doesn't change with the plan, so it's written once.
  (function recordsPrompt() {
    const cols = Object.keys(F.rows[0]);
    const csv = [cols.join(","), ...F.rows.map((r) => cols.map((k) => r[k]).join(","))].join("\n");
    $("#pl-records-text").textContent =
      `Below are three seasons of records from a made-up vegetable farm in Kent County, Delaware. The farmer works alone and sells at one ` +
      `weekly farmers market. Her drip irrigation covers tomatoes, squash and kale. Season 2 had a dry summer. "sold" is what sold at her ` +
      `market; "not_sold" is produce that didn't. Costs are crop costs, not her labor. Hours are field hours.\n\n${csv}\n\n` +
      `Answer in plain language for an Extension agent:\n` +
      `1. What are the three most important things these records show?\n` +
      `2. For each crop, about how much does her market buy in a season? Say which rows you used.\n` +
      `3. What should she change next season, and what should she keep recording?`;
  })();

  render();
})();
