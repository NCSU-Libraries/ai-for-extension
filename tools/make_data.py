"""Builds the made-up farm: three seasons of records, and the numbers the planner uses.

    uv run --with openpyxl python -I tools/make_data.py

Writes, every run byte-identical:
  site/planner/farm-data.js        window.FARM: the farm, its crops and seasons, and two sets of planning numbers
  site/downloads/farm-records.csv  her records: one row per crop per season
  site/downloads/farm-records.xlsx the same, with Dictionary and About tabs
  site/_variables.yml              the generated block between the markers

The story. The farmer is Kristy's CRAFT example: 5 acres in Kent County, Delaware, sandy loam, limited irrigation,
one weekly farmers market, $10,000 to start, works alone.
- Season 1 she planned from published crop budgets. On paper the plan fit. She grew far more tomatoes and squash
  than her market bought, and her first July took about 175 hours of field work. After it she capped her field work
  at about 35 hours a week.
- Season 2 had a dry summer. Her drip line covers tomatoes, squash and kale; corn, sweet potatoes and watermelon
  had no irrigation and suffered.
- Season 3 was ordinary, and she planted closer to what her market buys.

Her planning numbers come from her records the way UD's fact sheet FM-242 says to use records: typical yield is
the average of her two ordinary seasons; a dry year is season 2; hours are seasons 2 and 3 (season 1 she was still
learning); price and market size are season 3, the most recent, and the market size is what sold in a season when
she had produce left over. The published-budget numbers are Extension budgets' yields (UD's where UD has one), her
own prices and costs, and a season total of hours spread evenly over the months the crop is in the ground: budgets
give a total, not when the work comes.

The script checks the story (season 1 fits on paper, season 3 leaves some of every crop unsold, and so on) and
stops if a change breaks it. Sources are in SOURCES; instructor/sources.md has the detail.
"""

import csv
import datetime
import io
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
STAMP = datetime.datetime(2026, 12, 1, 12, 0, 0)

MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"]

FARM = {
    "acres": 5,
    "cash": 10000,          # what she spends on her crops each season: seed, plants, mulch, drip, fertilizer, sprays
    "step": 0.05,           # the planner moves in 0.05 acre (about 2,200 sq ft)
    "maxAcresPerCrop": 1,
    "marketDays": 24,       # one market a week, late May through October
    # Field hours she allows herself each month after season 1: about 35 a week, around her market day
    "hours": [120, 140, 140, 140, 140, 130, 110],
    # What if she adds a second weekly market? Her customers roughly double (not quite: some shop at both), and a
    # market day costs about 7 hours a week (Cornell 2016: about 6 hours on site plus travel), May through October.
    "secondMarket": {"demand": 1.75, "hoursLost": [0, 28, 28, 28, 28, 28, 28]},
}

