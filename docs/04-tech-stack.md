---
title: Technology stack
date: 2026-12-21
tags: [park-o-top, tech-stack]
aliases: [Tech stack]
---

![Technology stack](assets/banners/04-tech-stack.svg)

# Technology stack

Every library, service and tool, with its version and the reason it is there.

## Server

| Technology | Version | Where | Why |
|---|---|---|---|
| **PHP** | 8.5 | `php:8.5-apache-trixie` image | Language of the pages and endpoints; Argon2id built in; `composer.json` asks for PHP 8.3 or newer |
| **Apache** | 2.4 (Debian 13 "trixie") | same image | Serves the site; `mod_headers` adds the security headers |
| **mysqli** | bundled with PHP | `docker-php-ext-install mysqli` | Prepared statements to MySQL |
| **cURL** | bundled with PHP | `ext-curl` | Calls to Overpass, Nominatim, OpenCage, Wikidata, Mapillary |
| **MySQL** | 9.7 (LTS line) | `mysql:9.7` image | Users, visits, favourites, rate limits, imported OpenStreetMap data (`MULTIPOLYGON` borders, `ST_Contains`) |
| **PHPMailer** | 7.5.0 | Composer, `composer.lock` | Sends the contact form by SMTP |
| **Composer** | 2.9 | `composer:2.9`, build stage only | Installs PHPMailer; not in the final image |

## Browser

| Technology | Version | Why |
|---|---|---|
| **Vanilla JavaScript** | ES2020 | No framework, no build step |
| **Leaflet** | 1.9.4 | Map, markers, route lines (`main` branch) |
| **Google Maps JavaScript API** | weekly | Map and advanced markers (`google-maps` branch) |
| **Chart.js** | 4.6.3 | Statistics, forecast and occupancy charts |
| **Font Awesome Free** | 7.3.1 | Icons |
| **Barlow** and **Barlow Condensed** | woff2, SIL OFL | Text and titles, like road signs |

Leaflet, Chart.js, Font Awesome and the fonts are in `assets/` and served by the site itself: no CDN, which keeps the [Content-Security-Policy](06-security.md#http-headers) short.

## Data and services

```mermaid
flowchart LR
    subgraph Server["Called by the server (PHP)"]
      OV["Overpass API<br/>4 public servers"]
      NO["Nominatim<br/>addresses, towns, fallback"]
      OC["OpenCage<br/>address of a car park"]
      WD["Wikidata + Wikimedia Commons<br/>photos"]
      MA["Mapillary<br/>street photos (optional)"]
      GF["Geofabrik<br/>regional extracts (import)"]
    end
    subgraph Browser["Called by the browser"]
      CA["CARTO basemaps<br/>map tiles"]
      OS["OSRM demo server<br/>car routes"]
      FO["FOSSGIS router<br/>walking routes"]
      UW["upload.wikimedia.org<br/>photo files"]
    end
```

| Service | Key | Limits to know |
|---|---|---|
| [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API) | none | Shared servers, often busy (429, 504): hence the cache, the server rotation and the local import |
| [Nominatim](https://nominatim.org/) | none | 1 request per second: the server waits between calls |
| [OpenCage](https://opencagedata.com/) | `OPENCAGE_API_KEY` | Free plan: 2,500 requests a day; answers are cached 30 days |
| [CARTO basemaps](https://carto.com/basemaps/) | `CARTO_API_KEY` | Without a key the tiles carry a watermark |
| [OSRM demo server](https://project-osrm.org/) | none | For light use only |
| [FOSSGIS routing](https://routing.openstreetmap.de/) | none | Walking routes |
| [Mapillary](https://www.mapillary.com/developer) | `MAPILLARY_TOKEN` | Optional |
| [Geofabrik](https://download.geofabrik.de/) | none | Daily extracts, used by `osm-import` |

## Tools

| Tool | Version | Why |
|---|---|---|
| **Docker** and **Docker Compose** | Compose v2 | Build and run everything with one command |
| **osmium-tool** | Ubuntu 24.04 package | Keeps only the useful OpenStreetMap tags and converts them to GeoJSON |
| **Ubuntu** | 24.04 | Base of the `osm-import` image |
| **Playwright** | Chromium | Records the demo and the screenshots ([Testing](13-testing.md)) |
| **ffmpeg** | any recent | Turns the demo video into MP4 and GIF |

## Why these choices

- **PHP without a framework**: the original school project was plain PHP; keeping it makes the code easy to follow, and modern PHP (8.5) gives typed functions, `match`, Argon2id and good performance.
- **MySQL instead of a spatial database**: MySQL 9 has enough GIS (`MULTIPOLYGON`, `ST_Contains`) for region borders, and a simple distance formula is enough for car parks within 10 km.
- **OpenStreetMap**: free, open data with capacity, prices, payment and opening hours for many car parks. Google has no capacity data.
- **Local libraries**: no third-party script runs on the page except the map provider, which is good for privacy and for the CSP.

Related: [Architecture](03-architecture.md) · [Deployment](11-deployment.md) · [Configuration](12-configuration.md)
