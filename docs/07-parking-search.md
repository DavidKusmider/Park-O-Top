---
title: Parking search
date: 2026-12-21
tags: [park-o-top, search, occupancy, routes]
aliases: [Main business flow, Search and estimates]
---

![Parking search](assets/banners/07-parking-search.svg)

# Parking search

The heart of the site: find the car parks, estimate the free spaces, and drive there.
Code: `JS/map.js`, `JS/explore.js`, `JS/getParkingData.js` in the browser; `PHP/overpass.php` and `PHP/geocode.php` on the server.

```mermaid
flowchart LR
    A["1 · Where?<br/>position, address,<br/>town, map area"] --> B["2 · Car parks<br/>overpass.php"]
    B --> C["3 · Car park objects<br/>name, capacity, price"]
    C --> D["4 · Sort and filter"]
    D --> E["5 · Details<br/>estimate, chart, photo"]
    E --> F["6 · Route<br/>car + walk"]
    F --> G["7 · Save the visit<br/>(members)"]
```

## 1. Where to search

| Mode | Started by | Centre of the search | Distances measured from |
|---|---|---|---|
| Around me | *Parkings autour de moi* | Browser position (`navigator.geolocation`) | You |
| Address | The search box | `overpass.php?type=address` (Nominatim, cached 7 days) | **The address** |
| Town | The *Zone* filter | The whole town (`area[name=…]` in Overpass) | You, or the town when your position is unknown |
| Map area | *Rechercher dans cette zone*, after you move the map | Centre of the visible map | You, or the map centre when your position is unknown |

Address and town searches only look in `SEARCH_COUNTRIES` (`fr` by default). After an address search the cards show two distances: from the address, and from you.

## 2. Where the car parks come from

![Search chain: imported data, then the cache, then four Overpass servers, then Nominatim](assets/diagrams/search-fallback.svg)

`overpass.php?type=parkings` answers from the first source that works:

1. **Local tables**, when the point is inside an imported region border: a SQL query sorted by distance. Instant, and the source label says *Données locales (instantané)*.
2. **File cache**: the same Overpass query in the last 6 hours (`PARKINGS_TTL`).
3. **Overpass servers**, one after the other: `overpass-api.de`, `maps.mail.ru`, `overpass.kumi.systems`, `overpass.private.coffee` (or `OVERPASS_SERVERS`). All of them share a 20-second budget, and a failing server is skipped for 2 minutes.
4. **Nominatim** fallback: fewer details, cached 1 hour, so Overpass is tried again soon. The source label says *Mode secours* and estimates show "≈".
5. If everything fails, an **older cached answer** is better than nothing.

## 3. From OpenStreetMap tags to a car park

`getParkingsData()` in `JS/getParkingData.js` reads each element:

| Field | OpenStreetMap tags | Rule |
|---|---|---|
| Name | `name` | No name: *Parking sans nom* |
| Capacity | `capacity` | Without the tag: **3 spaces per 100 m²** of the car park's bounding box |
| Price | `fee` | `yes` → paid, `no` or `donation` → free, else unknown |
| Cash | `payment:cash`, `payment:coins` | `yes` or `only` → yes, `no` → no |
| Card | `payment:credit_card`, `payment:debit_card` | Same |
| Type | `parking` | `underground` → Souterrain; `multi-storey`, `rooftop` → Silo; `surface`, `street_side`, `lane`, `layby` → En surface |
| Other | `opening_hours`, `maxheight`, `operator`, `website`, `capacity:disabled`, `wheelchair`, `capacity:charging` | Shown in the details and used by the filters |

## 4. Sort and filter

