<div align="center">

<a href="https://www.lib.ncsu.edu/" aria-label="NC State University Libraries"><img src="site/images/lib_logo_whiteBG.svg" width="400" alt="NC State University Libraries logo" /></a>

<h2>AI 101 for Extension: Working with Farm Data</h2>

<a href="https://www.lib.ncsu.edu/workshops"><img alt="NC State Libraries Workshops" src="https://img.shields.io/badge/NC%20State%20Libraries-Workshops-red"></a>
<a href="https://www.lib.ncsu.edu/staff/department/data-science-services"><img alt="Data Science Services" src="https://img.shields.io/badge/Data%20Science%20Services-Libraries-red"></a>
<a href="https://go.ncsu.edu/getdatahelp"><img alt="Get Data Help" src="https://img.shields.io/badge/Get%20Data%20Help-go.ncsu.edu%2Fgetdatahelp-red"></a>

</div>

The data hour of **AI 101 for Extension**, a virtual train-the-trainer workshop for Extension staff in Delaware,
hosted by Delaware State University Cooperative Extension on December 3, 2026, and taught by Kristy Borda and Alp
Tezbasaran of NC State University Libraries. One made-up beginning farmer in Kent County runs through the hour.
Attendees budget a crop with an AI tool and check it against UD's published budget, plan a garden and check the frost
date, turn a voice note into records, and see what three seasons of records change about her plan for season 4. No
coding needed, and any AI chat tool works.

**Workshop site:** <https://go.ncsu.edu/ai-for-extension> (it redirects to <https://ncsu-libraries.github.io/ai-for-extension/>)

## What's here

| Path | What it is |
| --- | --- |
| `site/index.qmd` | The guide: the whole hour on one page, with the planner as part 4 |
| `site/map.qmd`, `site/map/` | The map: the hour on one narrow screen, to share on Zoom beside an AI chat |
| `site/play/` | Seven small browser games for the curious, from guessing UD's numbers to a pixel-art frost night |
| `site/podcast.qmd` | How to make a long podcast of the guide with NotebookLM, and how to check it |
| `site/planner/` | The planner: plain JavaScript, no libraries, reading the farm from `farm-data.js` |
| `site/downloads/` | Her three seasons of records, as CSV and XLSX |
| `site/examples/calculator-claude.html` | The calculator Claude built from the part 4.3 prompt in a rehearsal, unchanged |
| `site/video/` | A video for each part: the guide's prompt in a real AI tool (`tools/record-ai.mjs`), and the 4.3 calculator (`tools/record-calculator.mjs`) |
| `tools/make_data.py` | Every number about the farm, with its sources. Writes the planner's data, the downloads and the page's variables |
| `tools/make_figures.py` | Draws the page's figures from those numbers |
| `tools/extract_prompts.py` | Writes the map's copies of the guide's prompts, with the phrases to talk about marked |

## The farm is made up

The farmer, her records and her market are made up for teaching. Their numbers sit in the range of published sources,
UD Cooperative Extension's budgets first; the page's Reference lists them. Don't read them as data about any real farm.

## Build it locally

The scripts run Quarto 1.10.18 in Docker, so start Docker first.

```bash
uv run --with openpyxl python -I tools/make_data.py    # the farm's data, after changing a number
uv run --with pyyaml python -I tools/make_figures.py   # the figures
python3 -I tools/extract_prompts.py                     # the map's copies of the prompts, after changing one
tools/quarto.sh render site                             # builds site/_site
python3 tools/check_links.py                            # checks every link and image in site/_site
```

## Publishing

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which renders the site with Quarto 1.10.18 and deploys it
to GitHub Pages (Settings → Pages → Source: GitHub Actions). It runs only when `site/` or the workflow changes; run it
from the **Actions** tab to deploy by hand.

## License

Content is licensed [CC BY 4.0](LICENSE-CC-BY-4.0.md) and code is [MIT](LICENSE). The calculator in `site/examples/`
is Claude's output from a rehearsal, kept unchanged as an example.
