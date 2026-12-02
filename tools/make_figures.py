"""Draws the guide's figures as inline SVG or HTML, from the facts in site/_variables.yml and the farm in
site/planner/farm-data.js.

    uv run --with pyyaml python -I tools/make_figures.py

Writes site/_fig-budget.md (what each AI tool's tomato budget left, against UD's), site/_fig-frost.md (the frost
dates a Dover gardener might be given), site/_fig-waterfall.md (UD's tomato budget, step by step), site/_fig-farm.md
(her 5 acres in season 3, as 100 plots) and site/_fig-records.md (how her tomato records become the planner's
numbers). Rerun after changing those variables or after tools/make_data.py.

Colors are NC State Bio-Indigo for a gain and the theme's orange for a loss; both pass the dataviz validator against
white, and every bar carries its value in words, so color is never the only cue. Crop colors live in
site/theme/site.scss, shared with the planner's field view; every plot also carries its crop's letter.
"""

from pathlib import Path
import datetime as dt
import json
import yaml

SITE = Path(__file__).resolve().parent.parent / "site"
V = yaml.safe_load((SITE / "_variables.yml").read_text())
_farm_js = (SITE / "planner" / "farm-data.js").read_text()
F = json.loads(_farm_js[_farm_js.index("{"):_farm_js.rindex("}") + 1])
INK, MUTED, GRID, POS, NEG = "#1A1A1A", "#5C5D60", "#E6E1DA", "#4156A1", "#D14905"


def money(v):
    return ("−$" if v < 0 else "$") + f"{abs(v):,}"


def budget():
    b = V["ai-budget"]
    rows = [("Gemini", int(b["gemini-left"]), "left out tiller and land"),
            ("Claude", int(b["claude-left"]), ""),
            ("Copilot", int(b["copilot-left"]), "left out tiller and land"),
            ("ChatGPT", int(b["chatgpt-left"]), "counted tiller and land"),
            None,
            ("UD's own budget", int(b["ud-left"]), "every cost counted")]
    W, left, right, top, rowh = 720, 150, 150, 34, 34
    lo, hi = -700, 1100
    x = lambda v: left + (v - lo) / (hi - lo) * (W - left - right)
    n = len(rows)
    H = top + n * rowh + 30
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="fig-budget-t" class="fig-svg">',
         f'<title id="fig-budget-t">What each AI tool said was left before her labor: '
         + "; ".join(f"{r[0]} {money(r[1])}" for r in rows if r) + "</title>",
         f'<text x="{left}" y="18" class="fig-cap">Left at the end, before paying for her labor</text>']
    for v in (-500, 0, 500, 1000):
        s.append(f'<line x1="{x(v):.1f}" x2="{x(v):.1f}" y1="{top - 6}" y2="{H - 26}" stroke="{INK if v == 0 else GRID}" stroke-width="{1.5 if v == 0 else 1}"/>')
        s.append(f'<text x="{x(v):.1f}" y="{H - 10}" text-anchor="middle" class="fig-axis">{money(v)}</text>')
    for i, r in enumerate(rows):
        if r is None:
            continue
        name, v, note = r
        y = top + i * rowh
        x0, x1 = sorted((x(0), x(v)))
        color = POS if v >= 0 else NEG
        s.append(f'<g><title>{name}: {money(v)}{", " + note if note else ""}</title>')
        s.append(f'<text x="{left - 10}" y="{y + 15}" text-anchor="end" class="fig-label">{name}</text>')
        s.append(f'<rect x="{x0:.1f}" y="{y + 3}" width="{x1 - x0:.1f}" height="16" rx="3" fill="{color}"/>')
        # A gain's value sits past its bar; a loss's value sits just right of zero, clear of the row label.
        tx = x1 + 8 if v >= 0 else x(0) + 8
        s.append(f'<text x="{tx:.1f}" y="{y + 15}" text-anchor="start" class="fig-value">{money(v)}</text>')
        if note:
            if v >= 0:
                s.append(f'<text x="{x(0) - 8:.1f}" y="{y + 15}" text-anchor="end" class="fig-note">{note}</text>')
            else:
                s.append(f'<text x="{x(0) + 62:.1f}" y="{y + 15}" text-anchor="start" class="fig-note">{note}</text>')
        s.append("</g>")
    s.append("</svg>")
    return "\n".join(s)