# Her farm, per acre, in an ordinary season once she knew what she was doing.
#   yield: marketable units an acre      price: her market price a unit    cost: crop costs an acre (no labor)
#   hours: her field hours an acre each month, including harvest and packing for market
#   demand: what her one market buys in a season by season 3     dry: season-2 yield as a share of ordinary
#   budget_yield / budget_hours: a published budget's yield and season total of hours an acre (SOURCES)
#   active: months the crop is in the ground, for spreading a budget's total
#   letter: marks the crop's plots in the farm map and the planner's field, so color is never the only cue
CROPS = [
    dict(id="tomatoes", letter="T", name="Tomatoes", unit="lb", units="lb", drip=True,
         yield_=15600, dry=0.85, price=3.25, cost=8500, hours=[40, 150, 170, 240, 240, 140, 20], demand=2100,
         budget_yield=20900, budget_hours=890, active=[1, 1, 1, 1, 1, 1, 0]),
    dict(id="corn", letter="C", name="Sweet corn", unit="dozen", units="dozen", drip=False,
         yield_=1100, dry=0.55, price=7.50, cost=1800, hours=[10, 35, 30, 60, 55, 10, 0], demand=500,
         budget_yield=1333, budget_hours=100, active=[1, 1, 1, 1, 1, 0, 0]),
    dict(id="squash", letter="S", name="Summer squash", unit="lb", units="lb", drip=True,
         yield_=11800, dry=0.85, price=1.75, cost=4000, hours=[0, 50, 125, 140, 125, 60, 0], demand=1400,
         budget_yield=18000, budget_hours=330, active=[0, 1, 1, 1, 1, 1, 0]),
    dict(id="kale", letter="K", name="Kale", unit="bunch", units="bunches", drip=True,
         yield_=9000, dry=0.90, price=3.50, cost=4300, hours=[80, 90, 45, 15, 45, 90, 85], demand=1100,
         budget_yield=15000, budget_hours=180, active=[1, 1, 1, 1, 1, 1, 1]),
    dict(id="sweetpotato", letter="P", name="Sweet potatoes", unit="lb", units="lb", drip=False,
         yield_=14700, dry=0.85, price=1.75, cost=3500, hours=[0, 20, 80, 30, 20, 110, 90], demand=1700,
         budget_yield=17000, budget_hours=125, active=[0, 1, 1, 1, 1, 1, 1]),
    dict(id="watermelon", letter="W", name="Watermelon", unit="melon", units="melons", drip=False,
         yield_=1475, dry=0.60, price=6.00, cost=3300, hours=[0, 45, 50, 60, 75, 20, 0], demand=200,
         budget_yield=2000, budget_hours=260, active=[0, 1, 1, 1, 1, 0, 0]),
]

SOURCES = """
Budget yields: tomatoes, UD 2026 Small-Scale Tomato Budget (80 plants per 1,000 sq ft, 8 lb a plant, 75% marketed);
sweet corn, UD 2025 Sweet Corn (fresh market, hand harvested: 16,000 ears expected); summer squash, UK CCD 2022
small-scale (250 lb per 100 ft); kale, UGA 2022 Kale (17,000 lb, 95% marketed, about a pound a bunch); sweet
potatoes, UK CCD 2022 large-scale (425 boxes); watermelon, USDA NASS Delaware 2024 (295 cwt, about 15 lb a melon).
Budget hours (a season total an acre): UK CCD 2022 small-scale budgets scaled to an acre (tomatoes 890, squash 330,
sweet potatoes 125, watermelon 260); UK CCD Leafy Greens profile (kale, up to 180); sweet corn about 100 (UK CCD
large-scale 72, and UD 2025 pays $2 a crate for harvest and packing). Budgets differ widely: UD's small-scale tomato
budget works out to several thousand hours an acre. That spread is one reason to keep your own.
Her prices: UK CCD Kentucky farmers-market averages 2023-25. Her market: about $900 a market day by season 3
(Cornell 2016 vegetable-vendor average: $905). Not sold at market: about a fifth by season 3 (Vermont 2017: growers
sell about 81% of what they pick). Hours by month and the dry-season losses are our estimates.
"""

SEASONS = [
    # yield, hours, demand and price as shares of her ordinary-season numbers above
    dict(n=1, weather="ordinary", yield_f=0.95, hours_f=1.25, demand_f=0.85, price_f=0.95),  # first year: slow
    dict(n=2, weather="dry summer", yield_f=None, hours_f=1.05, demand_f=0.92, price_f=1.00),
    dict(n=3, weather="ordinary", yield_f=1.05, hours_f=0.95, demand_f=1.00, price_f=1.05),
]

# What she planted, in acres. Season 1 is the plan she made from the published budgets.
PLANTED = {
    "tomatoes": [0.25, 0.20, 0.15],
    "corn": [0.60, 0.50, 0.50],
    "squash": [0.20, 0.15, 0.15],
    "kale": [0.20, 0.15, 0.15],
    "sweetpotato": [0.00, 0.15, 0.15],
    "watermelon": [0.20, 0.15, 0.15],
}


def r2(x):
    return round(x + 0.0, 2)


