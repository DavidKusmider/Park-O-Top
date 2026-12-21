---
title: Configuration
date: 2026-12-21
tags: [park-o-top, configuration]
aliases: [Environment variables, .env]
---

![Configuration](assets/banners/12-configuration.svg)

# Configuration

All settings come from **environment variables**. Docker Compose reads them from `.env` (`env_file`) and passes them to the containers; PHP reads them with `env()` in `PHP/config.php`.

```bash
cp .env.example .env
```

`.env` is ignored by git and by the Docker build: keys never reach GitHub or the image. `.env.example` lists every variable with a comment.

## Variables

### Database

| Variable | Default | Notes |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | *required* | Compose stops with an error if it is missing |
| `MYSQL_DATABASE` | `usersdata` | |
| `MYSQL_USER` | *required* | The account the site uses |
| `MYSQL_PASSWORD` | *required* | |
| `DB_HOST` | `db` | Compose sets it to the `db` service |

> [!IMPORTANT]
> MySQL uses these values **only when it creates the database** (first start). Changing them later gives "the MySQL user or password doesn't match": see [Troubleshooting](14-troubleshooting.md#the-mysql-user-or-password-does-not-match).

### Map and data

| Variable | Default | Used by | Notes |
|---|---|---|---|
| `CARTO_API_KEY` | empty | Browser (`head.php`) | Map tiles. Visible in the page: restrict it to your domain. Empty: tiles with a watermark. [Get a key](https://carto.com/basemaps/apikey/) |
| `OPENCAGE_API_KEY` | empty | Server (`geocode.php`) | Address of a car park. Empty: no address in the details. [Dashboard](https://opencagedata.com/dashboard) |
| `SEARCH_COUNTRIES` | `fr` | Server | ISO codes for address and town searches, for example `fr,be,ch`. Set but empty (`SEARCH_COUNTRIES=`): the whole world |
| `MAPILLARY_TOKEN` | empty | Server | Street photos within 40 m. [Developer dashboard](https://www.mapillary.com/dashboard/developers) |
| `OVERPASS_SERVERS` | 4 public servers | Server | Comma-separated Overpass URLs, tried in order |
| `NOMINATIM_URL` | `https://nominatim.openstreetmap.org` | Server | For a self-hosted Nominatim |
| `OSM_REGIONS` | `europe/france/ile-de-france` | `osm-import` | Geofabrik paths, see [Administration](08-administration.md#choose-the-regions) |
| `OSM_FILE` | empty | `osm-import` | A `.osm.pbf` already in `data/osm/`, as `/data/name.osm.pbf` |

On the `google-maps` branch, `CARTO_API_KEY` is replaced by:

| Variable | Notes |
|---|---|
| `GOOGLE_MAPS_API_KEY` | Enable the **Maps JavaScript API** and the **Routes API**; restrict the key to your websites and to these two APIs. Without it, the page explains that the map is not available and the list still works |
| `GOOGLE_MAPS_MAP_ID` | Optional Map ID (needed for advanced markers). Default `DEMO_MAP_ID` |

### Contact form

| Variable | Default | Notes |
|---|---|---|
| `SMTP_HOST` | `smtp.gmail.com` | |
| `SMTP_PORT` | `465` | 465 = SMTPS, other ports = STARTTLS |
| `SMTP_USER`, `SMTP_PASSWORD` | empty | For Gmail, an app password |
| `SMTP_FROM` | `SMTP_USER` | Sender address |
| `CONTACT_RECIPIENT` | empty | Who receives the messages; empty = messages go to the file below |
| `CONTACT_FALLBACK_FILE` | `/var/www/storage/contact-messages.json` | Where messages are kept without SMTP |

### Server

| Variable | Default | Notes |
|---|---|---|
| `APP_PORT` | `8000` | Port on your machine |
| `TRUST_PROXY` | `0` | `1` behind a reverse proxy that ends HTTPS: reads `X-Forwarded-Proto` |
| `STORAGE_DIR` | `/var/www/storage` | Cache and schema version (not in `.env.example`; change only with the volume) |

## Which keys do I need?

```mermaid
flowchart TB
    S(["Start"]) --> M{"MySQL passwords set?"}
    M -->|no| X["Compose refuses to start"]
    M -->|yes| R["The site works:<br/>search, estimates, routes,<br/>accounts, statistics"]
    R --> C["+ CARTO_API_KEY<br/>map without watermark"]
    R --> O["+ OPENCAGE_API_KEY<br/>address of each car park"]
    R --> P["+ MAPILLARY_TOKEN<br/>more photos"]
    R --> E["+ SMTP_* and CONTACT_RECIPIENT<br/>contact form by email"]
    R --> I["+ osm-import<br/>fast, reliable searches"]
```

## Values in the code

These are constants, not variables. Change them in the code if needed.

| Setting | Value | Where |
|---|---|---|
| Session idle limit | 2 hours | `SESSION_IDLE_SECONDS`, `config.php` |
| Log-in window | 15 minutes | `LOGIN_WINDOW`, `connectionCheck.php` |
| Overpass time budget | 20 s for all servers | `OVERPASS_BUDGET`, `overpass.php` |
| Skip a failing server | 2 minutes | `SERVER_PAUSE`, `overpass.php` |
| Activity radius | 500 m | `overpass.php`, `getParkingData.js` |
| Timer warning | 10 minutes before the end | `WARN_BEFORE`, `timer.js` |

### Cache durations

| Answer | Kept | Constant |
|---|---|---|
| Car parks (Overpass) | 6 hours | `PARKINGS_TTL` |
| Car parks (Nominatim fallback) | 1 hour | `NOMINATIM_PARKINGS_TTL` |
| Places within 500 m | 7 days | `ACTIVITY_TTL` |
| Typed address | 7 days | `ADDRESS_TTL` |
| Town population | 30 days | `POPULATION_TTL` |
| Address of a car park (OpenCage) | 30 days | `geocode.php` |
| Photo | 24 hours | `PHOTO_TTL` (Mapillary links expire) |

## PHP and Apache

| File | Content |
|---|---|
| `docker/php-security.ini` | `expose_php = Off`, `display_errors = Off`, errors to the container log, strict HttpOnly sessions |
| `docker/apache-security.conf` | Security headers, hidden versions, blocked paths, no directory listing |

Related: [Deployment](11-deployment.md) · [Security](06-security.md) · [Emails](10-email.md) · [Technology stack](04-tech-stack.md)