def frost():
    g = V["garden"]
    year = 2026
    d = lambda text: dt.datetime.strptime(f"{text} {year}", "%B %d %Y").date()
    # (day, first line, second line, label baseline y, highlight). Labels sit on four tiers; a mark further from the axis
    # than its neighbor's label must be to that label's left, so no stem crosses a label.
    marks = [
        (d("April 1"), "Dover: typical last freeze", "1 in 2 chance of a later one", 24, False),
        (d(g["almanac"]), "Old Farmer's Almanac", "3 in 10 chance of a later frost", 206, False),
        (d(g["dover"]), "Dover: 1 in 10 chance", "UD, 1991 to 2020 records", 160, False),
        (d(g["last-frost"]), "Wilmington: 1 in 10 chance", "UD garden fact sheet", 24, False),
        (d(g["tender"]), "Tender plants out", "UD garden fact sheet", 160, True),
    ]
    W, H, padL, padR, axisY = 720, 236, 40, 40, 118
    start, end = d("March 28"), d("May 17")
    x = lambda day: padL + (day - start).days / (end - start).days * (W - padL - padR)
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="fig-frost-t" class="fig-svg">',
         '<title id="fig-frost-t">Frost dates for a Dover garden: ' + "; ".join(
             f"{m[0]:%B} {m[0].day}, {m[1]} ({m[2]})" for m in marks) + "</title>",
         f'<line x1="{padL}" x2="{W - padR}" y1="{axisY}" y2="{axisY}" stroke="{INK}" stroke-width="1.5"/>']
    for label in ("April 1", "April 15", "May 1", "May 15"):
        xx = x(d(label))
        s.append(f'<line x1="{xx:.1f}" x2="{xx:.1f}" y1="{axisY - 4}" y2="{axisY + 4}" stroke="{INK}"/>')
        s.append(f'<text x="{xx:.1f}" y="{axisY + 20}" text-anchor="middle" class="fig-axis">{label[:3]} {label.split()[1]}</text>')
    for day, l1, l2, ty, key in marks:
        xx = x(day)
        color = POS if key else INK
        y1, y2 = (axisY - 8, ty + 24) if ty < axisY else (axisY + 8, ty - 15)
        s.append(f'<line x1="{xx:.1f}" x2="{xx:.1f}" y1="{y1}" y2="{y2}" stroke="{color}" stroke-width="1.5"/>')
        if key:
            s.append(f'<rect x="{xx - 6:.1f}" y="{axisY - 6}" width="12" height="12" transform="rotate(45 {xx:.1f} {axisY})" fill="{POS}"/>')
        else:
            s.append(f'<circle cx="{xx:.1f}" cy="{axisY}" r="5" fill="#FFF" stroke="{INK}" stroke-width="2"/>')
        anchor = "end" if xx > W - 170 else "start"
        tx = xx + (6 if anchor == "end" else -4)
        s.append(f'<text x="{tx:.1f}" y="{ty}" text-anchor="{anchor}" class="fig-label{" fig-key" if key else ""}">'
                 f'{day:%b} {day.day}: {l1}</text>')
        s.append(f'<text x="{tx:.1f}" y="{ty + 17}" text-anchor="{anchor}" class="fig-note">{l2}</text>')
    s.append("</svg>")
    return "\n".join(s)


def dollars(text):
    """'$1,344' -> 1344 and '−$551' -> -551 (the variables use a real minus sign)."""
    return int(text.replace("−", "-").replace("$", "").replace(",", ""))


def acres(a):
    return f"{a:g} acre" + ("s" if a > 1 else "")


