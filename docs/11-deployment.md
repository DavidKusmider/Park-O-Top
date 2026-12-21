---
title: Deployment
date: 2026-12-21
tags: [park-o-top, deployment, docker]
---

![Deployment](assets/banners/11-deployment.svg)

# Deployment

Everything runs in Docker. One command builds the image, creates the database and starts the site.

![What docker compose up --build does: Composer stage, app image, MySQL with init.sql, health checks, site on port 8000](assets/deploy-pipeline.svg)

## Requirements

- **Docker** with **Compose v2** (Docker Desktop on Windows and macOS, Docker Engine on Linux).
- About 2 GB of disk for the images (MySQL about 1.3 GB, the app about 0.75 GB), plus the OpenStreetMap extracts you import.
- Keys in a `.env` file (see [Configuration](12-configuration.md)).

## First start

```bash
git clone https://github.com/DavidKusmider/Park-O-Top.git
cd Park-O-Top
cp .env.example .env        # then fill in the passwords and keys
docker compose up -d --build
docker compose ps           # wait for "healthy" on both containers
```

Open <http://localhost:8000/> (or the `APP_PORT` you chose) and log in with `demo@parkotop.fr` / `Demo1234!`.

## What happens

```mermaid
flowchart TB
    subgraph Build["docker compose up --build"]
      V["Stage vendor · composer:2.9<br/>composer.json + composer.lock → vendor/"] --> A
      A["Stage app · php:8.5-apache-trixie<br/>mysqli, production php.ini, mod_headers,<br/>security conf, vendor → /var/www/vendor,<br/>site → /var/www/html"]
    end
    subgraph Run["Containers"]
      DB[("db · mysql:9.7<br/>volume db-data")]
      APP["app · Apache + PHP<br/>volume app-storage · port 8000→80"]
    end
    I["data/init.sql<br/>(first start only)"] --> DB
    A --> APP
    DB -->|"healthy: mysqladmin ping"| APP
    APP -->|"healthy: /health.php"| OK(["Site ready"])
```

| Step | Detail |
|---|---|
| Composer stage | Only `composer.json` and `composer.lock` are copied, so this layer is rebuilt only when they change. Composer is not in the final image |
| App stage | `docker-php-ext-install mysqli`, `php.ini-production`, `a2enmod headers`, the 404 page, `docker/apache-security.conf` and `docker/php-security.ini` |
| Files | `.dockerignore` keeps out `.git`, `.env`, `docs/`, `tools/`, `data/` (except `migrations/`), Markdown and Compose files. The site files belong to root: Apache can read them, not change them |
| Database | `mysql:9.7`. On the first start only, `data/init.sql` creates the tables and the demo account |
| Order | `app` starts once `db` answers `mysqladmin ping` over TCP |
| Health | `app` is healthy when `curl /health.php` answers (every 30 s) |

## Volumes

| Volume | Mounted at | Content | Survives `down` | Survives `down -v` |
|---|---|---|---|---|
| `db-data` | `/var/lib/mysql` | All accounts, visits, favourites, imported OpenStreetMap data | yes | **no** |
| `app-storage` | `/var/www/storage` | Cache, contact messages, `schema-version` | yes | **no** |
| `./data/osm` (bind) | `/data` in `osm-import` | Downloaded extracts | yes | yes |

## The three services

| Service | Image | When it runs |
|---|---|---|
| `app` | `parkotop-app` (built) | Always |
| `db` | `mysql:9.7` | Always |
| `osm-import` | `parkotop-osm-import` (built, `ubuntu:24.04` + osmium + php-cli) | Only with `--profile tools run`, see [Administration](08-administration.md#import-the-openstreetmap-data) |

## Development mode

`compose.dev.yml` mounts the project folder over `/var/www/html`, so PHP, JS and CSS changes show at once, without a rebuild:

```bash
docker compose -f docker-compose.yml -f compose.dev.yml up -d --build
```

> [!NOTE]
> In production mode the code is **copied into the image**: after a change, run `docker compose up -d --build` again.

## Upgrading

```bash
git pull
docker compose up -d --build
```

The data is kept. New tables and columns are added at the first request ([schema upgrades](05-data-model.md#schema-upgrades)). MySQL stays on the 9.7 LTS line, so a rebuild never brings a surprise major version.

## Put it online

1. Run the stack on a server with Docker.
2. Put a reverse proxy in front (Caddy, Traefik or nginx) that handles HTTPS and forwards to `APP_PORT`.
3. Set `TRUST_PROXY=1` in `.env`, so the site knows the visitor uses HTTPS: the session cookie becomes `Secure` and `__Host-`, and HSTS is sent.
4. Restrict the CARTO (or Google Maps) key to your domain.
5. Set up SMTP for the contact form, and back up the database ([Administration](08-administration.md#the-database)).

> [!WARNING]
> Behind a proxy, all visitors share the proxy's address for the rate limits (see [Security](06-security.md#rate-limits)). On a small site this is fine; for a busy one, give the proxy its own limits.

## Stop and reset

| Command | Effect |
|---|---|
| `docker compose stop` | Stops the containers; `start` resumes them |
| `docker compose down` | Removes the containers, keeps the data |
| `docker compose down -v` | Removes the containers **and the data**; the next start loads `init.sql` again |

## Windows

`.gitattributes` forces LF line endings, so `import.sh` and the SQL files work in the Linux containers even after a Windows checkout. Use Docker Desktop with the WSL 2 engine.

Related: [Configuration](12-configuration.md) · [Administration](08-administration.md) · [Troubleshooting](14-troubleshooting.md) · [Technology stack](04-tech-stack.md)
