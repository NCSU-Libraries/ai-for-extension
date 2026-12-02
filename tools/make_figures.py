"""Draws the guide's two charts as inline SVG, from the facts in site/_variables.yml.

    uv run --with pyyaml python -I tools/make_figures.py

Writes site/_fig-budget.md (what each AI tool's tomato budget left, against UD's) and site/_fig-frost.md (the frost
dates a Dover gardener might be given). Rerun after changing those variables. Colors are NC State Bio-Indigo for a
gain and the theme's orange for a loss; both pass the dataviz validator against white, and every bar carries its
value in words, so color is never the only cue.
"""

from pathlib import Path
import datetime as dt
import yaml

SITE = Path(__file__).resolve().parent.parent / "site"
V = yaml.safe_load((SITE / "_variables.yml").read_text())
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


for name, svg in (("budget", budget()), ("frost", frost())):
    (SITE / f"_fig-{name}.md").write_text("```{=html}\n<figure class=\"fig\">\n" + svg + "\n</figure>\n```\n")
    print("wrote", f"site/_fig-{name}.md")