def waterfall():
    u = V["ud-tomato"]
    income, crop, fixed, left_ = (dollars(u[k]) for k in ("income", "variable", "fixed", "left"))
    # UD rounds each line, so income less both costs lands within a dollar of what UD reports as left.
    assert abs(income - crop - fixed - left_) <= 1, (income, crop, fixed, left_)
    after_crop = income - crop
    rows = [("Income", f"{u['marketed-lb']} lb sold", 0, income, POS, "+" + money(income)),
            ("Crop costs", "UD's variable costs", income, after_crop, NEG, money(-crop)),
            ("Tiller, storage, land", "and market fees", after_crop, after_crop - fixed, NEG, money(-fixed)),
            ("Left at the end", f"her {u['hours']} hours at $0", 0, left_, INK, money(left_))]
    W, left, right, top, rowh = 720, 170, 20, 34, 40
    lo, hi = -700, 1600
    x = lambda v: left + (v - lo) / (hi - lo) * (W - left - right)
    axis_y = top + len(rows) * rowh
    H = axis_y + 26
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="fig-waterfall-t" class="fig-svg">',
         f'<title id="fig-waterfall-t">UD\'s small-scale tomato budget for {u["area"]}, step by step: income '
         f'{money(income)}, crop costs {money(-crop)}, tiller, storage, land and market fees {money(-fixed)}, '
         f'leaving {money(left_)}. Her {u["hours"]} hours count as $0.</title>',
         f'<text x="{left}" y="18" class="fig-cap">UD\'s small-scale tomato budget, {u["area"]}</text>']
    for v in (-500, 0, 500, 1000, 1500):
        s.append(f'<line x1="{x(v):.1f}" x2="{x(v):.1f}" y1="{top - 6}" y2="{axis_y}" stroke="{INK if v == 0 else GRID}" '
                 f'stroke-width="{1.5 if v == 0 else 1}"/>')
        s.append(f'<text x="{x(v):.1f}" y="{axis_y + 18}" text-anchor="middle" class="fig-axis">{money(v)}</text>')
    for i, (name, sub, a, b, color, label) in enumerate(rows):
        y = top + i * rowh
        x0, x1 = sorted((x(a), x(b)))
        full = f"{name} {sub}" if name.endswith("land") else name  # the one label split over two lines
        s.append(f'<g><title>{full}: {label}</title>')
        s.append(f'<text x="{left - 10}" y="{y + 14}" text-anchor="end" class="fig-label">{name}</text>')
        s.append(f'<text x="{left - 10}" y="{y + 29}" text-anchor="end" class="fig-note">{sub}</text>')
        s.append(f'<rect x="{x0:.1f}" y="{y + 3}" width="{max(x1 - x0, 1):.1f}" height="16" rx="3" fill="{color}"/>')
        s.append(f'<text x="{x1 + 8:.1f}" y="{y + 15}" text-anchor="start" class="fig-value">{label}</text>')
        s.append("</g>")
        if i < len(rows) - 1:  # where this step ends is where the next one starts
            s.append(f'<line x1="{x(b):.1f}" x2="{x(b):.1f}" y1="{y + 19}" y2="{y + rowh + 3}" stroke="{MUTED}" stroke-width="1.5"/>')
    s.append("</svg>")
    note = (f'<figcaption class="fig-caption">Not counted: her {u["hours"]} hours ({u["hours-garden"]} growing, '
            f'{u["hours-market"]} at market). At $15 an hour, that\'s {u["labor-at-15"]} more.</figcaption>')
    return "\n".join(s) + "\n" + note


