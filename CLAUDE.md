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
- **Repo:** `NCSU-Libraries/ai-for-extension` (<https://github.com/NCSU-Libraries/ai-for-extension>), published at
  <https://ncsu-libraries.github.io/ai-for-extension/> by the Pages workflow; the local folder is `delaware-ai`. The go
  link <https://go.ncsu.edu/ai-for-extension> redirects there (a 302; Alp, 2026-12-03). Give people the go link (the
  top of the guide, the map, Teach it yourself, the chat, the email, Kristy's break slide); deep links to a section and NotebookLM's
  sources keep the github.io address.
- **Private plan:** `instructor/` (gitignored, its own git repo) holds `plan.md` (run of show, decisions, open
  items) and `sources.md` (the research behind every number and link).

**Design (2026-11-19, rebuilt after the critical sweep in `instructor/review-2026-11-19.md`):**
- **One farm through the whole hour:** Kristy's CRAFT example, a beginning farmer with 5 acres in Kent County,
  sandy loam, a drip line covering about an acre (tomatoes, squash, kale), one weekly market, $10,000, working alone.
- **UD says our point for us.** FM-242 (Nate Bruce): "Published budgets are only a general guideline... use the last
  five to ten years of available data." The page never calls budgets wrong: they're someone's typical farm, and
  records make them hers. Budget numbers use UD's budgets where UD has one.
- **One page** (decided 2026-12-02, after comparing both versions in `build/compare/`): the planner is part 4 of the
  guide, not a page of its own. Its three parts are sections 4.1 to 4.3; the interactive part widens into the empty
  left margin, and each part's layout follows its own width (container queries), so it stacks beside Zoom. What's
  needed only before or after the session folds: Before we start, the Extra boxes and the Reference lists (2026-12-02).
  A second page, the map (`map.html`), is only for screen sharing: the hour's steps in big type, in a narrow window
  beside the presenter's AI chat. The navbar has three icons: a map, which opens it; a game controller, whose menu
  opens the three games in `site/play/`; and headphones, for how to make a podcast of the guide. The logo goes back to the guide, and the navbar never folds into a menu
  button (`collapse: false`).
  1. *What her records said:* season 1 to 3, left after crop costs $9,065 to $17,673, July field hours 174 to 97, not
     sold at market 46% to 19%, on fewer acres. Her tomato rows turned into the planner's numbers (a drawing), and a
     per-crop table of harvested against sold.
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
- **Pictures from the farm's own numbers** (2026-12-02): a map of her 5 acres in Welcome (season 3 as 100 plots of
  0.05 acre, the drip line as the top row), UD's tomato budget as a waterfall in part 1, her tomato records becoming
  the planner's numbers in 4.1, and the planner's land as the same 100-plot field, filling as the sliders move. The
  six crop colors passed the dataviz validator on every pair against white (15.8 at worst for normal vision, 7.1 for
  color blindness), so every plot also carries its crop's letter (T, C, S, K, P, W).
- **Accessible:** native range inputs with value text, a status line read once the sliders settle, the chart's
  numbers as a table, nothing said by color alone (crop letters, legends, a title on every drawing); a pinned
  one-line summary when the planner is narrow (a browser beside Zoom). axe: no violations at any step.

## Layout