def season_rows():
    rows = []
    for c in CROPS:
        for s, season in enumerate(SEASONS):
            acres = PLANTED[c["id"]][s]
            if acres == 0:
                continue
            factor = c["dry"] if season["yield_f"] is None else season["yield_f"]
            harvested = round(acres * c["yield_"] * factor)
            sold = min(harvested, round(c["demand"] * season["demand_f"]))
            price = r2(c["price"] * season["price_f"])
            hours = [round(acres * h * season["hours_f"]) for h in c["hours"]]
            rows.append({
                "season": season["n"], "weather": season["weather"], "crop": c["name"], "acres": acres,
                "unit": c["unit"], "harvested": harvested, "sold": sold, "not_sold": harvested - sold,
                "price": price, "sales": round(sold * price), "costs": round(acres * c["cost"]),
                **{f"hours_{m}": h for m, h in zip(MONTHS, hours)},
            })
    return rows


def records_numbers(rows):
    """Her planning numbers, worked out from her records (the rules are in the docstring and on the page)."""
    out = {}
    for c in CROPS:
        mine = {r["season"]: r for r in rows if r["crop"] == c["name"]}
        per_acre = lambda r, key: r[key] / r["acres"]
        ordinary = [mine[s] for s in (1, 3) if s in mine]
        typical = sum(per_acre(r, "harvested") for r in ordinary) / len(ordinary)
        dry = per_acre(mine[2], "harvested")
        recent = [mine[s] for s in (2, 3)]
        hours = [round(sum(per_acre(r, f"hours_{m}") for r in recent) / len(recent)) for m in MONTHS]
        limited = [mine[s] for s in (3, 2, 1) if s in mine and mine[s]["not_sold"] > 0]
        assert limited and limited[0]["season"] == 3, f"{c['name']}: season 3 should leave some unsold"
        out[c["id"]] = {
            "yield": round(typical, -1 if typical > 2000 else 0),
            "dryYield": round(dry, -1 if dry > 2000 else 0),
            "price": mine[3]["price"],
            "cost": round(per_acre(mine[3], "costs")),
            "hours": hours,
            "marketLimit": limited[0]["sold"],
        }
    return out


def budget_numbers(records):
    out = {}
    for c in CROPS:
        months_in = sum(c["active"])
        spread = [round(c["budget_hours"] / months_in) if a else 0 for a in c["active"]]
        out[c["id"]] = {
            "yield": c["budget_yield"], "dryYield": None, "price": records[c["id"]]["price"],
            "cost": records[c["id"]]["cost"], "hours": spread, "marketLimit": None,
        }
    return out


def evaluate(plan, numbers, hours_avail=None, demand=1.0):
    """The planner's arithmetic, for checking the story here. Returns (fits, kept, hours by month, not sold)."""
    hours_avail = hours_avail or FARM["hours"]
    kept, cost, land, hours, not_sold = 0.0, 0.0, 0.0, [0.0] * len(MONTHS), {}
    for c in CROPS:
        n, a = numbers[c["id"]], plan.get(c["id"], 0)
        grown = a * n["yield"]
        limit = None if n["marketLimit"] is None else n["marketLimit"] * demand
        sold = grown if limit is None else min(grown, limit)
        kept += sold * n["price"] - a * n["cost"]
        cost += a * n["cost"]
        land += a
        hours = [h + a * x for h, x in zip(hours, n["hours"])]
        not_sold[c["id"]] = grown - sold
    fits = land <= FARM["acres"] + 1e-9 and cost <= FARM["cash"] + 1e-9 and \
        all(h <= x + 1e-9 for h, x in zip(hours, hours_avail))
    return fits, kept, hours, not_sold