def farm():
    """Her 5 acres in season 3 as plots of one planner step (0.05 acre), 20 to a row, so each row is an acre.
    Tomatoes, squash and kale sit on the drip line, the top row; the other crops start on the row below."""
    step, per_row, rows_n = F["farm"]["step"], round(1 / F["farm"]["step"]), round(F["farm"]["acres"])
    s3 = F["seasons"][-1]
    crops = F["crops"]
    plots = {c["id"]: round(s3["crops"].get(c["name"], {}).get("acres", 0) / step) for c in crops}
    grid = [[None] * per_row for _ in range(rows_n)]

    def place(ids, row):
        r, col = row, 0
        for cid in ids:
            for _ in range(plots[cid]):
                if col == per_row:
                    r, col = r + 1, 0
                grid[r][col] = cid
                col += 1
        return r + (1 if col else 0)

    after_drip = place([c["id"] for c in crops if c["drip"]], 0)
    assert after_drip == 1, "the drip crops no longer fit on the drip line's acre"
    place([c["id"] for c in crops if not c["drip"]], after_drip)
    by_id = {c["id"]: c for c in crops}
    planted = sum(plots.values())
    empty = per_row * rows_n - planted

    cell, gap = 26, 3
    pitch = cell + gap
    left, top = 118, 34
    W = left + per_row * pitch - gap + 25
    H = top + rows_n * pitch - gap + 6
    parts = ", ".join(f'{c["name"].lower()} {acres(plots[c["id"]] * step)}' for c in sorted(
        (c for c in crops if plots[c["id"]]), key=lambda c: -plots[c["id"]]))
    drip_names = [c["name"].lower() for c in crops if c["drip"] and plots[c["id"]]]
    s = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="fig-farm-t" class="fig-svg fig-farm">',
         f'<title id="fig-farm-t">Her {F["farm"]["acres"]} acres as {per_row * rows_n} plots of {step:g} acre. In season '
         f'{s3["season"]} she planted {planted} of them, {acres(planted * step)}: {parts}. {acres(empty * step)} were not '
         f'planted. Her {", ".join(drip_names[:-1])} and {drip_names[-1]} grow on the drip line, the top row.</title>',
         f'<text x="{left - 6}" y="18" class="fig-cap">Her {F["farm"]["acres"]} acres in season {s3["season"]}: each '
         f'square is {step:g} acre, each row an acre</text>',
         f'<rect x="{left - 6}" y="{top - 5}" width="{per_row * pitch - gap + 12}" height="{cell + 10}" rx="7" class="fig-drip"/>',
         f'<text x="{left - 14}" y="{top + 12}" text-anchor="end" class="fig-label">Drip line</text>',
         f'<text x="{left - 14}" y="{top + 27}" text-anchor="end" class="fig-note">about an acre</text>',
         f'<line x1="{left - 9}" x2="{left - 9}" y1="{top + pitch}" y2="{top + rows_n * pitch - gap}" stroke="{GRID}" stroke-width="2"/>',
         f'<text x="{left - 14}" y="{top + pitch + (rows_n - 1) * pitch / 2 + 4:.0f}" text-anchor="end" class="fig-note">No irrigation</text>']
    for r, row in enumerate(grid):
        for col, cid in enumerate(row):
            px, py = left + col * pitch, top + r * pitch
            if cid is None:
                s.append(f'<g class="crop crop-empty"><title>Not planted</title><rect x="{px}" y="{py}" width="{cell}" '
                         f'height="{cell}" rx="3"/></g>')
            else:
                c = by_id[cid]
                s.append(f'<g class="crop crop-{cid}"><title>{c["name"]}: {step:g} acre</title><rect x="{px}" y="{py}" '
                         f'width="{cell}" height="{cell}" rx="3"/><text x="{px + cell / 2:g}" y="{py + cell / 2 + 4.5:g}">'
                         f'{c["letter"]}</text></g>')
    s.append("</svg>")
    legend = ['<ul class="fig-legend">']
    for c in crops:
        if plots[c["id"]]:
            legend.append(f'<li><span class="swatch crop-{c["id"]}" aria-hidden="true">{c["letter"]}</span>{c["name"]} '
                          f'<span class="fig-legend-n">{acres(plots[c["id"]] * step)}</span></li>')
    legend.append(f'<li><span class="swatch crop-empty" aria-hidden="true"></span>Not planted '
                  f'<span class="fig-legend-n">{acres(empty * step)}</span></li>')
    legend.append("</ul>")
    return "\n".join(s) + "\n" + "\n".join(legend)


