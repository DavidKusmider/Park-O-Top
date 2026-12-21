---
title: Data model
date: 2026-12-21
tags: [park-o-top, database]
aliases: [Database schema]
---

![Data model](assets/banners/05-data-model.svg)

# Data model

The database is named by `MYSQL_DATABASE` (`usersdata` by default).
It holds two groups of tables:

- **User data**, created by `data/init.sql` on the first start.
- **OpenStreetMap data**, created by the optional import tool (`docker/osm/load.php`).

## User data

```mermaid
erDiagram
    Users ||--o{ ParkingVisite : "makes"
    Users ||--o{ Favorites : "stars"
    Parking ||--o{ ParkingVisite : "is visited in"
    Addresses ||--o{ Parking : "locates"
    Users {
        INT idUser PK
        VARCHAR email UK
        VARCHAR lastName
        VARCHAR firstName
        VARCHAR passwd "password hash"
        DECIMAL budget "monthly, nullable"
    }
    ParkingVisite {
        INT idVisite PK
        INT idUser FK
        INT idParking FK
        DATE dateVisited
        DECIMAL expenses "5,2"
    }
    Parking {
        INT idParking PK
        INT idAddress FK
        VARCHAR name
    }
    Addresses {
        INT idAddress PK
        VARCHAR houseNumber
        VARCHAR street
        VARCHAR city
        VARCHAR country
        INT postalCode
        DECIMAL lat
        DECIMAL lng
    }
    Favorites {
        INT idFavorite PK
        INT idUser FK
        VARCHAR name
        VARCHAR address
        DECIMAL lat
        DECIMAL lng
        INT capacity
        TINYINT fee "-1 unknown, 0, 1"
        TINYINT card
        TINYINT cash
        VARCHAR openingHours
        TIMESTAMP createdAt
    }
    RateLimits {
        CHAR bucket PK "sha1 of the bucket name"
        INT hits
        INT resetAt "Unix time"
    }
```

| Table | Content | Notes |
|---|---|---|
| `Users` | One row per account | `email` is unique; `passwd` holds an Argon2id hash (older bcrypt hashes are replaced at the next log-in), never the password |
| `ParkingVisite` | One row per visit: date and price | Deleted with the user (`ON DELETE CASCADE`) |
| `Parking` | A car park a member visited | Created by `addVisit.php` when it does not exist yet |
| `Addresses` | Address and position of a car park | Positions use `DECIMAL(15,12)` |
| `Favorites` | Car parks a member starred, with the facts needed to show them offline | One favourite per user and position (`UNIQUE (idUser, lat, lng)`) |
| `RateLimits` | Counters for log-in, sign-up, contact and lookups | Not linked to users: see [Security](06-security.md#rate-limits) |

`fee`, `card` and `cash` use three values: `1` yes, `0` no, `-1` unknown (OpenStreetMap often has no tag).

## OpenStreetMap data

Filled by `docker compose --profile tools run --rm osm-import`. See [Administration](08-administration.md#import-the-openstreetmap-data).

| Table | Content |
|---|---|
| `OsmFeatures` | One row per car park or nearby place: `category` (0 to 10, below), `osmType` and `osmId`, centre (`lat`, `lng`), bounding box, and for car parks the useful OpenStreetMap `tags` as JSON (name, capacity, fee, opening hours…) |
| `OsmAreas` | One row per imported region: name, bounding box, `shape` (the Geofabrik border as a `MULTIPOLYGON`), number of features, import date |

| Category | Places | Category | Places |
|---|---|---|---|
| 0 | Restaurants, fast food | 6 | Railway stations |
| 1 | Schools, libraries, universities | 7 | Tourism |
| 2 | Hospitals | 8 | Leisure |
| 3 | Cinemas, theatres | 9 | Offices |
| 4 | Shops | 10 | **Car parks** |
| 5 | Airports | | |

The order is the same as the activity counts in `PHP/overpass.php` and the weights in `JS/getParkingData.js`.

> [!TIP]
> A point is answered from the local tables only when it is **inside a region border** (`ST_Contains(shape, point)`). Outside, or in a hole of the border, the server uses the public servers.

## Demo data

`data/init.sql` also adds the demo account `demo@parkotop.fr` (password `Demo1234!`) with 14 visits between 2018 and 2023 in car parks of Paris and Cergy. Use the year **2023** on the statistics page to see it.

## Schema upgrades

Older databases get new tables and columns at the first request, without losing data:

```mermaid
flowchart LR
    R["First request<br/>after an upgrade"] --> F{"storage/schema-version<br/>≥ 3 ?"}
    F -->|yes| OK["Nothing to do"]
    F -->|no| M2["002_favorites_budget.sql<br/>Favorites table, Users.budget"]
    M2 --> M3["003_rate_limits.sql<br/>RateLimits table"]
    M3 --> W["Write version 3<br/>in storage/schema-version"]
```

`migrate_schema()` in `PHP/config.php` checks `information_schema` before each change, so it is safe to run again. New databases get the full schema from `init.sql` directly.

> [!WARNING]
> `init.sql` runs **only when the `db-data` volume is empty**. To start again from the demo data, run `docker compose down -v` (this deletes every account).

Related: [Architecture](03-architecture.md) · [Security](06-security.md) · [Administration](08-administration.md)