| Path | Contents |
| --- | --- |
| `site/index.qmd` | The whole site, one page: Welcome (the farm map, what you can paste, by employer), 1 Budget a crop (CRAFT prompt, checked against UD's 2026 small-scale tomato budget and its waterfall), 2 Plan a garden (frost date against UD's fact sheet), 3 From notes to records (a made-up voice note, then a rules follow-up), 4 What records do in the long run (4.1 to 4.3 are the planner; 4.4 NAP and WFRP), 5 Wrapping up (three habits, teach it yourself), Reference (with the made-up farm's sources) |
| `site/map.qmd`, `site/map/` | The map: the hour on one narrow screen, to share on Zoom beside an AI chat. Every part on one scrolling page; a sticky bar shows the stops (the one scrolled to fills in) with Back and Next, which jump a part (so do ← and →). No clock and no clicking through steps (Alp, 2026-12-02). Its numbers are `{{< var >}}`s. Each prompt has Copy (the exact text) and Show the prompt: the CRAFT prompts cut into their five parts, as the ai-idig guide showed its PARTS prompt, with the phrases worth talking about marked. Both come from `map/prompts.js` |
| `site/play/` | Seven experimental games, in the navbar's games menu but not in the guide's text (Alp, 2026-12-03: "something to elicit interest"). Each links back to the guide, has a How to play box and a `window.<Name>` test hook. In the hour's order: `closer.html` (Closer Than the Bot: guess nine real numbers, then see them beside the AI tools' answers from our runs); `assumptions.html` (Spot the Assumption: nine real AI answers beside their sources); `trust-or-check.html` (six claims from the AI helper, each from a real run, and only three checks); `frost-night.html` (pixel art: plant early tomatoes and cover them on frost nights, with the AI helper's April 9 against UD's dates); `tally-catcher.html` (pixel art: catch the numbers from her voice note and let made-up ones fall); `market-day.html` (two summers of choosing how many pounds to bring, where summer 1's tally helps in summer 2; `?seed=N` repeats a game); `acre-packer.html` (her best plan as a puzzle: it loads `planner/farm-data.js` and copies the planner's scoring, so it can't drift). Single files, no libraries. Facts are typed in from the guide and `dry-run.md` (except Acre Packer's), and odds or prices made up for play say so |
| `site/podcast.qmd` | Make a podcast of this guide: how to make a long, informative audio overview in NotebookLM from the guide and four UD fact sheets, with the Customize text and a checklist. Alp dropped the short podcast we voiced (2026-12-03): "I would rather tell people how to make a long one that could inform them". Its script and audio stay in `instructor/podcast/` |
| `tools/extract_prompts.py` | Writes `site/map/prompts.js` from the prompt boxes in `index.qmd`: each prompt's exact text, its CRAFT parts and its marked phrases (listed in the script). Stops if a prompt, a CRAFT part or a marked phrase goes missing |
| `site/planner/planner.js`, `planner.css` | The planner in part 4: the records cards and table, the four steps, the sliders, the field view, the hours chart, the three prompts. It finds its parts anywhere on the page by their `pl-` ids |
| `site/planner/farm-data.js` | Generated: the farm, the crops (with their letters), and the two sets of numbers |
| `site/downloads/farm-records.{csv,xlsx}` | Generated: one row per crop per season |
| `site/_variables.yml` | Generated block: farm facts the pages quote |
| `tools/make_data.py` | All the farm's numbers live here, with their sources. Checks the story (season 1 fits on paper, season 3 leaves some of every crop unsold, about $900 a market day...) and stops if a change breaks it. Byte-identical outputs |
| `tools/quarto.sh`, `check_links.py`, `shoot.mjs` | Copied from `../textiles-seminar` |
| `tools/make_figures.py` | Draws `site/_fig-budget.md` (each AI tool's budget against UD's), `_fig-frost.md` (the frost-date timeline), `_fig-waterfall.md` (UD's budget, step by step), `_fig-farm.md` (the farm map) and `_fig-records.md` (tomato records to planning numbers) from `_variables.yml` and `farm-data.js`. It recomputes the records drawing's numbers from the rows and stops if they disagree with the planner's |
| `site/examples/calculator-claude.html` | The calculator Claude (Opus 5.5) built from the 4.3 prompt in the Dec 2 rehearsal (`instructor/rehearsals/`). Claude's output, unchanged: never edit it; rerun the rehearsal instead |
| `site/video/{budget,garden,notes}.mp4`, `site/_vid-*.md` | Each part's "watch it" video in its "What we got" box: the guide's prompt run in a real AI tool, free and signed out, then the guide's checks over the answer. `tools/record-ai.mjs tools/videos/<name>.json` records one and writes its transcript; the config holds the tool, the prompts' anchors, the captions and the patterns that find each check's passage |
| `site/video/calculator.mp4`, `site/_vid-calculator.md` | The 4.3 video, its poster, and its transcript, all written by `tools/record-calculator.mjs` from the real pages; the numbers its captions state are in `tools/calculator-video.json` |
| `site/theme/site.scss` | The theme. `$crop-colors` holds the six crop colors once, as CSS variables the planner also reads |
| `site/theme/callouts.html` | Gives Quarto's collapsible boxes button semantics and keyboard access, opens a folded box when a link points at it (`#setup`, `#sources`), names the navbar landmark, names the navbar icons' links (Quarto puts the label on the icon, not the link), and makes the games menu's toggle a button |

## Commands

```bash
uv run --with openpyxl python -I tools/make_data.py   # rebuild the farm data
uv run --with pyyaml python -I tools/make_figures.py # redraw the five figures (after make_data.py or the variables)
python3 -I tools/extract_prompts.py                 # the map's copies of the prompts (after changing a prompt)
tools/quarto.sh render site      # build into site/_site (Docker must be running)
tools/quarto.sh preview site     # http://localhost:4848
node tools/shoot.mjs build/shots.json   # screenshots of the planner in four states
node tools/record-calculator.mjs        # after a render: re-record the 4.3 video, poster and transcript
node tools/record-ai.mjs tools/videos/garden.json   # re-record a part's video (a new run: its answer will differ)
```

## Keeping things consistent

- **Numbers come from `make_data.py`,** never typed into a page. The records numbers are worked out from the season
  rows, so the planner and the downloads always agree. `make_data.py` also ports the planner's search and checks
  its four steps' results (`planner.*` and `story.*` in `_variables.yml`). Since the planner moved into the guide, the
  page shows those numbers live and doesn't quote the variables; they stay as a check and a source for slides.
- **Source facts live in the hand-kept top of `site/_variables.yml`** (UD's tomato budget, UD's frost dates, NAP and
  WFRP), each block with the date it was checked. Recheck them the week before the session.
- **"What we got" boxes report real runs** (Copilot on an NC State account, Gemini and ChatGPT signed out, Claude;
  2026-11-20, `instructor/dry-run.md`). Rerun them before teaching again: tools change.
- **A crop's color lives in `site.scss`, its letter in `make_data.py`'s `CROPS`.** The farm map, the legends and the
  planner's field all read those two, so they can't drift apart. Run the dataviz validator again before changing a
  color.
- **The planner holds no farm numbers;** it reads `window.FARM`.
- **The map follows the guide.** After changing any prompt in `index.qmd`, run `tools/extract_prompts.py`: the map's
  Copy and Show come from its output. It finds a prompt by its section's id and its place in that section, so after
  adding or moving a prompt, check the script's list too.
- **A prompt goes on a page only after it has run** in at least Claude, Gemini and Copilot. Record runs in
  `instructor/dry-run.md`.
- **The 4.3 video records the real pages,** so re-record it after changing the planner, the 4.3 prompt or the calculator.
  Its captions state the numbers in `tools/calculator-video.json`: check them against the calculator before recording.
- **A part's video is one real run.** Its captions are the guide's own check questions plus UD's numbers, so they hold
  whatever the tool answers; read the run's `build/videos/<name>/answer-*.txt` before keeping a take. ChatGPT and Gemini
  work signed out in a separate Chrome; Copilot now redirects to a sign-in page.
- **Plain voice:** short sentences, no slogans.

## Gotchas

- `ls -la` can hang in this shell (an eza alias); use `/bin/ls`. In zsh, `echo ===` fails (`=word` expansion).
- Quarto isn't installed; `tools/quarto.sh` runs it in Docker. Its "Unable to parse table from raw html block"
  warning on the planner is harmless.
- Checking the optimizer: an exhaustive numpy check (meet in the middle over all 85.8M plans) lives in the session
  scratchpad, not the repo; rewrite it if needed. Its last run matched the page in all three modes.
- Quarto adds Bootstrap's `figure` class to every `<figure>`, and `figure.figure { display: block }` beats a lone
  class. Name the element in the selector (`figure.recflow.fig`).
- If `tools/quarto.sh` fails with "exec format error", Docker Desktop has lost its Intel emulation (it happened on
  2026-11-24): turn on Settings → General → "Use Rosetta for x86_64/amd64 emulation on Apple Silicon".
- An axe run that replaces `document.body` makes the planner's delayed screen-reader announcement throw; harmless.

- The Pages workflow's actions must target Node.js 24, or GitHub warns that it's forcing Node 20 actions onto 24.
  Check an action's own `action.yml` (`runs.using`) before bumping it; `upload-pages-artifact` hides `upload-artifact`.

## Git

Never push: Alp pushes. Commit messages carry no AI attribution lines. Commits use the global identity.