def best_plan(numbers, demand=1.0, hours_avail=None):
    """The planner's search, ported: the plan that leaves the most after crop costs and fits. Same pruning as
    planner.js (a branch stops when land, money or a month's hours run out, or when it can't beat the best so far)."""
    step, K = FARM["step"], round(FARM["maxAcresPerCrop"] / FARM["step"]) + 1
    have = hours_avail or FARM["hours"]
    C, M = len(CROPS), len(MONTHS)
    pre = []
    for c in CROPS:
        n = numbers[c["id"]]
        limit = None if n["marketLimit"] is None else n["marketLimit"] * demand
        rows = []
        for k in range(K):
            a = k * step
            grown = a * n["yield"]
            sold = grown if limit is None else min(grown, limit)
            rows.append((a, a * n["cost"], [a * h for h in n["hours"]], sold * n["price"] - a * n["cost"]))
        pre.append(rows)
    tail = [0.0] * (C + 1)
    for i in range(C - 1, -1, -1):
        tail[i] = tail[i + 1] + max(r[3] for r in pre[i])
    best = {"score": -1e18, "hours": 1e18, "plan": None}
    hours, steps = [0.0] * M, [0] * C

    def walk(i, land, cost, score):
        if score + tail[i] < best["score"] - 0.5:
            return
        if i == C:
            h = sum(hours)
            if score > best["score"] + 0.5 or (abs(score - best["score"]) <= 0.5 and h < best["hours"]):
                best.update(score=score, hours=h, plan=steps[:])
            return
        for k in range(K):
            a, co, hr, kept = pre[i][k]
            if land + a > FARM["acres"] + 1e-9 or cost + co > FARM["cash"] + 1e-9:
                break
            ok = True
            for m in range(M):
                hours[m] += hr[m]
                ok = ok and hours[m] <= have[m] + 1e-9
            if ok:
                steps[i] = k
                walk(i + 1, land + a, cost + co, score + kept)
            for m in range(M):
                hours[m] -= hr[m]
            if not ok:
                break
        steps[i] = 0

    walk(0, 0.0, 0.0, 0.0)
    return {c["id"]: round(k * step, 2) for c, k in zip(CROPS, best["plan"])}, best["score"]


def season_summaries(rows):
    out = []
    for season in SEASONS:
        mine = [r for r in rows if r["season"] == season["n"]]
        harvest_value = sum(r["harvested"] * r["price"] for r in mine)
        not_sold_value = sum(r["not_sold"] * r["price"] for r in mine)
        out.append({
            "season": season["n"], "weather": season["weather"],
            "acres": r2(sum(r["acres"] for r in mine)),
            "sales": sum(r["sales"] for r in mine), "costs": sum(r["costs"] for r in mine),
            "kept": sum(r["sales"] - r["costs"] for r in mine),
            "hours": [sum(r[f"hours_{m}"] for r in mine) for m in MONTHS],
            "notSoldShare": round(not_sold_value / harvest_value, 3),
            "crops": {r["crop"]: {"acres": r["acres"], "harvested": r["harvested"], "sold": r["sold"]} for r in mine},
        })
    return out


def check_story(rows, records, budget, seasons):
    s1 = {cid: v[0] for cid, v in PLANTED.items()}
    s3 = {cid: v[2] for cid, v in PLANTED.items()}
    fits, promised, paper_hours, _ = evaluate(s1, budget)
    assert fits, "season 1 should fit on paper with the budget numbers"
    july = MONTHS.index("Jul")
    assert seasons[0]["hours"][july] > FARM["hours"][july] + 20, "season 1's July should be well over her later cap"
    fits3, _, _, _ = evaluate(s3, records)
    assert fits3, "her season-3 plan should fit her own numbers"
    assert seasons[0]["notSoldShare"] > 0.35 and seasons[2]["notSoldShare"] < 0.25, "not-sold should fall"
    assert seasons[2]["kept"] > seasons[0]["kept"] * 1.5, "season 3 should keep clearly more than season 1"
    per_day = sum(r["sales"] for r in rows if r["season"] == 3) / FARM["marketDays"]
    assert 800 < per_day < 1100, f"season-3 sales of ${per_day:.0f} a market day are off from Cornell's $905"
    # The planner's four steps, worked out here so the guide can quote them
    _, s1_records, _, _ = evaluate(s1, records)
    best, best_kept = best_plan(records)
    sm = FARM["secondMarket"]
    second, second_kept = best_plan(records, sm["demand"], [h - x for h, x in zip(FARM["hours"], sm["hoursLost"])])
    assert best_kept >= seasons[2]["kept"] - 1, "the best plan should do at least as well as season 3"
    assert second_kept > best_kept, "a second market should pay"
    return {"promised": promised, "paper_july": paper_hours[july], "s1_records": s1_records, "best": best, "best_kept": best_kept,
            "second": second, "second_kept": second_kept}


