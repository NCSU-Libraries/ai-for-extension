# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Alp's part of **AI 101 for Extension**, a virtual train-the-trainer workshop hosted by Delaware State University
Cooperative Extension (with AI-LEAF and Northeast SARE on the flyer), taught by Kristy Borda and Alp Tezbasaran.
Thu **Dec 3, 2026, 10:00 to 12:00 ET, on Zoom**. Attendees are Extension staff from Delaware State, University of
Delaware and the Delaware Department of Agriculture.

- **Alp owns the data portion: one hour.** Kristy owns AI literacy, ethics, prompting (CRAFT), Claude modes and
  NotebookLM, in her Google Slides deck ("Delaware AI Literacy Slides 2026"). Her lesson-planning doc is
  "Delaware - Lesson Planning" in the shared Drive. The connector can read both but not edit them.
- **The brief, from the hosts:** keep it high-level and conceptual, with hands-on activities. They asked for
  budgeting for a farm, using AI to plan a garden, and how collected data helps in the long run ("You tell me to
  collect data, but how is it helping me in the long run?"). The flyer promises "work with data" and "find reputable
  information".
- **Repo name and short link aren't chosen yet.** The local folder is `delaware-ai`; `_quarto.yml` has no site-url
  or repo-url until Alp picks them.
- **Private plan:** `instructor/` (gitignored, its own git repo) holds `plan.md` (run of show, decisions, open
  items) and `sources.md` (the research behind every number and link).

**Design (2026-11-19, rebuilt after the critical sweep in `instructor/review-2026-11-19.md`):**
- **One farm through the whole hour:** Kristy's CRAFT example, a beginning farmer with 5 acres in Kent County,
  sandy loam, a drip line covering about an acre (tomatoes, squash, kale), one weekly market, $10,000, working alone.
- **UD says our point for us.** FM-242 (Nate Bruce): "Published budgets are only a general guideline... use the last
  five to ten years of available data." The page never calls budgets wrong: they're someone's typical farm, and
  records make them hers. Budget numbers use UD's budgets where UD has one.
- **Plan next season** (`site/planner.qmd`), in three parts:
  1. *What her records said:* season 1 to 3, left after crop costs $9,065 to $17,673, July field hours 174 to 97, not
     sold at market 46% to 19%, on fewer acres. A per-crop table of harvested against sold.
  2. *Plan season 4,* four buttons: (1) her season-1 plan on published budgets fits on paper and "leaves" $38,779 if
     she sold everything; (2) the same plan on her numbers leaves $13,460; (3) the best plan on her numbers leaves
     $17,724 on 1.2 acres, almost her season-3 plan: her market, not her land, is the limit; (4) a second market day
     (more customers, 7 fewer field hours a week) leaves $26,204, and July and August become the limit.
  3. *Bring in your AI tool:* her records with three questions; ask for a plan, then check it; argue against it.
- **"This button is arithmetic, not AI."** It searches all 85,766,121 plans (0.05-acre steps, up to 1 acre a crop)
  with branch and bound, in milliseconds. Two Claude models without tools found the same best plan from the worked-out
  numbers (one misreported total acres), so the lesson is "the answer is only as good as the numbers you hand it,
  and you still check the totals", not "AI can't do math".
- **Any AI tool.** UD's approved list is Copilot, Gemini and NotebookLM (no Claude); DSU's use of Claude isn't
  publicly confirmed; state staff may put no state data into public tools. The made-up records are safe to paste;
  the page says what to do with a real farmer's.
- **Accessible:** native range inputs with value text, a status line read once the sliders settle, the chart's
  numbers as a table, nothing said by color alone; a pinned one-line summary below 900px (a browser beside Zoom).
  axe: no violations at any step.

## Layout

| Path | Contents |
| --- | --- |
| `site/index.qmd` | The guide: Welcome (what you can paste, by employer), 1 Budget a crop (CRAFT prompt, checked against UD's 2026 small-scale tomato budget), 2 Plan a garden (frost date against UD's fact sheet), 3 From notes to records (a made-up voice note, then a rules follow-up), 4 What records do in the long run (the season 1 to 3 table, the planner's four steps, NAP and WFRP), 5 Wrapping up (three habits, teach it yourself), Reference |
| `site/planner.qmd` | The planner page's HTML; `site/planner/planner.js` and `planner.css` do the work |
| `site/planner/farm-data.js` | Generated: the farm, the crops, and the two sets of numbers |
| `site/downloads/farm-records.{csv,xlsx}` | Generated: one row per crop per season |
| `site/_variables.yml` | Generated block: farm facts the pages quote |
| `tools/make_data.py` | All the farm's numbers live here, with their sources. Checks the story (season 1 fits on paper, season 3 leaves some of every crop unsold, about $900 a market day...) and stops if a change breaks it. Byte-identical outputs |
| `tools/quarto.sh`, `check_links.py`, `shoot.mjs` | Copied from `../textiles-seminar` |
| `tools/make_figures.py` | Draws `site/_fig-budget.md` (each AI tool's budget against UD's) and `site/_fig-frost.md` (the frost-date timeline) as inline SVG from `_variables.yml` |
| `site/theme/callouts.html` | Gives Quarto's collapsible boxes button semantics and keyboard access, and names the navbar landmark |

## Commands

```bash
uv run --with openpyxl python -I tools/make_data.py   # rebuild the farm data
uv run --with pyyaml python -I tools/make_figures.py # redraw the guide's two charts from _variables.yml
tools/quarto.sh render site      # build into site/_site (Docker must be running)
tools/quarto.sh preview site     # http://localhost:4848
node tools/shoot.mjs build/shots.json   # screenshots of the planner in four states
```

## Keeping things consistent

- **Numbers come from `make_data.py`,** never typed into a page. The records numbers are worked out from the season
  rows, so the planner and the downloads always agree. `make_data.py` also ports the planner's search, so the guide
  quotes the planner's four steps from variables (`planner.*`), and checks them.
- **Source facts live in the hand-kept top of `site/_variables.yml`** (UD's tomato budget, UD's frost dates, NAP and
  WFRP), each block with the date it was checked. Recheck them the week before the session.
- **"What we got" boxes report real runs** (Gemini and ChatGPT signed out, Claude; 2026-11-20, `instructor/dry-run.md`).
  Copilot hasn't run yet (needs NC State sign-in). Rerun the week before the session: tools change.
- **The planner holds no farm numbers;** it reads `window.FARM`.
- **A prompt goes on a page only after it has run** in at least Claude, Gemini and Copilot. Record runs in
  `instructor/dry-run.md`.
- **Plain voice:** short sentences, no slogans.

## Gotchas

- `ls -la` can hang in this shell (an eza alias); use `/bin/ls`. In zsh, `echo ===` fails (`=word` expansion).
- Quarto isn't installed; `tools/quarto.sh` runs it in Docker. Its "Unable to parse table from raw html block"
  warning on the planner is harmless.
- Checking the optimizer: an exhaustive numpy check (meet in the middle over all 85.8M plans) lives in the session
  scratchpad, not the repo; rewrite it if needed. Its last run matched the page in all three modes.

## Git

Never push: Alp pushes. Commit messages carry no AI attribution lines. Commits use the global identity.
