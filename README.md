<div align="center">

<img src="docs/assets/logo.svg" alt="Park'O Top logo" width="110">

# Park'O Top

**Find a parking spot, see how full it should be, and drive there.**
Search around you or around an address, filter the parkings, plan the car and walking route, and keep track of your parking expenses.

![PHP](https://img.shields.io/badge/PHP-8.5-777BB4?style=for-the-badge&logo=php&logoColor=white)
![Apache](https://img.shields.io/badge/Apache-2.4-D22128?style=for-the-badge&logo=apache&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-9.7_LTS-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Google Maps](https://img.shields.io/badge/Google_Maps-JS_API-4285F4?style=for-the-badge&logo=googlemaps&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4.6-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)
![OpenStreetMap](https://img.shields.io/badge/OpenStreetMap-data-7EBC6F?style=for-the-badge&logo=openstreetmap&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)

[Demo](#-demo) · [Features](#-features) · [Screenshots](#-screenshots) · [Quick start](#-quick-start) · [Parking data](#%EF%B8%8F-parking-data) · [Tech stack](#-tech-stack) · [Configuration](#%EF%B8%8F-configuration) · [Security](#-security) · [Docs](#-documentation)

<br>

<img src="docs/screenshots/search.jpg" alt="Park'O Top: parkings around Châtelet, sorted from the address" width="900">

</div>

---

## 🎬 Demo

<div align="center">

<img src="docs/media/demo.gif" alt="Demo: address search, filters, parking details, route, dark mode, history, statistics and team page" width="820">

<sub>Shown at 2× speed · <a href="docs/media/demo.mp4"><b>watch the full-speed video (MP4, 56 s)</b></a></sub>

</div>

The demo follows a normal visit:

1. Search an address: the parkings are sorted from the address, and a notification says how many were found.
2. Open the filters and keep only underground parkings.
3. Open a parking: photo, opening badges, estimated free spaces and the hour-by-hour occupancy chart.
4. Plan the route: car, then walk to the address, with arrival times and clickable steps.
5. Switch to dark mode.
6. Log in, then look at the history and the statistics.
7. Meet the team.

> [!NOTE]
> This is the **Google Maps** version. The demo and the screenshots were recorded with the OpenStreetMap version (`main` branch), in a sandbox with no access to the map tiles, the routing servers or Wikimedia: the map background, the routes and the parking photo are stand-ins. The panels and pages are the same here. Record the demo again on your machine with your Google key using [`tools/demo/record-demo.js`](tools/demo/record-demo.js).

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🗺️ Find a parking
- Search **around you**, around an **address**, in a **town**, or in the **visible area** of the map
- Results **sorted from the searched address** (or from you), with both distances
- **Filters**: radius, number of results, price, payment, type (underground, multi-storey, surface), size, open now, disabled spaces, charging points
- **Estimated free spaces** and an **hour-by-hour occupancy chart**
- Facts from OpenStreetMap: opening hours, max height, operator, website…
- **Photos** from Wikimedia Commons, Wikidata or Mapillary, when they exist
- **Notifications** for every search, route and error, with "retry" and "search wider" buttons

### 🧭 Go there
- Up to **two car routes** from the Google Routes API, with arrival times and an **avoid tolls** option
- The **walk** from the parking to the address
- Clickable steps that show each turn on the map
- Open the parking in **Google Maps, Waze, Apple Maps** or OpenStreetMap, or **share** it
- **Parking timer** that reminds you before your ticket ends

</td>
<td width="50%" valign="top">

### 📒 Your parkings
- Account, profile and **favourite parkings**
- **History** of your visits: add, edit, delete, **CSV export**
- Monthly **budget** with a progress bar
- **Statistics**: expenses and visits per month, compared with last year, cumulative expenses, busiest weekday, top parkings, free vs paid
- **Expense forecast** for the coming months

### 🔐 Security
- Passwords hashed with **Argon2id**
- **CSRF token** on every form and POST request
- Login, sign-up and lookup **rate limits**
- **Content-Security-Policy** with a nonce, HttpOnly + SameSite session cookie
- Prepared statements everywhere, keys only in `.env`

### 🎨 Design
- **Light and dark** themes, responsive bottom sheet on phones
- Animated logo, road-sign style buttons, a few easter eggs 🥚

</td>
</tr>
</table>

## 📸 Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/filters.jpg" alt="Filters"><p align="center"><b>Filters</b>: the list updates at once</p></td>
<td width="50%"><img src="docs/screenshots/details.jpg" alt="Parking details"><p align="center"><b>Parking details</b>: photo and badges</p></td>
</tr>
<tr>
<td><img src="docs/screenshots/occupancy.jpg" alt="Occupancy chart"><p align="center"><b>Estimated occupancy</b>, hour by hour</p></td>
<td><img src="docs/screenshots/route.jpg" alt="Route"><p align="center"><b>Route</b>: car + walk, arrival times</p></td>
</tr>
<tr>
<td><img src="docs/screenshots/dark.jpg" alt="Dark mode"><p align="center"><b>Dark mode</b></p></td>
<td><img src="docs/screenshots/history.jpg" alt="History"><p align="center"><b>History</b> and budget</p></td>
</tr>
<tr>
<td><img src="docs/screenshots/statistics.jpg" alt="Statistics"><p align="center"><b>Statistics</b>: key figures and monthly charts</p></td>
<td><img src="docs/screenshots/statistics-details.jpg" alt="Detailed statistics"><p align="center"><b>Detailed charts</b></p></td>
</tr>
<tr>
<td><img src="docs/screenshots/login.jpg" alt="Log in"><p align="center"><b>Log in / sign up</b></p></td>
<td><img src="docs/screenshots/team.jpg" alt="Team"><p align="center"><b>The team</b></p></td>
</tr>
</table>

<div align="center">
<img src="docs/screenshots/mobile-results.jpg" alt="Results on a phone" width="260">
&nbsp;&nbsp;&nbsp;
<img src="docs/screenshots/mobile-details.jpg" alt="Parking details on a phone" width="260">
<p><b>Responsive</b>: results and details in a bottom sheet</p>
</div>

## 🚀 Quick start

You only need **[Docker](https://www.docker.com/)** (with Docker Compose). PHP, Apache and MySQL run in containers.

```bash
git clone https://github.com/DavidKusmider/Park-O-Top.git
cd Park-O-Top
cp .env.example .env          # then fill in the keys, see Configuration
docker compose up -d --build
```

Then open **<http://localhost:8000/>**. The first start takes about a minute: wait until `docker compose ps` shows both containers as `healthy`.

| Demo account | |
| --- | --- |
| Email | `demo@parkotop.fr` |
| Password | `Demo1234!` |

> [!TIP]
> Import the parkings of your region once (next section): searches then answer in a few milliseconds instead of depending on busy public servers.

<details>
<summary><b>Useful commands</b></summary>

| Command | What it does |
| --- | --- |
| `docker compose up -d --build` | Build and start everything in the background |
| `docker compose --profile tools run --rm osm-import` | Import or refresh the OpenStreetMap parkings of `OSM_REGIONS` |
| `docker compose logs -f app` | Follow the web server logs |
| `docker compose exec db mysql -u root -p usersdata` | Open the database (password: `MYSQL_ROOT_PASSWORD`) |
| `docker compose -f docker-compose.yml -f compose.dev.yml up -d --build` | Development mode: code changes show without rebuilding |
| `docker compose down` | Stop everything (the database is kept) |
| `docker compose down -v` | Stop and **delete the database and the cache**: the next start loads `data/init.sql` again |

</details>

<details>
<summary><b>If something goes wrong</b></summary>

- **`docker ps` needs sudo** (Linux): `sudo groupadd docker`, `sudo gpasswd -a $USER docker`, then log out and in again.
- **Port 8000 already used**: change `APP_PORT` in `.env`, then `docker compose up -d`.
- **"The MySQL user or password doesn't match"** after upgrading from an old version: `docker compose down -v --remove-orphans`, then `docker compose up -d --build`. To see why MySQL doesn't start: `docker compose logs db`.
- **Searches are slow or fail with 429 / 503 / 504**: the public Overpass servers are busy. Import your region (next section).

</details>

## 🅿️ Parking data

Parkings come from **OpenStreetMap**. The server looks for them in this order:

```mermaid
flowchart LR
    Q["🔎 Search"] --> L{"Inside an<br/>imported region?"}
    L -->|yes| DB[("🐬 MySQL<br/>OsmFeatures")]
    L -->|no| C{"In the<br/>server cache?"}
    C -->|yes| R["📋 Results"]
    C -->|no| O["🌍 Overpass servers<br/>(one after the other)"]
    O -->|all busy| N["🧭 Nominatim<br/>(fewer details)"]
    DB --> R
    O --> R
    N --> R
```

### Import your region

```bash
docker compose --profile tools run --rm osm-import
```

It downloads the regions listed in `OSM_REGIONS` from [Geofabrik](https://download.geofabrik.de/), keeps only the parkings and the places used for the occupancy estimate (with `osmium`), and loads them into MySQL with each region's **real border**. Run it again to refresh the data, for example once a month: the site keeps the old data until the new import is complete.

`OSM_REGIONS` takes Geofabrik paths, separated by commas (the end of the download URL, without `-latest.osm.pbf`):

| You want | `OSM_REGIONS` | Download (approx.) |
|---|---|---|
| Paris area (default) | `europe/france/ile-de-france` | 300 MB |
| Two French regions | `europe/france/ile-de-france,europe/france/hauts-de-france` | 600 MB |
| All of France | `europe/france` | 4.5 GB |
| Benelux | `europe/belgium,europe/netherlands,europe/luxembourg` | 2 GB |
| France and its neighbours | `europe/france,europe/belgium,europe/switzerland,europe/germany,europe/italy,europe/spain` | 15 GB |

> [!WARNING]
> All of Europe (`europe`, about 31 GB) works, but takes hours and a lot of RAM and disk. Import the countries your users need instead. Check the current sizes on Geofabrik first.

Set `SEARCH_COUNTRIES` to the same countries (for example `fr,be,nl,lu`) so that address searches find places there. The imported regions are listed on the start screen; a click moves the map there. Elsewhere, the search still works through the public servers, only slower.

### Occupancy and photos

- The **free spaces** and the **occupancy chart** are **estimates**: they come from the places around the parking (shops, offices, schools, stations…), the hour, the day and the holidays, not from live sensors.
- **Photos**: a Wikimedia Commons file (`wikimedia_commons` or `image` tag), else the image of the Wikidata item (`wikidata` tag), else a Mapillary street photo within 40 m if `MAPILLARY_TOKEN` is set. Most parkings have none of these.

## 🧱 Tech stack

![Animated architecture: browser, Apache and PHP container, MySQL, and the services called from the browser and from the server](docs/assets/diagrams/architecture.svg)

<details>
<summary>Same chart in Mermaid</summary>

```mermaid
flowchart LR
    B["🌐 Browser<br/>PHP pages + CSS + vanilla JS<br/>Google Maps JS API · Chart.js"] -->|HTTP| A
    subgraph A["🐘 Apache + PHP 8.5  (container app)"]
        P["Pages<br/>index, history, graphs…"] --> C["config.php<br/>session · CSRF · CSP"]
        E["JSON endpoints<br/>PHP/*.php"] --> C
        E --> K["File cache<br/>app-storage volume"]
    end
    C -->|mysqli| D[("🐬 MySQL 9.7<br/>(container db)")]
    E -->|server side| X["🌍 Overpass · Nominatim<br/>OpenCage · Wikimedia · Mapillary"]
    B -.->|map| T["🗺️ Google Maps"]
    B -.->|routes| R["🧭 Google Routes API<br/>(OSRM if not enabled) · FOSSGIS"]
```

</details>

| Layer | Technology | Role in the project |
| --- | --- | --- |
| Language | **PHP 8.5** | Pages and JSON endpoints, no framework |
| Server | **Apache 2.4** (`php:8.5-apache-trixie`) | Serves the site, security headers, blocks private files |
| Database | **MySQL 9.7** (LTS) | Users, visits, favourites, imported OpenStreetMap parkings |
| Mail | **PHPMailer 7.5** (Composer) | Contact form by SMTP |
| Front end | HTML, CSS, **vanilla JavaScript** | Map page, filters, notifications, history, statistics |
| Map | **Google Maps JavaScript API** (advanced markers) | Map, markers and routes, light and dark |
| Charts | **Chart.js 4.6** | Statistics, forecast and occupancy charts |
| Icons | **Font Awesome 7** | Served by the site itself, no CDN |
| Parking data | **OpenStreetMap**: Overpass, Nominatim, Geofabrik + osmium | Parkings, places around them, regions |
| Addresses | **OpenCage** | Address of a parking (called by the server) |
| Routes | **Google Routes API**, else the **OSRM** demo server; **FOSSGIS** walking router | Car and walking routes |
| Containers | **Docker** + **Docker Compose** | One command to build and start everything |

> [!NOTE]
> The [`main`](https://github.com/DavidKusmider/Park-O-Top) branch has the same site with an OpenStreetMap map (Leaflet and CARTO tiles) and OSRM routes, with no Google key needed.

### How the build works

```
docker compose up -d --build
│
├─ db            image mysql:9.7
│                first start only: creates the tables and the demo account from data/init.sql
│                data kept in the "db-data" volume
│
├─ app           built from the Dockerfile:
│  │
│  ├─ 1. vendor  composer:2.9 → installs PHPMailer from composer.lock (cached layer)
│  │
│  └─ 2. app     php:8.5-apache-trixie + mysqli, production php.ini, Apache security rules
│                vendor/ goes to /var/www/vendor (outside the web root), the site to /var/www/html
│                starts once MySQL is healthy · cache and contact messages in the "app-storage" volume
│
└─ osm-import    (profile "tools", only when you run it)
                 3. ubuntu:24.04 + osmium-tool + php-cli → downloads, filters and loads the regions
```

Composer is the **package manager** of the PHP side: `composer.json` lists PHPMailer, and `composer.lock` pins the exact version. Composer only runs in the build stage, so it is not in the final image. Chart.js and Font Awesome are copied in `assets/vendor/` and served by the site; Google Maps is loaded from Google.

## ⚙️ Configuration

Copy `.env.example` to `.env` and fill it in. `.env` is ignored by git: keys never go to GitHub.

| Variable | Used for | Default |
| --- | --- | --- |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD` | Database passwords, of your choice | `change-me-…` |
| `MYSQL_DATABASE`, `DB_HOST` | Database name and host | `usersdata`, `db` |
| `OPENCAGE_API_KEY` | Address of a parking ([dashboard](https://opencagedata.com/dashboard)), server only | none |
| `GOOGLE_MAPS_API_KEY` | Map and routes ([Google Cloud console](https://console.cloud.google.com/google/maps-apis/credentials)): enable the Maps JavaScript API and the Routes API. Visible in the browser: restrict it to your websites and to these two APIs | none |
| `GOOGLE_MAPS_MAP_ID` | Map ID from Map Management, optional | `DEMO_MAP_ID` |
| `SEARCH_COUNTRIES` | Countries where addresses and towns are searched, ISO codes. Empty = whole world | `fr` |
| `OSM_REGIONS` | Regions imported by `osm-import` (Geofabrik paths) | `europe/france/ile-de-france` |
| `MAPILLARY_TOKEN` | Street photos of parkings ([developer dashboard](https://www.mapillary.com/dashboard/developers)), optional | none |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Sending the contact form ([Gmail app password](https://myaccount.google.com/apppasswords)), optional | Gmail, port 465 |
| `CONTACT_RECIPIENT` | Address that receives the contact messages | none |
| `CONTACT_FALLBACK_FILE` | Where contact messages are kept when no SMTP is set | `/var/www/storage/contact-messages.json` |
| `APP_PORT` | Port of the site on your machine | `8000` |
| `TRUST_PROXY` | Set to `1` behind a reverse proxy that handles HTTPS | `0` |
| `OVERPASS_SERVERS`, `NOMINATIM_URL` | Other OpenStreetMap servers, optional | public servers |

> [!IMPORTANT]
> If the Routes API is not enabled on your key, routes come from the public **OSRM demo server**, made for light use.

## 🔒 Security

- Passwords are hashed with **Argon2id**; older bcrypt hashes are upgraded at the next login. New passwords need 8 characters or more, with a letter and a digit.
- Every form and every POST request carries a **CSRF token** tied to the session.
- **Rate limits**: 5 failed logins per account from one address (20 for any account) in 15 minutes, 5 sign-ups and 5 contact messages per address per hour, and limits on parking, address and photo lookups.
- Session cookie **HttpOnly, SameSite=Lax**, Secure over HTTPS; sessions end after 2 hours without activity.
- Headers: **Content-Security-Policy** with a nonce (no inline event handlers), nosniff, frame denied, referrer and permissions policies, HSTS over HTTPS. Apache and PHP versions are hidden.
- Apache never serves `.env`, `.git`, `data/`, `docker/`, the Docker and Markdown files, or the PHP files that are only included.
- Every query uses **prepared statements**, and every endpoint checks that the data belongs to the logged-in user.

## 📚 Documentation

The [`docs/`](docs/README.md) folder explains how everything works, with animated diagrams. It reads on GitHub and as an Obsidian vault.

| Page | What you learn |
| --- | --- |
| [Overview](docs/01-overview.md) | What the project is, who uses it, the numbers |
| [Features](docs/02-features.md) | Every feature, page by page, with screenshots |
| [Architecture](docs/03-architecture.md) | Pages, endpoints, scripts, the life of a search |
| [Technology stack](docs/04-tech-stack.md) | Each library, service and tool, and why |
| [Data model](docs/05-data-model.md) | Tables, OpenStreetMap data, schema upgrades |
| [Security](docs/06-security.md) | Passwords, rate limits, CSRF, sessions, headers |
| [Parking search](docs/07-parking-search.md) | Data sources, the free-space estimate, photos, routes |
| [Administration](docs/08-administration.md) | Map import, contact messages, database, cache, logs |
| [Languages](docs/09-languages.md) | Where the French texts come from |
| [Emails](docs/10-email.md) | The contact form and its fallback |
| [Deployment](docs/11-deployment.md) | Docker build, volumes, upgrades, going online |
| [Configuration](docs/12-configuration.md) | Every variable, constant and cache duration |
| [Testing](docs/13-testing.md) | Quick checks, checklist, the demo script |
| [Troubleshooting](docs/14-troubleshooting.md) | Known errors and their fixes |

## 📁 Project structure

```
├── Dockerfile               build: vendor (Composer) → app (Apache + PHP) → osm-import
├── docker-compose.yml       app + db (+ osm-import in the "tools" profile)
├── compose.dev.yml          development mode: mounts the code into the container
├── .env.example             every setting, with explanations
├── data/init.sql            tables and demo account (first start only)
├── docker/                  Apache and PHP security settings, OpenStreetMap import (osm/)
├── *.php                    pages: index (map), history, fullHistory, userGraphs, predictExpenses,
│                            profile, addToHistory, form (contact), aboutUs, registerLogin…
├── PHP/                     config (session, CSRF, CSP), JSON endpoints, logo
│   ├── overpass.php         parkings, addresses, regions, photos (with cache and fallbacks)
│   ├── geocode.php          address of a parking (OpenCage)
│   └── …                    visits, favourites, account, export, sign-in, sign-up
├── JS/                      map.js, explore.js (filters, details), getParkingData.js (estimates),
│                            charts, history, timer, theme, security (CSRF), easter eggs
├── assets/                  CSS, images, vendor libraries (Chart.js, Font Awesome)
├── tools/demo/              Playwright script that records the demo and the screenshots
└── docs/                    technical documentation (GitHub and Obsidian), screenshots, demo, animated diagrams
```

## 👥 Authors

<table>
<tr>
<td align="center"><img src="assets/img/team/david-kusmider.jpg" width="80" alt="David Kusmider"><br><b>David Kusmider</b></td>
<td align="center"><b>Romain Barré</b></td>
<td align="center"><b>Yann Etrillard</b></td>
<td align="center"><b>Robin Meneust</b></td>
<td align="center"><b>Baptiste Ruellan</b></td>
</tr>
</table>

<div align="center">
<br>
<sub>School project at CY Tech Cergy · PHP · OpenStreetMap</sub>
</div>