def farm_data(rows):
    records = records_numbers(rows)
    budget = budget_numbers(records)
    seasons = season_summaries(rows)
    steps = check_story(rows, records, budget, seasons)
    return {
        "farm": FARM,
        "months": MONTHS,
        "crops": [{"id": c["id"], "letter": c["letter"], "name": c["name"], "unit": c["unit"], "units": c["units"],
                   "drip": c["drip"]}
                  for c in CROPS],
        "plans": {"season1": {cid: v[0] for cid, v in PLANTED.items()},
                  "season3": {cid: v[2] for cid, v in PLANTED.items()}},
        "seasons": seasons,
        "rows": rows,
        "sets": {
            "budget": {
                "label": "Published budgets",
                "note": "Per-acre yields from Extension crop budgets (UD's where UD has one), with her prices and "
                        "costs. A budget's hours are a season total, spread evenly here. Budgets assume you sell "
                        "everything you grow, and they can't know her market or a dry year. UD's fact sheet "
                        "FM-242: “Published budgets are only a general guideline.”",
                "crops": budget,
            },
            "records": {
                "label": "Her own numbers",
                "note": "From her three seasons of records: typical yield from her two ordinary seasons, a dry year "
                        "from season 2, hours from seasons 2 and 3, and price and how much her market buys from "
                        "season 3, when she had some of every crop left over.",
                "crops": records,
            },
        },
        "_steps": steps,
    }


COLUMNS = [
    ("season", "Season 1, 2 or 3"),
    ("weather", "ordinary, or dry summer"),
    ("crop", "The crop"),
    ("acres", "Acres planted"),
    ("unit", "What she counts the harvest in"),
    ("harvested", "Marketable harvest, in units"),
    ("sold", "Units sold at her market (from her market-day tally)"),
    ("not_sold", "Units not sold at her market: left in the field, given away, or sold for little"),
    ("price", "Average price a unit at her market, $"),
    ("sales", "Market sales, $"),
    ("costs", "Crop costs, $ (seed or plants, fertilizer, mulch, drip, sprays, packaging; not her labor)"),
] + [(f"hours_{m}", f"Field hours in {m}: one logged week that month, times four") for m in MONTHS]


def write_csv(rows, path):
    buf = io.StringIO(newline="")
    w = csv.DictWriter(buf, fieldnames=[k for k, _ in COLUMNS], lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    path.write_text(buf.getvalue())


def write_xlsx(rows, path):
    from openpyxl import Workbook
    from openpyxl.styles import Font
    wb = Workbook()
    ws = wb.active
    ws.title = "Records"
    ws.append([k for k, _ in COLUMNS])
    for r in rows:
        ws.append([r[k] for k, _ in COLUMNS])
    for cell in ws[1]:
        cell.font = Font(bold=True)
    ws.freeze_panes = "A2"
    d = wb.create_sheet("Dictionary")
    d.append(["Column", "What it holds"])
    for k, v in COLUMNS:
        d.append([k, v])
    d.column_dimensions["B"].width = 90
    a = wb.create_sheet("About")
    for line in [
        "A made-up farm for teaching: AI 101 for Extension, working with farm data.",
        "5 acres in Kent County, Delaware; one weekly farmers market; the farmer works alone.",
        "One row is one crop in one season. Season 2 had a dry summer; her drip covers tomatoes, squash and kale.",
        "The numbers are in the range of Extension crop budgets and market surveys but describe no real farm.",
        "NC State University Libraries, Data Science Services. CC BY 4.0.",
    ]:
        a.append([line])
    a.column_dimensions["A"].width = 110
    wb.properties.creator = "NC State University Libraries"
    wb.properties.created = wb.properties.modified = STAMP
    buf = io.BytesIO()
    wb.save(buf)
    # openpyxl stamps every zip entry, and the document's "modified" date, with the current time; pin both.
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(buf.getvalue())) as zin, \
            zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zout:
        for info in zin.infolist():
            data = zin.read(info.filename)
            if info.filename == "docProps/core.xml":
                data = re.sub(rb"(<dcterms:(created|modified)[^>]*>)[^<]*(</dcterms:\2>)",
                              STAMP.strftime(r"\g<1>%Y-%m-%dT%H:%M:%SZ\g<3>").encode(), data)
            zi = zipfile.ZipInfo(info.filename, date_time=STAMP.timetuple()[:6])
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.external_attr = info.external_attr
            zout.writestr(zi, data)
    path.write_bytes(out.getvalue())


