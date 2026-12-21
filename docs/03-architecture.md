---
title: Architecture
date: 2026-12-21
tags: [park-o-top, architecture]
---

![Architecture](assets/banners/03-architecture.svg)

# Architecture

Park'O Top is a **server-rendered PHP site** with no framework.
Each page is a PHP file that builds the HTML.
The page then calls small JSON endpoints in `PHP/` with `fetch()` to search, save and draw charts without reloading.

![Animated path of one request: browser, Apache, config.php, endpoint, cache or database, JSON](assets/request-flow.svg)

## Layers

![Animated layers: browser, Apache and PHP container, MySQL, file cache, and the outside services](assets/diagrams/architecture.svg)

The same layers in Mermaid:

```mermaid
flowchart TB
    subgraph Browser
      HTML["HTML pages<br/>index · history · userGraphs…"]
      JS["Vanilla JS<br/>map.js · explore.js · getParkingData.js · charts.js…"]
      LIB["Leaflet · Chart.js · Font Awesome<br/>(assets/vendor)"]
    end
    subgraph App["Container app: Apache 2.4 + PHP 8.5"]
      direction TB
      AP["Apache<br/>security headers · blocked paths · 404 page"]
      CFG["PHP/config.php<br/>session · CSP nonce · CSRF · db() · throttle · cache"]
      PG["Pages (*.php)<br/>head.php · Header.php · Footer.php"]
      API["Endpoints (PHP/*.php)<br/>JSON · forms · CSV"]
      CACHE["File cache<br/>/var/www/storage/cache"]
    end
    DB[("MySQL 9.7<br/>container db")]
    EXT[("Overpass · Nominatim · OpenCage<br/>Wikidata · Wikimedia · Mapillary")]
    TILES[("CARTO tiles · OSRM · FOSSGIS")]
    HTML --> AP
    JS -- "fetch + X-CSRF-Token" --> AP
    AP --> PG --> CFG
    AP --> API --> CFG
    CFG --> DB
    API --> CACHE
    API -- "HTTPS, from the server" --> EXT
    JS -. "from the browser" .-> TILES
    classDef ext fill:#3d1b5c,color:#f2f4f8,stroke:#a777e3
    class EXT,TILES ext
```

## Folders

| Folder / file | Role |
|---|---|
| `*.php` (root) | The pages. Each starts with `require 'PHP/config.php'` and includes `head.php`, `Header.php` and `Footer.php` |
| `PHP/config.php` | Shared code: settings from the environment, session, security headers, CSRF, database connection and schema upgrade, rate limits, file cache |
| `PHP/*.php` | Endpoints: JSON APIs, form handlers, the CSV export |
| `JS/` | One script per page or feature (below) |
| `assets/` | CSS (`theme.css` design tokens, `app.css` components), fonts, images, vendor libraries |
| `data/` | `init.sql` (first start) and `migrations/` (upgrades of older databases) |
| `docker/` | Apache and PHP settings, the OpenStreetMap import tool (`osm/`) |
| `tools/demo/` | Playwright script that records the demo and the screenshots |

## Endpoints

