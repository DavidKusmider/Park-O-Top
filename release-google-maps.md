**Google Maps version** of Park'O Top, from the [`google-maps`](https://github.com/DavidKusmider/Park-O-Top/tree/google-maps) branch. Same features as [`v2.0.0`](https://github.com/DavidKusmider/Park-O-Top/releases/tag/v2.0.0), with the Google map (advanced markers) and the Google Routes API. If the Routes API is not enabled for your key, OSRM computes the car route instead.

Use this version if you already have a Google Cloud project. Otherwise take `v2.0.0` (recommended): it needs no Google account.

## What is new

- **Map search**: car parks around an address or your position, sorted by distance from where you are, with filters (distance, price, free, covered, disabled spaces, EV charging) and a "search here" button.
- **Free spaces and occupancy**: an estimate for each car park and an hourly chart, from the places around it, the hour, the day and the holidays.
- **Routes**: the car route to the car park, then the walk to your address.
- **Your history**: favourites, visits you can edit or delete, a budget, CSV export, a parking timer, and a statistics page with new charts.
- **Local OpenStreetMap data**: import one or more regions (a country or all of Europe) from Geofabrik with `docker compose --profile tools run --rm osm-import`. Searches inside them no longer depend on Overpass.
- **New design**: light and dark themes, notifications, mobile layout, new About page and a few easter eggs.
- **Security**: Argon2id passwords, CSRF tokens, Content Security Policy with a nonce, log-in and search rate limits, prepared statements, private files blocked by Apache.
- **Deployment**: one `docker compose up -d --build` (PHP 8.5, Apache 2.4, MySQL 9.7), health check, keys in `.env` only.
- **Documentation**: 14 pages in [`docs/`](https://github.com/DavidKusmider/Park-O-Top/blob/v2.0.0-google-maps/docs/README.md), readable on GitHub and in Obsidian, with animated diagrams.

## Run it

```bash
cp .env.example .env    # then add your keys
docker compose up -d --build
```

Open http://localhost:8000. Demo account: `demo@parkotop.fr` / `Demo1234!`.

## Keys in `.env`

| Variable | Needed | What for |
|---|---|---|
| `GOOGLE_MAPS_API_KEY` | yes | Maps JavaScript API (and Routes API if enabled) |
| `GOOGLE_MAPS_MAP_ID` | optional | Your map style; `DEMO_MAP_ID` by default |
| `OPENCAGE_API_KEY` | recommended | Address of each car park |
| `MAPILLARY_TOKEN` | optional | Street photos when OpenStreetMap has none |
| `SMTP_*` | optional | Contact form by email |

Restrict the Google key to your domain in the Google Cloud console. See [Configuration](https://github.com/DavidKusmider/Park-O-Top/blob/v2.0.0-google-maps/docs/12-configuration.md#map-and-data).