def records():
    """Her tomato rows, season by season, and the numbers the planner takes from them. Each number is recomputed here
    from the rows and checked against the planner's, so the drawing can't disagree with the planner."""
    tom = next(c for c in F["crops"] if c["id"] == "tomatoes")
    rows = [r for r in F["rows"] if r["crop"] == tom["name"]]
    rec = F["sets"]["records"]["crops"]["tomatoes"]
    jul = F["months"].index("Jul")
    ordinary = [r for r in rows if r["weather"] == "ordinary"]
    dry = [r for r in rows if r["weather"] != "ordinary"]
    typical = sum(r["harvested"] / r["acres"] for r in ordinary) / len(ordinary)
    dry_yield = dry[0]["harvested"] / dry[0]["acres"]
    hour_rows = [r for r in rows if r["season"] in (2, 3)]
    july = sum(r["hours_Jul"] / r["acres"] for r in hour_rows) / len(hour_rows)
    s3 = rows[-1]
    assert len(dry) == 1 and round(typical) == rec["yield"] and round(dry_yield) == rec["dryYield"], (typical, dry_yield, rec)
    assert round(july) == rec["hours"][jul] and s3["sold"] == rec["marketLimit"] and s3["price"] == rec["price"], (july, rec)
    assert s3["harvested"] > s3["sold"], "season 3 sold out, so it can't measure her market"

    def seasons_text(ns):
        return "season " + str(ns[0]) if len(ns) == 1 else f"seasons {ns[0]} and {ns[1]}"

    out = ['<figure class="fig recflow" aria-label="How her tomato records become the numbers the planner uses">',
           '<div class="recflow-in">', '<p class="recflow-h">Her tomato records</p>', '<ol class="recflow-seasons">']
    for r in rows:
        tag = f'Season {r["season"]}' + ("" if r["weather"] == "ordinary" else f', {r["weather"]}')
        extra = f' · {r["harvested"] - r["sold"]:,} not sold' if r is s3 else ""
        out.append(f'<li><span class="recflow-tag">{tag}</span><span class="recflow-line">{r["acres"]:g} acre · sold '
                   f'{r["sold"]:,} of {r["harvested"]:,} lb{extra}</span><span class="recflow-line recflow-sub">July: '
                   f'{r["hours_Jul"]} field hours</span></li>')
    out += ['</ol>', '</div>', '<div class="recflow-arrow" aria-hidden="true"><i class="bi bi-arrow-right"></i></div>',
            '<div class="recflow-out">', '<p class="recflow-h">What the planner uses for tomatoes</p>', '<dl class="recflow-nums">']
    nums = [("A typical year", f'{rec["yield"]:,.0f} lb an acre', seasons_text([r["season"] for r in ordinary])),
            ("A dry year", f'{rec["dryYield"]:,.0f} lb an acre', seasons_text([dry[0]["season"]])),
            ("July field hours", f'{rec["hours"][jul]} an acre', seasons_text([r["season"] for r in hour_rows])),
            ("What her market buys", f'about {rec["marketLimit"]:,} lb', f'season {s3["season"]}, when some didn\'t sell'),
            ("Price", f'${rec["price"]:.2f} a pound', f'season {s3["season"]}')]
    for dt_, dd, src in nums:
        out.append(f'<div><dt>{dt_}</dt><dd>{dd}</dd><dd class="recflow-from">from {src}</dd></div>')
    out += ['</dl>', '</div>', '</figure>']
    return "\n".join(out)


for name, svg in (("budget", budget()), ("frost", frost()), ("waterfall", waterfall()), ("farm", farm())):
    (SITE / f"_fig-{name}.md").write_text("```{=html}\n<figure class=\"fig\">\n" + svg + "\n</figure>\n```\n")
    print("wrote", f"site/_fig-{name}.md")
(SITE / "_fig-records.md").write_text("```{=html}\n" + records() + "\n```\n")
print("wrote site/_fig-records.md")
