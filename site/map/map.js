// The map (map.qmd): one part at a time, a row of stops, and the step you're on. You move by hand (a click, the arrow
// keys or a presentation clicker's Page Up and Page Down), never by a clock. The Copy buttons copy the guide's own
// prompts, read from index.html, so the two pages can't disagree; if that read fails, they link to the guide instead.
(function () {
  "use strict";
  const parts = Array.from(document.querySelectorAll(".map-part"));
  const nav = document.getElementById("map-stops");
  if (!parts.length || !nav) return;
  const steps = parts.map((p) => Array.from(p.querySelectorAll(":scope > ol > li")));

  // The stops.
  const list = document.createElement("ol");
  parts.forEach((p, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-stop";
    b.dataset.i = String(i);
    const dot = document.createElement("span");
    dot.className = "map-dot";
    dot.setAttribute("aria-hidden", "true");
    if (p.dataset.icon) {
      const icon = document.createElement("i");
      icon.className = "bi " + p.dataset.icon;
      dot.append(icon);
    } else {
      dot.textContent = p.dataset.short;
    }
    const label = document.createElement("span");
    label.className = "map-stop-label";
    label.textContent = p.dataset.label;
    b.append(dot, label);
    li.append(b);
    list.append(li);
  });
  nav.append(list);

  // Where we are: from the link (#part-2), else from the last visit, else the start.
  const load = () => { try { return JSON.parse(localStorage.getItem("map-place") || "null"); } catch (e) { return null; } };
  const save = (v) => { try { localStorage.setItem("map-place", JSON.stringify(v)); } catch (e) { /* private window */ } };
  let place = { part: 0, step: 0 };
  const linked = parts.findIndex((p) => "#" + p.id === location.hash);
  const saved = load();
  if (linked >= 0) place = { part: linked, step: 0 };
  else if (saved && parts[saved.part]) place = { part: saved.part, step: Math.max(0, Math.min(saved.step | 0, steps[saved.part].length - 1)) };

  function show() {
    parts.forEach((p, i) => { p.hidden = i !== place.part; });
    nav.querySelectorAll(".map-stop").forEach((b, i) => {
      b.classList.toggle("is-past", i < place.part);
      if (i === place.part) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
    });
    steps.forEach((items, i) => items.forEach((li, j) => {
      const now = i === place.part && j === place.step;
      li.classList.toggle("is-now", now);
      if (now) li.setAttribute("aria-current", "true"); else li.removeAttribute("aria-current");
    }));
    save(place);
    if (history.replaceState) history.replaceState(null, "", "#" + parts[place.part].id);
  }

  function move(by) {
    let { part, step } = place;
    step += by;
    if (step >= steps[part].length) {
      if (part < parts.length - 1) { part += 1; step = 0; } else { step = steps[part].length - 1; }
    } else if (step < 0) {
      if (part > 0) { part -= 1; step = Math.max(0, steps[part].length - 1); } else { step = 0; }
    }
    place = { part, step };
    show();
  }

  nav.addEventListener("click", (e) => {
    const b = e.target.closest(".map-stop");
    if (!b) return;
    place = { part: Number(b.dataset.i), step: 0 };
    show();
  });
  parts.forEach((p, i) => p.addEventListener("click", (e) => {
    if (!(e.target instanceof Element) || e.target.closest("button, a")) return;
    const j = steps[i].indexOf(e.target.closest("li"));
    if (j < 0) return;
    place = { part: i, step: j };
    show();
  }));
  document.addEventListener("keydown", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (e.altKey || e.ctrlKey || e.metaKey || (t && t.closest("input, textarea, select"))) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); move(-1); }
  });

  // The prompts, read from the guide.
  const buttons = Array.from(document.querySelectorAll("button.map-copy"));
  let promptText = null;
  const toLink = (b) => {
    const a = document.createElement("a");
    a.className = "map-copy";
    a.href = "index.html#" + b.dataset.prompt;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "Open it in the guide";
    b.replaceWith(a);
  };
  fetch("index.html")
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((html) => {
      const doc = new DOMParser().parseFromString(html, "text/html");
      promptText = (id, n) => {
        const code = doc.querySelectorAll("#" + id + " .prompt code")[n];
        return code ? code.textContent.replace(/\s+$/, "") : "";
      };
      buttons.forEach((b) => { if (!promptText(b.dataset.prompt, Number(b.dataset.n) || 0)) toLink(b); });
    })
    .catch(() => buttons.forEach(toLink));

  document.addEventListener("click", async (e) => {
    const b = e.target instanceof Element ? e.target.closest("button.map-copy") : null;
    if (!b || !promptText) return;
    const text = promptText(b.dataset.prompt, Number(b.dataset.n) || 0);
    if (!text) return;
    const label = b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; }
    catch (err) { b.textContent = "Copy didn't work: use the guide"; }
    setTimeout(() => { b.textContent = label; }, 1800);
  });

  show();
})();