| File | Method | Login | Answer | Used by |
|---|---|---|---|---|
| `overpass.php?type=parkings` | GET | no | Car parks around a point or in a town | Search |
| `overpass.php?type=activity` | GET | no | Number of shops, offices… within 500 m | Occupancy estimate |
| `overpass.php?type=address` | GET | no | Position of a typed address | Address search |
| `overpass.php?type=population` | GET | no | Population of the town | Occupancy estimate |
| `overpass.php?type=coverage` | GET | no | Imported regions and search countries | Start screen |
| `overpass.php?type=photo` | GET | no | Photo URL and credit, or `null` | Details |
| `geocode.php` | GET | no | Address of a position (OpenCage) | Details, add a visit |
| `setCurrentParkingSession.php` | POST | no | Keeps the chosen car park in the session | *Ajouter à mon historique* |
| `getCurrentParkingSession.php` | GET | no | The car park kept above | `addToHistory.php` |
| `addVisit.php` | POST | yes | Saves a visit (creates the address and car park if needed) | Add a visit |
| `visit.php` | POST | yes | `action=update` or `delete` of one visit | All visits |
| `favorites.php` | GET, POST | yes | The list; `action=add` / `remove` | Star button, history |
| `queryMysqliReadOnly.php?data=…` | GET | yes | Statistics of the user (12 kinds) | History, statistics, forecast |
| `exportVisits.php` | GET | yes | CSV file | *Exporter en CSV* (all visits), *Mes visites (CSV)* (account) |
| `account.php` | POST | yes | `action=profile`, `password`, `budget`, `delete` | Account page |
| `theme.php` | GET, POST | no | `dark` or `light`, kept in the session | Theme toggle |
| `connectionCheck.php`, `registrationCheck.php`, `signOut.php`, `formCheck.php` | POST | — | Form handlers, then a redirect | Log in, sign up, log out, contact |

`health.php` answers `ok` without a session or a database: Docker uses it for the health check.

## The life of a search

![Animated search: address, rate limit, MySQL inside an imported region, else the cache and the Overpass servers](assets/diagrams/search-sequence.svg)

The same steps in Mermaid:

```mermaid
sequenceDiagram
    autonumber
    participant B as Browser (map.js)
    participant O as PHP/overpass.php
    participant DB as MySQL (OsmFeatures)
    participant C as File cache
    participant P as Overpass servers
    B->>O: GET ?type=address&q=Châtelet, Paris
    O-->>B: {lat, lng, label}
    B->>O: GET ?type=parkings&lat=…&lng=…&radius=1000&max=10
    O->>O: rate limit (60 per 10 min per address)
    alt position inside an imported region
        O->>DB: car parks by distance
        DB-->>O: rows
    else not imported
        O->>C: same query in the last 6 h?
        C-->>O: miss
        O->>P: query, one server after the other (20 s in total)
        P-->>O: elements
        O->>C: keep the answer
    end
    O-->>B: {elements, source}
    B->>B: sort, filter, estimate, draw markers
```

## Front-end scripts

| Script | Role |
|---|---|
| `map.js` | The search page: map, markers, searches, notifications, routes, favourites, "search this area", regions |
| `explore.js` | Filters, the details panel, the occupancy chart, links and sharing |
| `getParkingData.js` | Turns OpenStreetMap elements into car parks (name, capacity, price, payment) and estimates the occupancy |
| `charts.js` | Shared Chart.js look (colours, fonts, euro format) for both themes |
| `userGraphs.js`, `predictExpenses.js`, `userProfile.js`, `fullHistory.js`, `addToHistory.js` | One per member page |
| `security.js` | Adds the CSRF token to every POST, PUT, PATCH or DELETE `fetch()` to the site |
| `theme.js` | Theme toggle and toasts (`showToast`), on every page |
| `global.js`, `index.js` | Small form helpers, and the setup of the search form |
| `timer.js` | The parking timer, on every page |
| `easter.js` | Easter eggs |

## Design choices

- **No framework, no build step.** The code stays readable for a school project, and the Docker image only needs PHP and Apache.
- **External services are called by the server** when they need a key (OpenCage, Mapillary) or are slow (Overpass, Nominatim). The server adds a cache, rate limits and fallbacks; the browser only sees `/PHP/...`.
- **The estimate runs in the browser.** The server sends counts of nearby places; `getParkingData.js` computes the hourly occupancy, so no server work is needed per hour or per filter.
- **One database connection per request**, opened only when needed (`db()`), and the schema is checked once and remembered in `/var/www/storage/schema-version`.

Related: [Technology stack](04-tech-stack.md) · [Data model](05-data-model.md) · [Security](06-security.md) · [Parking search](07-parking-search.md)
