# PARK'O TOP

## About

A web app that searches for nearby parking lots (in France) and stores the user history to show him his expenses and other statistics.

## Dependencies

- Docker
- Docker Compose

Please note that this project needs an Internet connection (maps, routes, parking data).

## Stack

| Part | Version | Why |
| --- | --- | --- |
| PHP + Apache | 8.5 (`php:8.5-apache-trixie`, Debian 13) | Supported until the end of 2029, Argon2id and OPcache built in |
| MySQL | 9.7 LTS (`mysql:9.7`) | Long-term support release: no surprise major upgrade |
| Composer | 2.9 (build only) | Installs PHPMailer 7, kept outside the web root |
| OSM import tool | `ubuntu:24.04` with `osmium-tool` and `php-cli` (on demand only) | Loads Geofabrik extracts into MySQL |
| Front-end | Vanilla JS, Chart.js 4, Font Awesome, Google Maps JavaScript API | Chart.js and Font Awesome are served by the site itself; Google Maps is loaded from Google |

### How the image is built

The `Dockerfile` has three stages:

1. **vendor** (`composer:2.9`): installs the PHP packages from `composer.lock`. This layer is cached and only rebuilt when `composer.json` or `composer.lock` change.
2. **app** (`php:8.5-apache-trixie`): adds the `mysqli` extension, the production `php.ini`, the Apache security settings (`docker/`), copies the packages to `/var/www/vendor` and the site to `/var/www/html`. Composer itself is not in the final image.
3. **osm-import** (`ubuntu:24.04`): the optional tool that imports OpenStreetMap data (see [Local parking data](#local-parking-data-recommended)). It is only built when you run it.

`.dockerignore` keeps `.git`, `.env`, `docs/`, the Markdown files and the database dump out of the image.

### How the containers run

- `db` (MySQL) stores its data in the `db-data` volume. It creates the tables and the demo account from `data/init.sql` on its first start only. Its health check pings MySQL over TCP, which only answers once the first-start setup is finished.
- `app` starts only when `db` is healthy (`depends_on: condition: service_healthy`). It keeps its cache and the contact messages in the `app-storage` volume. Its health check calls `/health.php`.
- `osm-import` is in the `tools` profile: `docker compose up` doesn't start it. It runs once, then stops.
- `app` and `db` restart automatically (`restart: unless-stopped`) and read their settings from `.env`.
- Database updates (new tables or columns) are applied by the app itself on the first database access, so an existing database is never lost.

## Installation

### Configuration (.env)

All keys and passwords are read from environment variables. Nothing secret is stored in the code.

1. Copy the example file: `cp .env.example .env` (`.env` is ignored by git).
2. Fill in the values:
   - `OPENCAGE_API_KEY`: OpenCage Geocoding key, from https://opencagedata.com/dashboard (used by the server only).
   - `SMTP_*` and `CONTACT_RECIPIENT`: optional, to receive the contact form by email (Gmail app password: https://myaccount.google.com/apppasswords).
   - `MYSQL_*`: database passwords of your choice.
   - `GOOGLE_MAPS_API_KEY`: Google Maps Platform key, from https://console.cloud.google.com/google/maps-apis/credentials. Enable the "Maps JavaScript API" and the "Routes API". The key is visible in the browser, so restrict it to your websites (HTTP referrers) and to these two APIs.
   - `GOOGLE_MAPS_MAP_ID`: optional Map ID (Map Management in the console). Default: `DEMO_MAP_ID`.
   - `SEARCH_COUNTRIES`: countries where address and town searches look, as ISO codes separated by commas (`fr` by default, e.g. `fr,be,ch,de`). Leave it empty (`SEARCH_COUNTRIES=`) to search the whole world.
   - `MAPILLARY_TOKEN`: optional, free token from https://www.mapillary.com/dashboard/developers. It adds street-level photos to parkings that have no photo in OpenStreetMap.

The map is Google Maps. The parkings still come from OpenStreetMap (Google has no capacity data), through a server-side cache. Routes come from the Google Routes API; if it is not enabled, the public OSRM demo server takes over.

Parkings come from the public Overpass servers, through a cache on the server. When they are all busy, the server uses Nominatim instead (same OpenStreetMap data). The free-slot estimate then uses the size of the town and is shown with "≈".

Demo account (created on the first start of the database): `demo@parkotop.fr` / `Demo1234!`

### How to install Docker & Docker Compose

#### Linux

Depending on your distribution:
- Red Hat & derivatives: `sudo yum install docker `
- Debian & derivatives: `sudo apt install docker.io`
- From the installation script: `curl −s https://get.docker.com/ | sudo sh`

Then:
- Install the Docker Compose plugin: `sudo apt install docker-compose-plugin`

#### Windows

- Download & install: https://docs.docker.com/desktop/install/windows-install/
- Run `wsl --update`

### How to build and start

```bash
cp .env.example .env    # then fill in the values
docker compose up -d --build
```

The first start takes about a minute: the site opens once `docker compose ps` shows both containers as `healthy`.

### Development mode

To see code changes without rebuilding, add `compose.dev.yml` (it mounts this folder into the container):

```bash
docker compose -f docker-compose.yml -f compose.dev.yml up -d --build
```

### Local parking data (recommended)

By default, parking searches use the public Overpass servers. They are often overloaded (errors 429, 503, 504). The site then falls back to Nominatim, with fewer results. To avoid this, import the OpenStreetMap data of your region into the database, as the Overpass documentation suggests:

```bash
docker compose --profile tools run --rm osm-import
```

- It downloads the regions in `OSM_REGIONS` (`.env`) from [Geofabrik](https://download.geofabrik.de/). The default is Île-de-France (about 300 MB).
- `osmium` keeps only parkings and the places used for the free-slot estimate. The result goes into the `OsmFeatures` and `OsmAreas` tables.
- Inside an imported region, searches are answered by MySQL in a few milliseconds. Outside, the site uses Overpass as before.
- Run the same command again to refresh the data (for example once a month). An unchanged file is not downloaded again. The site keeps the old data until the new import is complete.
- Downloads are kept in `data/osm/` (gitignored). Delete them to free space.

#### Choosing the regions

`OSM_REGIONS` takes Geofabrik paths, separated by commas. Find the path of a region on https://download.geofabrik.de/ (it is the end of the URL, without `-latest.osm.pbf`).

| You want | `OSM_REGIONS` | Download (approx.) |
|---|---|---|
| Paris area (default) | `europe/france/ile-de-france` | 300 MB |
| Two French regions | `europe/france/ile-de-france,europe/france/hauts-de-france` | 600 MB |
| All of France | `europe/france` | 4.5 GB |
| Benelux | `europe/belgium,europe/netherlands,europe/luxembourg` | 2 GB |
| France and its neighbours | `europe/france,europe/belgium,europe/switzerland,europe/germany,europe/italy,europe/spain` | 15 GB |

Sizes change over time; check them on Geofabrik first. All of Europe (`europe`, about 31 GB, many hours and lots of RAM and disk) works but is rarely worth it: import the countries your users need instead. Also set `SEARCH_COUNTRIES` to the same countries (e.g. `fr,be,nl,lu`) so that address searches find places there.

- Each region is stored with its real border (the Geofabrik `.poly` file), not just a rectangle. A search near a border, but outside the region, still goes to Overpass.
- A parking shared by two neighbouring regions is stored once.
- With your own file (`OSM_FILE=/data/my-region.osm.pbf`), put `my-region.poly` next to it to use its border. Without it, the rectangle of the data is used.
- After upgrading from an earlier version, run the import again: it adds the border column.

#### What users see

- On the start screen, the map lists the imported regions ("Recherche instantanée"). A click on a region moves the map there.
- Anywhere else in the world, the search still works through the public servers, only slower.
- After moving the map, the "Rechercher dans cette zone" button searches the visible area.

### How to stop

```bash
docker compose down        # keeps the data
docker compose down -v     # also deletes the database and the cache
```

### Upgrading from an older version

Older versions used `image: mysql` without a version and an unnamed volume. If the site says that the MySQL user or password doesn't match, or that MySQL doesn't answer, start from a fresh database:

```bash
docker compose down -v --remove-orphans
docker compose up -d --build
```

To see why MySQL doesn't start: `docker compose logs db`.

#### If you get an error:

- Check if you can execute `docker ps` without sudo. If not then do the following:
	1. `sudo groupadd docker`
	2. `sudo gpasswd -a $USER docker`
	3. `sudo service docker restart`
	4. `sudo chown $USER /var/run/docker.sock`
	5. If docker compose still doesn't work then try restarting your computer
- If port 8000 is already used, change `APP_PORT` in `.env` and run `docker compose up -d` again.

## Security

- Passwords are hashed with Argon2id. Older bcrypt hashes are upgraded at the next login.
- New passwords need 8 characters or more, with at least one letter and one digit.
- Every form and every POST request carries a CSRF token tied to the session.
- Limits: 5 failed logins per account (20 per address) in 15 minutes, 5 sign-ups and 5 contact messages per address per hour, and limits on address and parking lookups.
- Session cookie: HttpOnly, SameSite=Lax, Secure over HTTPS. Sessions end after 2 hours without activity.
- Headers: Content-Security-Policy with a nonce (no inline event handlers), nosniff, frame denied, referrer and permissions policies, HSTS over HTTPS. Apache and PHP versions are hidden.
- Apache never serves `.env`, `.git`, `data/`, `docker/`, the Docker and Markdown files, or the PHP files that are only included.
- Every query uses prepared statements, and every endpoint checks that the data belongs to the logged-in user.

Behind a reverse proxy that handles HTTPS, set `TRUST_PROXY=1` in `.env`.

## Execution

### To open the website

Go to http://localhost:8000/ in your web browser

### Map features

- **Search**: around you, around an address, in a town (`Zone` filter), or in the visible area. After an address search, distances and the "closest first" order are measured from the address, not from your position.
- **Filters**: radius and number of results trigger a new search. Price, payment, type (underground, multi-storey, surface), size, "open now", disabled spaces and charging points filter the results at once. They are saved in the browser.
- **Notifications**: each search, location request, route and error shows a short message with what happened, and a button to retry or widen the search when nothing is found.
- **Parking details**: a bar chart of the estimated occupancy hour by hour, facts from OpenStreetMap (type, max height, operator, website…), links to open the parking in Google Maps, Waze, Apple Maps or OpenStreetMap, and a share button.
- **Routes**: up to two car routes with arrival times, an "avoid tolls" option, the walk from the parking to the address, and clickable steps that show each turn on the map.

The occupancy chart is an **estimate**. It comes from the places around the parking (shops, offices, schools…), the hour and the day, not from live sensors.

### Parking photos

OpenStreetMap stores few photos. The site looks, in order, for:

1. a Wikimedia Commons file (`wikimedia_commons` or `image` tag);
2. the image of the Wikidata item (`wikidata` tag);
3. a Mapillary street-level photo within 40 m (only with `MAPILLARY_TOKEN`).

Most parkings have none of these, so most have no photo. You can add a photo yourself on OpenStreetMap and Wikimedia Commons.

### To edit the database (admin)

```bash
docker compose exec db mysql -u root -p usersdata
```

Enter the `MYSQL_ROOT_PASSWORD` of `.env`, then type your SQL queries.

## Authors

- Romain Barré
- Yann Etrillard
- David Kusmider
- Robin Meneust
- Baptiste Ruellan
