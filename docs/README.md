---
title: Park'O Top documentation
date: 2026-12-21
tags: [park-o-top, index, documentation]
aliases: [Docs home, Park'O Top docs]
---

![Park'O Top, technical documentation](assets/banner.svg)

# Park'O Top documentation

This is the technical documentation of **Park'O Top**, a PHP web application to find a car park, estimate its free spaces, drive there, and follow your parking expenses.
It explains what the site does, how it is built, and how to run it.

> [!NOTE]
> This is the **`google-maps` branch**: the map is Google Maps and car routes come from the Google Routes API (OSRM if it is not enabled). The pages describe the `main` version (Leaflet, CARTO tiles, OSRM) and point out each difference; see the [two versions](01-overview.md#two-versions) and the [Google keys](12-configuration.md#map-and-data).

> [!TIP]
> **Reading this in Obsidian?** Open the `docs` folder as a vault (*Open folder as vault*), or copy it into your vault with `assets/`, `media/` and `screenshots/`.
> Every link is a normal relative Markdown link, so the graph view, backlinks and GitHub all work.
> Mermaid charts and callouts are drawn by both.

![Demo: address search, filters, details, route, dark mode, history, statistics and team page](media/demo.gif)

*2× speed · [full-speed MP4 (56 s)](media/demo.mp4)*

## Map of the documentation

```mermaid
flowchart LR
    IDX(("📚 Index")):::hub
    IDX --> OV["Overview"] --> FE["Features"]
    IDX --> AR["Architecture"] --> TS["Tech stack"]
    AR --> DM["Data model"]
    AR --> SE["Security"]
    FE --> PS["Parking search"]
    FE --> AD["Administration"]
    FE --> LA["Languages"]
    FE --> EM["Emails"]
    IDX --> DE["Deployment"] --> CF["Configuration"]
    DE --> TE["Testing"]
    DE --> TR["Troubleshooting"]
    classDef hub fill:#ff3b3b,stroke:#ff3b3b,color:#ffffff
    classDef default fill:#262c38,stroke:#4c8dff,color:#f2f4f8
```

## Pages

**Start here**
- [Overview](01-overview.md): what the project is, who uses it, and the numbers in one page.
- [Features](02-features.md): every feature for visitors and members, with screenshots.

**How it is built**
- [Architecture](03-architecture.md): pages, endpoints, scripts, and the path of one search.
- [Technology stack](04-tech-stack.md): each library, service and tool, its version, and why it is there.
- [Data model](05-data-model.md): the tables, the imported OpenStreetMap data, and the schema upgrades.
- [Security](06-security.md): passwords, rate limits, CSRF, sessions, HTTP headers and secrets.

**The business in depth**
- [Parking search](07-parking-search.md): where the car parks come from, the free-space estimate, photos and routes.
- [Administration](08-administration.md): importing the map data, contact messages, database, cache and logs.
- [Languages](09-languages.md): a French site, where each text comes from, and how to change it.
- [Emails](10-email.md): the contact form, PHPMailer and the fallback file.

**Run it**
- [Deployment](11-deployment.md): Docker, the build stages, volumes, development mode, upgrades and going online.
- [Configuration](12-configuration.md): environment variables, `.env`, constants and cache durations.
- [Testing](13-testing.md): quick checks, the manual checklist, and the demo script.
- [Troubleshooting](14-troubleshooting.md): known errors and how to fix them.

## Animated diagrams

| Diagram | Explains | Page |
|---|---|---|
| [Architecture](assets/diagrams/architecture.svg) | The browser, the container, MySQL and the outside services | [Architecture](03-architecture.md#layers) |
| [Life of a search](assets/diagrams/search-sequence.svg) | The 13 steps of a search, MySQL or cache and Overpass | [Architecture](03-architecture.md#the-life-of-a-search) |
| [Request flow](assets/request-flow.svg) | One request through Apache, `config.php`, an endpoint, the cache and MySQL | [Architecture](03-architecture.md) |
| [Password hashing](assets/diagrams/password-hash.svg) | Argon2id, and old bcrypt hashes upgraded at log-in | [Security](06-security.md#passwords) |
| [Log-in rate limit](assets/diagrams/throttle.svg) | Five wrong passwords in 15 minutes | [Security](06-security.md#rate-limits) |
| [CSRF token](assets/diagrams/csrf.svg) | How forged forms are refused | [Security](06-security.md#csrf-cross-site-request-forgery) |
| [Search chain](assets/diagrams/search-fallback.svg) | Local data, cache, four Overpass servers, Nominatim | [Parking search](07-parking-search.md#2-where-the-car-parks-come-from) |
| [Occupancy estimate](assets/diagrams/occupancy.svg) | From the places within 500 m to the hourly chart | [Parking search](07-parking-search.md#estimated-free-spaces) |
| [Route legs](assets/diagrams/route-legs.svg) | The car route, then the walk to the address | [Parking search](07-parking-search.md#routes) |
| [OpenStreetMap import](assets/diagrams/osm-import.svg) | Download, filter, load, swap | [Administration](08-administration.md#import-the-openstreetmap-data) |
| [French texts](assets/diagrams/french-texts.svg) | Where each French text comes from | [Languages](09-languages.md) |
| [Contact form](assets/diagrams/contact-mail.svg) | SMTP, or the fallback file | [Emails](10-email.md) |
| [Deployment pipeline](assets/deploy-pipeline.svg) | What `docker compose up --build` does | [Deployment](11-deployment.md) |

## Files in this folder

| Folder | Content |
|---|---|
| `assets/` | Animated SVGs: the logo, the main banner, `banners/` (one per page) and `diagrams/` (how things work) |
| `media/` | The demo video (`demo.mp4`) and GIF (`demo.gif`) |
| `screenshots/` | Screenshots used by the main README and the [Features](02-features.md) page |

Related: [main README on GitHub](https://github.com/DavidKusmider/Park-O-Top#readme)
