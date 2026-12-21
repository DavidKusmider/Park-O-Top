---
title: Administration
date: 2026-12-21
tags: [park-o-top, administration, operations]
aliases: [Operations]
---

![Administration](assets/banners/08-administration.svg)

# Administration

Park'O Top has **no admin web page**. Users manage their own data (visits, favourites, budget, account deletion).
The operator runs the stack from the command line: import the map data, read the contact messages, look after the database.

All commands are run from the project folder, where `docker-compose.yml` is.

## Import the OpenStreetMap data

![Import: download from Geofabrik, keep the useful tags with osmium, load into new tables, then swap them in one step](assets/diagrams/osm-import.svg)

```bash
docker compose --profile tools run --rm osm-import
```

What `docker/osm/import.sh` and `docker/osm/load.php` do:

1. **Download** each region of `OSM_REGIONS` from Geofabrik (`…-latest.osm.pbf`), with `If-Modified-Since`, so an unchanged extract is not downloaded again. The files stay in `data/osm/`.
2. **Download the border** of each region (`.poly` file).
3. **Filter** with `osmium tags-filter`: car parks and the 10 kinds of places used for the estimate, nothing else.
4. **Convert** to GeoJSON (`osmium export`).
5. **Load** into `OsmFeatures_new` and `OsmAreas_new` (with the border as a `MULTIPOLYGON`). A place found in two regions is kept once (`INSERT IGNORE`).
6. **Swap** in one `RENAME TABLE`: the site keeps using the old data until the new data is complete, then switches at once.

> [!TIP]
> Run it again once a month to refresh the data. Only changed extracts are downloaded.

### Choose the regions

`OSM_REGIONS` takes Geofabrik paths, separated by commas (the end of the download URL, without `-latest.osm.pbf`):

| You want | `OSM_REGIONS` | Download (approx.) |
|---|---|---|
| Paris area (default) | `europe/france/ile-de-france` | 300 MB |
| Two French regions | `europe/france/ile-de-france,europe/france/hauts-de-france` | 600 MB |
| All of France | `europe/france` | 4.5 GB |
| Benelux | `europe/belgium,europe/netherlands,europe/luxembourg` | 2 GB |

Also set `SEARCH_COUNTRIES` to the same countries (for example `fr,be,nl,lu`) so addresses are found there. Users see the imported regions on the start screen of the map.

> [!WARNING]
> All of Europe (`europe`, about 31 GB) works but needs hours, a lot of RAM and disk space. Import only the countries your users need.

To import a file you already have, put it in `data/osm/` and set `OSM_FILE=/data/my-file.osm.pbf` (sorted like the Geofabrik files).

### Check what is imported

```bash
docker compose exec db mysql -u root -p usersdata -e "SELECT name, features, importedAt FROM OsmAreas"
```

The site gives the same list at `/PHP/overpass.php?type=coverage`.

## Read the contact messages

When SMTP is configured, messages arrive by email (see [Emails](10-email.md)). Otherwise, or when sending fails, they are kept in a JSON file in the `app-storage` volume:

```bash
docker compose exec app cat /var/www/storage/contact-messages.json
```

## The database

| Task | Command |
|---|---|
| Open a MySQL prompt | `docker compose exec db mysql -u root -p usersdata` |
| Back up | `docker compose exec db sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" usersdata' > backup.sql` |
| Restore | `docker compose exec -T db sh -c 'mysql -u root -p"$MYSQL_ROOT_PASSWORD" usersdata' < backup.sql` |
| Count the accounts | `SELECT COUNT(*) FROM Users;` |
| Delete one account | `DELETE FROM Users WHERE email = 'someone@example.com';` (visits and favourites go with it) |
| Unblock a rate limit | `DELETE FROM RateLimits;` (all counters) |

> [!CAUTION]
> `docker compose down -v` deletes the `db-data` volume: **every account and visit is lost**, and the demo data comes back at the next start. Back up first.

## The cache

Answers from Overpass, Nominatim, OpenCage and the photo lookups are kept as JSON files in `/var/www/storage/cache`.

| Task | Command |
|---|---|
| Size | `docker compose exec app du -sh /var/www/storage/cache` |
| Empty it | `docker compose exec app sh -c 'rm -f /var/www/storage/cache/*.json'` |

How long each answer is kept is listed in [Configuration](12-configuration.md#cache-durations).

## Logs and health

| Task | Command |
|---|---|
| Follow the web server and PHP errors | `docker compose logs -f app` |
| MySQL logs | `docker compose logs db` |
| State of the containers | `docker compose ps` (both should be `healthy`) |
| Health check by hand | `curl http://localhost:8000/health.php` → `ok` |

Related: [Deployment](11-deployment.md) · [Data model](05-data-model.md) · [Troubleshooting](14-troubleshooting.md)
