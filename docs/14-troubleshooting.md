---
title: Troubleshooting
date: 2026-12-21
tags: [park-o-top, troubleshooting]
aliases: [Known errors, FAQ]
---

![Troubleshooting](assets/banners/14-troubleshooting.svg)

# Troubleshooting

Known errors, what they mean, and how to fix them. Start with the logs:

```bash
docker compose ps
docker compose logs --tail 50 app
docker compose logs --tail 50 db
```

## Start-up

### `docker ps` needs `sudo` (Linux)

```bash
sudo groupadd docker
sudo gpasswd -a $USER docker
```

Log out and in again.

### "Set MYSQL_ROOT_PASSWORD in .env"

Compose stops because `.env` is missing or a database password is empty. Run `cp .env.example .env` and fill in `MYSQL_ROOT_PASSWORD`, `MYSQL_USER` and `MYSQL_PASSWORD`.

### "port is already allocated"

Another program uses port 8000. Set another `APP_PORT` in `.env` (for example `8080`), then `docker compose up -d`.

### `app` waits forever, `db` is unhealthy

On the very first start MySQL runs `init.sql` before it accepts connections: give it a minute. If it stays unhealthy, read `docker compose logs db`.

## Database

### "Base de données indisponible : …"

The page explains the reason in French. The most common ones:

#### The MySQL user or password does not match

> *l'utilisateur ou le mot de passe MySQL de .env ne correspond pas à la base existante*

MySQL keeps the user and password of its **first** start. Changing them in `.env` later, or upgrading from an older version of the project, gives this error.

- To keep the data: put the old values back in `.env`.
- To start again (deletes every account):

```bash
docker compose down -v --remove-orphans
docker compose up -d --build
```

#### The database does not exist

> *la base MYSQL_DATABASE de .env n'existe pas sur le serveur MySQL*

`MYSQL_DATABASE` was changed after the first start. Put the old name back, or reset as above.

#### The MySQL server does not answer

> *le serveur MySQL ne répond pas (il démarre peut-être encore)*

MySQL is still starting, or it stopped. Wait, then check `docker compose ps` and `docker compose logs db`.

### "la mise à jour de la base de données a échoué"

The automatic [schema upgrade](05-data-model.md#schema-upgrades) failed. The cause is in `docker compose logs app`. After fixing it, delete the flag so the upgrade runs again:

```bash
docker compose exec app rm -f /var/www/storage/schema-version
```

## Search

### Searches are slow or fail (429, 503, 504)

The public Overpass servers are shared and often busy. The site already tries four of them, uses its cache, then falls back to Nominatim (*Mode secours*). The real fix is local data:

```bash
docker compose --profile tools run --rm osm-import
```

See [Administration](08-administration.md#import-the-openstreetmap-data).

### "Trop de recherches… réessayez dans N minutes"

One address made more than 60 searches in 10 minutes. Wait, or clear the counters: `DELETE FROM RateLimits;`.

### "Position indisponible"

The browser refused or could not find your position (permission denied, no GPS, 10-second timeout). Allow the location for the site, or type an address. Over plain HTTP, browsers only give the position on `localhost`: put the site behind HTTPS ([Deployment](11-deployment.md#put-it-online)).

### An address is not found

Address searches only look in `SEARCH_COUNTRIES` (`fr` by default). Add the country codes you need, or leave it empty for the whole world.

### The import stops (out of memory, disk full)

Large regions need a lot of memory and disk. Import smaller regions (one country at a time), give Docker more memory, and check the free space where `data/osm/` is.

## Map, addresses and routes

| Symptom | Cause | Fix |
|---|---|---|
| "API key required" watermark on the map | No `CARTO_API_KEY` | Add the key, rebuild |
| No address in the details (*OPENCAGE_API_KEY manquante*) | No OpenCage key | Add `OPENCAGE_API_KEY` |
| Address lookups fail after a while | OpenCage daily quota reached | Wait for the next day; answers already cached keep working |
| "L'itinéraire n'a pas pu être calculé" | The OSRM demo server is busy | *Réessayer* later, or open the car park in Google Maps or Waze; host your own OSRM for heavy use |
| `google-maps` branch: *La carte Google Maps n'est pas disponible* | Missing or refused `GOOGLE_MAPS_API_KEY` | Enable the Maps JavaScript API, check the key restrictions |
| `google-maps` branch: routes from OSRM | The Routes API is not enabled for the key | Enable it in the Google Cloud console |

## Accounts and forms

### "Votre session a expiré ou la demande ne vient pas de ce site"

The CSRF token did not match: the page was open for a long time, the session expired (2 hours without activity), or cookies are blocked. Reload the page and try again.

### "Trop de tentatives de connexion"

Five wrong passwords for the same account from the same address in 15 minutes (or 20 for any account). Wait for the time shown.

### The contact form says thanks, but no email arrives

SMTP is not configured or failed: the message is in the fallback file.

```bash
docker compose logs app | grep "Contact email not sent"
docker compose exec app cat /var/www/storage/contact-messages.json
```

For Gmail, use an **app password** with port 465. See [Emails](10-email.md).

## After a code change

| Symptom | Fix |
|---|---|
| The change does not show | Production mode copies the code into the image: `docker compose up -d --build`, or use [development mode](11-deployment.md#development-mode) |
| Old CSS or JS | Hard reload in the browser (Ctrl+Shift+R) |
| An inline script does not run | The Content-Security-Policy needs the nonce: `<script nonce="<?= csp_nonce() ?>">`, and no `onclick=` attributes |
| A new external image or API is blocked | Add its host to the policy in `send_security_headers()` ([Security](06-security.md#http-headers)) |

Related: [Deployment](11-deployment.md) · [Configuration](12-configuration.md) · [Administration](08-administration.md)