- **Sort**: *Les plus proches* (distance), *Les plus grands* (capacity), *Gratuits d'abord*.
- **Filters**: radius, number of results and zone start a new search; the others (price, payment, type, size 50+ or 200+, open now, disabled spaces, charging) only hide cards and markers. Details in [Features](02-features.md#filters).
- When nothing is left, a notification offers the next radius.

## Estimated free spaces

![Estimate: count the places within 500 m, apply the hourly curve of each kind, add the town size, get the occupancy](assets/diagrams/occupancy.svg)

There is no live sensor data in OpenStreetMap, so the site **estimates** the occupancy from what is around the car park.

1. `overpass.php?type=activity` counts 11 kinds of places **within 500 m**: restaurants, schools, hospitals, cinemas, shops, airports, stations, tourism, leisure, offices, and other car parks. The position is rounded to about 100 m so the answer can be cached for 7 days. When no count is possible, typical counts for the town size are used (and the result shows "≈").
2. `overpass.php?type=population` gets the town population (Nominatim, cached 30 days). Bigger towns weigh up to 2× more.
3. For each hour, `occupancyAt()` adds up, for each kind of place: **weight × hourly curve × holiday factor × town factor × count** (the count is flattened, so 100 shops are not 100 times one shop). Other car parks have a **negative** weight: they take some of the cars.
4. Residents keep a base: 25 % at night (before 7:00 and from 20:00), 12 % in the day.
5. The result is kept between **8 % and 95 %**. Free spaces = (1 − occupancy) × capacity.

| Kind of place | Weight | Busy hours (curve = 1) |
|---|---|---|
| Restaurants | 0.5 | 12–14 h, 19–22 h |
| Schools, universities | 0.3 | 8–18 h on week days |
| Hospitals | 1 | 13–20 h |
| Cinemas, theatres | 1 | 19–23 h |
| Shops | 1 | 15–19 h, ×1.25 on Saturdays, low on Sundays |
| Airports | 5 | 6–22 h at 0.9 |
| Stations | 0.7 | 7–10 h, 17–20 h on week days |
| Tourism | 0.5 | 10–18 h, ×1.2 at the week end |
| Leisure | 1 | 17–21 h |
| Offices | 0.7 | 9–12 h, 14–18 h on week days |
| Other car parks | −0.8 | always |

During French school holidays (approximate dates, zone C) tourism weighs ×1.6 and schools ×0.3. The **occupancy chart** shows the same formula for every hour from 6:00 to 23:00 today.

> [!CAUTION]
> This is a model, not a measure. It is good at telling a busy shopping street at 17:00 from a quiet office area on Sunday, not at counting the last free space.

## Photos

`overpass.php?type=photo` looks for a picture in this order, and caches the answer for 24 hours:

1. A Wikimedia Commons file named in the tags (`wikimedia_commons` or `image`).
2. The image (property P18) of the Wikidata item in the `wikidata` tag.
3. A Mapillary street photo taken **within about 40 m**, if `MAPILLARY_TOKEN` is set.

The details show the photo with its credit. When it does not load, a *Voir une photo* link replaces it, or nothing is shown.

## Address of a car park

`geocode.php` asks **OpenCage** for the address of the car park position (in French), with the key kept on the server. Answers are cached for 30 days and shared by all users.

## Routes

![Route: the car leg to the car park, then the dotted walk to the searched address](assets/diagrams/route-legs.svg)

- **Car**: the OSRM demo server, from your position to the car park, with `alternatives=true` (up to two routes shown) and `exclude=toll` when *Éviter les péages* is on. If OSRM refuses the toll option, the route is computed again without it.
- **Walk**: after an address search, the FOSSGIS walking router draws the path from the car park to the address. The time uses 1.3 m/s (about 4.7 km/h). No walk is shown when the car park is within 30 m.
- **Steps** are translated into French with an icon each; a click shows the turn on the map.
- The notification gives the car time, the walk time and the arrival time.

On the `google-maps` branch, the car routes come from the **Google Routes API** (`computeRoutes`), and OSRM is used if that API is not enabled.

## 7. Save the visit

```mermaid
sequenceDiagram
    autonumber
    participant M as map.js
    participant S as PHP session<br/>(set/getCurrentParkingSession.php)
    participant A as addToHistory.php
    participant V as addVisit.php
    M->>S: POST setCurrentParkingSession.php<br/>name, address, position
    M->>A: open the page
    A->>S: GET getCurrentParkingSession.php
    S-->>A: the car park, to prefill the form
    A->>V: POST date + price (+ CSRF token)
    V->>V: find or create Addresses and Parking rows
    V-->>A: {ok: true, idParking}
```

Related: [Features](02-features.md) · [Architecture](03-architecture.md) · [Administration](08-administration.md) · [Configuration](12-configuration.md)