def write_variables(data):
    path = SITE / "_variables.yml"
    begin, end = "# --- generated by tools/make_data.py: do not edit below ---", "# --- end generated ---"
    old = path.read_text() if path.exists() else ""
    head = old.split(begin)[0] if begin in old else old
    tail = old.split(end, 1)[1] if end in old else "\n"
    f, s, st = data["farm"], data["seasons"], data["_steps"]
    july = MONTHS.index("Jul")
    money = lambda v: f'"${round(v):,}"'
    gen = [
        begin,
        "farm:",
        f'  acres: "{f["acres"]}"',
        f'  cash: "${f["cash"]:,}"',
        "story:",
        f'  s1-kept: "${s[0]["kept"]:,}"',
        f'  s3-kept: "${s[2]["kept"]:,}"',
        f'  s1-july: "{s[0]["hours"][july]}"',
        f'  s3-july: "{s[2]["hours"][july]}"',
        f'  s1-not-sold: "{round(100 * s[0]["notSoldShare"])}%"',
        f'  s3-not-sold: "{round(100 * s[2]["notSoldShare"])}%"',
        f'  s1-acres: "{s[0]["acres"]:g}"',
        f'  s3-acres: "{s[2]["acres"]:g}"',
        f'  s1-promised: {money(st["promised"])}',
        f'  s1-july-paper: "{round(st["paper_july"])}"',
        "planner:",
        f'  s1-records: {money(st["s1_records"])}',
        f'  best: {money(st["best_kept"])}',
        f'  best-acres: "{round(sum(st["best"].values()), 2):g}"',
        f'  second: {money(st["second_kept"])}',
        end,
    ]
    path.write_text(head.rstrip("\n") + ("\n\n" if head.strip() else "") + "\n".join(gen) + tail)


def main():
    rows = season_rows()
    data = farm_data(rows)
    (SITE / "planner").mkdir(parents=True, exist_ok=True)
    (SITE / "downloads").mkdir(parents=True, exist_ok=True)
    public = {k: v for k, v in data.items() if not k.startswith("_")}
    js = "// Generated by tools/make_data.py. Do not edit.\nwindow.FARM = " + json.dumps(public, indent=1) + ";\n"
    (SITE / "planner" / "farm-data.js").write_text(js)
    write_csv(rows, SITE / "downloads" / "farm-records.csv")
    write_xlsx(rows, SITE / "downloads" / "farm-records.xlsx")
    write_variables(data)
    july = MONTHS.index("Jul")
    for s in data["seasons"]:
        print(f"season {s['season']} ({s['weather']}): {s['acres']} ac, sales ${s['sales']:,}, costs ${s['costs']:,}, "
              f"kept ${s['kept']:,}, July {s['hours'][july]} h, not sold {s['notSoldShare']:.0%}")
    st = data["_steps"]
    print(f"season-1 plan on paper, if she sold everything: ${st['promised']:,.0f}; on her numbers: ${st['s1_records']:,.0f}")
    print(f"best plan: ${st['best_kept']:,.0f} {st['best']}")
    print(f"with a second market: ${st['second_kept']:,.0f} {st['second']}")
    for cid, n in data["sets"]["records"]["crops"].items():
        print(f"  {cid:12} {n}")


if __name__ == "__main__":
    main()
