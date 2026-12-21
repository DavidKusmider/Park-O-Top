---
title: Overview
date: 2026-12-21
tags: [park-o-top, overview]
aliases: [Park'O Top overview]
---

![Overview](assets/banners/01-overview.svg)

# Overview

**Park'O Top** is a web application that helps drivers find a car park.
It shows the car parks around you or around an address, estimates how many spaces are free, draws the route there, and keeps a history of your parking visits and expenses.

It started as a school project at CY Tech (Cergy) and was later modernised: new design, local OpenStreetMap data, security hardening and a one-command Docker deployment.

![The search page: car parks around Châtelet, sorted from the address](screenshots/search.jpg)

## Who uses it

| Person | What they do |
|---|---|
| **Visitor** | Searches car parks, filters them, looks at the estimated occupancy and plans a route. No account needed. |
| **Member** | Everything a visitor does, plus favourites, the visit history, a monthly budget, statistics, the expense forecast and the parking timer. |
| **Operator** | Runs the Docker stack, imports the OpenStreetMap regions and reads the contact messages. There is no admin web page: see [Administration](08-administration.md). |

## How it works in one picture

```mermaid
flowchart LR
    U(["🚗 Driver"]) -->|address or position| S["🔎 Search<br/>index.php"]
    S --> D[("🅿️ Car parks<br/>OpenStreetMap")]
    D --> E["📊 Estimate<br/>free spaces"]
    E --> R["🧭 Route<br/>car + walk"]
    R --> H["📒 History<br/>visits and expenses"]
    H --> G["📈 Statistics<br/>and forecast"]
```

1. The driver searches around their position, an address or a town.
2. The server finds the car parks in OpenStreetMap: in the local database when the region is imported, else through the public servers.
3. The browser estimates the free spaces from the places around each car park (shops, offices, stations…), the hour and the day.
4. The driver picks a car park, gets up to two car routes and the walk to the address.
5. A member can save the visit and its price, then follow their expenses month by month.

## Numbers

| | |
|---|---|
| Pages | 12 (map, history, full history, statistics, forecast, account, add a visit, contact, team, personal data, log in / sign up, 404) |
| Server endpoints | 15 PHP files in `PHP/` (JSON APIs, form handlers, CSV export) |
| Database tables | 6 for the users and their data, 2 for the imported OpenStreetMap data |
| Front-end code | Vanilla JavaScript, no build step |
| Containers | 2 at run time (`app`, `db`), plus the optional `osm-import` tool |
| Demo account | `demo@parkotop.fr` / `Demo1234!`, with 14 visits from 2018 to 2023 |

> [!NOTE]
> The occupancy is an **estimate**, not live sensor data. The method is explained in [Parking search](07-parking-search.md#estimated-free-spaces).

## Two versions

| Branch | Map | Routes | Key needed for the map |
|---|---|---|---|
| `main` | Leaflet with CARTO tiles | OSRM demo server | `CARTO_API_KEY` (optional, else a watermark) |
| `google-maps` | Google Maps JavaScript API | Google Routes API, OSRM if it is not enabled | `GOOGLE_MAPS_API_KEY` |

Everything else (search, data, estimates, accounts, statistics) is the same.

## Team

Romain Barré, Yann Etrillard, David Kusmider, Robin Meneust and Baptiste Ruellan.

Related: [Features](02-features.md) · [Architecture](03-architecture.md) · [Deployment](11-deployment.md)
