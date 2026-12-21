---
title: Testing
date: 2026-12-21
tags: [park-o-top, testing]
---

![Testing](assets/banners/13-testing.svg)

# Testing

How to check that the site works after a change: the quick checks, the manual checklist, and the demo script that also makes the screenshots and the video.

> [!NOTE]
> The repository has no automated test suite yet. During the modernisation, every change was checked in a real browser (Playwright, Chromium) on the Docker stack, with an end-to-end script of 126 checks run on a fresh database. That script used stand-ins for the services the test machine could not reach, so it is not part of the repository. The checklist below follows the same areas.

## Quick checks

| Check | Command | Expected |
|---|---|---|
| Containers | `docker compose ps` | `app` and `db` are `healthy` |
| Health | `curl -s http://localhost:8000/health.php` | `ok` |
| PHP syntax | `docker compose exec app sh -c 'for f in *.php PHP/*.php; do php -l "$f" >/dev/null \|\| echo "$f"; done'` | No file listed |
| JS syntax | `for f in JS/*.js; do node --check "$f" \|\| echo "$f"; done` | No file listed |
| Security headers | `curl -sI http://localhost:8000/ \| grep -i "content-security\|x-frame\|nosniff"` | Three headers |
| Blocked files | `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8000/.env` | `404` |
| Search API | `curl -s "http://localhost:8000/PHP/overpass.php?type=coverage"` | JSON with `areas` and `countries` |

> [!TIP]
> Run the checks on a **fresh database** (`docker compose down -v`, then `up -d --build`) when a change touches the schema or the demo data. Old test accounts and rate-limit counters can make a check fail for the wrong reason.

## Manual checklist

```mermaid
flowchart LR
    A["Visitor<br/>search · filters · details<br/>route · timer"] --> B["Account<br/>sign up · log in · log out"]
    B --> C["Member<br/>visits · CSV · budget<br/>favourites · statistics"]
    C --> D["Security<br/>CSRF · XSS · rate limits<br/>other user's data"]
    D --> E["Look<br/>dark mode · phone · 404<br/>no console error"]
```

| Area | What to try | Expected |
|---|---|---|
| Home | Open `/` | Map, search box, imported regions, no console error |
| Search | *Parkings autour de moi*; then an address | Markers and cards; after the address, distances *de l'adresse* |
| Filters | Paid only, *Souterrain*, 200+ | The list changes at once; the counter shows the active filters |
| Details | Click a card | Badges, facts, estimated free spaces, occupancy chart, photo if any |
| Route | *Itinéraire*, then a step, then the second route | Lines on the map, arrival time, walk after an address search |
| Timer | In the details, *Minuteur*, 15 minutes | A floating countdown chip, on other pages too |
| Sign up | Weak password, then a good one | Clear refusal, then logged in |
| Log in | Wrong password six times | Blocked with the waiting time |
| Add a visit | From a car park: *Ajouter à mon historique* | Form prefilled; the visit shows in the history |
| History | Edit and delete a visit, export CSV | Saved; the CSV opens in a spreadsheet |
| Budget | Set 50 € | Progress bar on the history page |
| Favourites | Star a car park | Shows in the *Favoris* tab and in the history |
| Statistics | `userGraphs.php`, year 2023 (demo account) | Every chart drawn, in both themes |
| Forecast | `predictExpenses.php` | Known months and predicted months |
| Account | Change name, password, then delete the account | Works only with the current password |
| Contact | Send a message | Thanks message; email or JSON file |
| CSRF | Send a form after removing `csrf_token` in the dev tools | Refused with *Votre session a expiré…* |
| XSS | Use `<img src=x onerror=alert(1)>` as a name or search | Shown as text, nothing runs |
| Other user's data | `visit.php` with another user's visit id | Refused |
| Dark mode | Toggle, reload, change page | Choice kept; map tiles and charts follow |
| Phone | Chrome device mode (iPhone) | Bottom sheet; the selected marker stays visible |
| 404 | `/nothing-here` | *Place introuvable* page |

## The demo script

`tools/demo/record-demo.js` drives the site like a user. It is a useful smoke test, and it makes the media of the README and of these pages.

```bash
npm install playwright
npx playwright install chromium
node tools/demo/record-demo.js http://localhost:8000
```

It searches around Châtelet (browser position: Hôtel de Ville, Paris), uses the filters, opens a car park, draws a route, switches to dark mode, logs in with the demo account, and visits the history, the statistics and the team page. It writes:

- `tools/demo/out/video/demo.webm` (1280×800, ignored by git);
- `docs/screenshots/*.jpg` (desktop at 2× and iPhone 13).

> [!TIP]
> Import the Île-de-France data first (`docker compose --profile tools run --rm osm-import`), so the searches are instant and the video has no waiting.

### Make the MP4 and the GIF

```bash
ffmpeg -i tools/demo/out/video/demo.webm -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart docs/media/demo.mp4
ffmpeg -i docs/media/demo.mp4 -vf "setpts=PTS/2,fps=8,scale=640:-1:flags=lanczos,palettegen=max_colors=96" -y /tmp/palette.png
ffmpeg -i docs/media/demo.mp4 -i /tmp/palette.png -lavfi "setpts=PTS/2,fps=8,scale=640:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4" -y docs/media/demo.gif
```

The GIF plays at 2× speed. Keep it under about 10 MB so GitHub shows it.

## Documentation checks

| Check | How |
|---|---|
| Links between pages | `vault_lint.py docs` (from the obsidian-notes skill): 0 errors, 0 warnings |
| Mermaid charts | Render each block with Mermaid 11 |
| Animated SVGs | Parse as XML, then look at them at two or three moments of the animation |

Related: [Deployment](11-deployment.md) · [Troubleshooting](14-troubleshooting.md) · [Security](06-security.md)
