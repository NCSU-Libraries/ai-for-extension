// The map (map.qmd): every part on one scrolling page. A sticky bar shows the hour's stops, and the stop you've
// scrolled to fills in by itself. Back and Next jump a whole part, and so do the left and right arrow keys. Each prompt
// has Copy, which copies the guide's exact text, and Show the prompt, which opens it with the phrases worth talking
// about marked. Both come from map/prompts.js, which tools/extract_prompts.py writes from the guide.
(function () {
  "use strict";
  const parts = Array.from(document.querySelectorAll(".map-part"));
  const bar = document.getElementById("map-bar");
  if (!parts.length || !bar) return;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dot = (content, icon) => {
    const d = document.createElement("span");
    d.className = "map-dot";
    d.setAttribute("aria-hidden", "true");
    if (icon) {
      const i = document.createElement("i");
      i.className = "bi " + icon;
      d.append(i);
    } else {
      d.textContent = content;
    }
    return d;
  };
  const label = (text) => {
    const l = document.createElement("span");
    l.className = "map-stop-label";
    l.textContent = text;
    return l;
  };
  const jump = (cls, text, name, icon) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-jump " + cls;
    b.setAttribute("aria-label", name);
    b.append(dot("", icon), label(text));
    return b;
  };

  // The bar: Back, the stops, Next.
  const back = jump("map-back", "Back", "Previous part", "bi-chevron-left");
  const next = jump("map-next", "Next", "Next part", "bi-chevron-right");
  const stops = document.createElement("ol");
  stops.className = "map-stops";
  parts.forEach((p) => {
    const li = document.createElement("li");
    li.append(dot(p.dataset.short, p.dataset.icon), label(p.dataset.label));
    stops.append(li);
  });
  bar.append(back, stops, next);

  // Where we are: the last part whose top has reached the bar. While Back or Next is still scrolling, it's the part
  // being scrolled to, so a second click goes one further instead of repeating the first.
  let current = 0;
  let aim = -1;
  let aimUntil = 0;
  function update() {
    const line = bar.getBoundingClientRect().bottom + 40;
    let here = 0;
    parts.forEach((p, k) => { if (p.getBoundingClientRect().top <= line) here = k; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) here = parts.length - 1;
    if (aim >= 0 && performance.now() < aimUntil) here = aim; else aim = -1;
    current = here;
    stops.querySelectorAll("li").forEach((li, k) => {
      li.classList.toggle("is-past", k < here);
      if (k === here) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    back.disabled = here === 0;
    next.disabled = here === parts.length - 1;
  }
  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  window.addEventListener("scroll", later, { passive: true });
  window.addEventListener("resize", later);

  function go(k) {
    const to = Math.max(0, Math.min(parts.length - 1, k));
    aim = to;
    aimUntil = performance.now() + 1000;
    const top = parts[to].getBoundingClientRect().top + window.scrollY - bar.offsetHeight - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
    update();
  }
  back.addEventListener("click", () => go(current - 1));
  next.addEventListener("click", () => go(current + 1));
  document.addEventListener("keydown", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || (t && t.closest("input, textarea, select"))) return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(current + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(current - 1); }
  });

  // The prompts.
  const prompts = window.MAP_PROMPTS || {};
  document.querySelectorAll(".map-prompt[data-prompt]").forEach((slot) => {
    const key = slot.dataset.prompt;
    const data = prompts[key];
    const box = document.createElement("div");
    box.className = "map-prompt-box";
    if (!data) {
      const a = document.createElement("a");
      a.className = "map-btn map-show";
      a.href = "index.html";
      a.textContent = "The prompt is in the guide";
      box.append(a);
      slot.replaceWith(box);
      return;
    }
    const row = document.createElement("div");
    row.className = "map-prompt-row";
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "map-btn map-copy";
    copy.textContent = "Copy";
    const show = document.createElement("button");
    show.type = "button";
    show.className = "map-btn map-show";
    show.textContent = "Show the prompt";
    const view = document.createElement("div");
    view.className = "map-anatomy";
    view.id = "prompt-" + key;
    view.hidden = true;
    show.setAttribute("aria-expanded", "false");
    show.setAttribute("aria-controls", view.id);
    data.parts.forEach((part) => {
      const line = document.createElement("div");
      line.className = part.badge ? "part" : "part plain";
      if (part.badge) {
        const num = document.createElement("span");
        num.className = "num";
        num.setAttribute("aria-hidden", "true");
        num.textContent = part.badge;
        line.append(num);
      }
      const p = document.createElement("p");
      part.text.forEach((s) => {
        if (s.m) {
          const m = document.createElement("mark");
          m.textContent = s.m;
          p.append(m);
        } else {
          p.append(document.createTextNode(s.t));
        }
      });
      line.append(p);
      view.append(line);
    });
    row.append(copy, show);
    box.append(row, view);
    slot.replaceWith(box);

    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(data.plain); copy.textContent = "Copied"; }
      catch (err) { copy.textContent = "Copy didn't work: use the guide"; }
      setTimeout(() => { copy.textContent = "Copy"; }, 1800);
    });
    show.addEventListener("click", () => {
      const opening = view.hidden;
      view.hidden = !opening;
      show.setAttribute("aria-expanded", String(opening));
      show.textContent = opening ? "Hide the prompt" : "Show the prompt";
      later();
    });
  });

  update();
})();
