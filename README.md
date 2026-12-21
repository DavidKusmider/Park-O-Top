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

A whole country works too (`OSM_REGIONS=europe/france`, about 4.5 GB to download and a few GB of RAM for the conversion). Several regions are separated by commas.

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
