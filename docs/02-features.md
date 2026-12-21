---
title: Features
date: 2026-12-21
tags: [park-o-top, features]
---

![Features](assets/banners/02-features.svg)

# Features

Every feature of the site, page by page. The screenshots come from `tools/demo/record-demo.js` (see [Testing](13-testing.md#the-demo-script)).

## Find a car park (`index.php`)

![Search results sorted from the address](screenshots/search.jpg)

- **Four ways to search**: around your position (*Parkings autour de moi*), around an address, inside a town (the *Zone* filter), or in the visible part of the map (*Rechercher dans cette zone*, shown after you move the map yourself).
- **Distances from the right place**: after an address search, the list is sorted from the address, and each card also shows the distance from you.
- **Imported regions**: the start screen lists the regions with local data; a click moves the map there.
- **Notifications**: each search, location request, route and error shows a short message, with a *Réessayer* button when a server fails, and a *Chercher dans 2 km* (next radius) button when nothing is found.

### Filters

![The filters card, open](screenshots/filters.jpg)

| Group | Filter | Effect |
|---|---|---|
| Recherche | Rayon (500 m to 10 km), Résultats (10 to 100), Zone | Starts a new search |
| Affiner les résultats | Price (free / paid), payment (card / cash), type (underground, multi-storey, surface), size, open now, disabled spaces, charging points | Filters the list at once, no new request |

The filters are saved in the browser (`localStorage`), and the card header shows how many are active.

### Car park details

![Details of a car park: photo, badges and facts](screenshots/details.jpg)

- **Photo** when one exists: Wikimedia Commons, the Wikidata item, or a Mapillary street photo (see [Parking search](07-parking-search.md#photos)).
- **Badges**: price, payment, open now, capacity, estimated free spaces.
- **Facts** from OpenStreetMap: type, max height, operator, website, opening hours.
- **Occupancy chart**: estimated occupancy hour by hour for today.
- **Open in** Google Maps, Waze, Apple Maps or OpenStreetMap, and **share** (the browser share sheet, or a copied link).
- **Favourite** (star) and **Ajouter à mon historique** for members.

![Hour-by-hour occupancy chart](screenshots/occupancy.jpg)

### Routes

![Car route and walk to the address](screenshots/route.jpg)

- Up to **two car routes**, with duration, distance and arrival time.
- **Éviter les péages** (avoid tolls).
- The **walk** from the car park to the searched address, drawn as a dotted line.
- **Clickable steps**: a click shows that turn on the map.

### Parking timer

Set how long you paid for. The timer counts down on every page and warns you **10 minutes before the end** and at the end (notification, toast and vibration when the browser allows it). It is kept in `localStorage`, so it survives page changes.

## Member pages

| Page | File | What it shows |
|---|---|---|
| Log in / sign up | `registerLogin.php` | Two forms in one page, with clear error messages |
| History | `history.php` | Key numbers, the monthly budget bar, favourites, the last visits |
| All visits | `fullHistory.php` | Every visit, with edit, delete and **CSV export** |
| Add a visit | `addToHistory.php` | Prefilled with the car park chosen on the map: date and price |
| Statistics | `userGraphs.php` | Charts for a chosen year (below) |
| Forecast | `predictExpenses.php` | Expenses expected in the coming months |
| Account | `profile.php` | Name and email, password, budget, delete the account |

![History page with the budget bar](screenshots/history.jpg)

### Statistics

![Statistics: key figures and monthly charts](screenshots/statistics.jpg)

For the chosen year: expenses and visits per month compared with the year before, cumulative expenses, the busiest weekday, the top car parks, and free against paid visits. Charts use Chart.js and follow the light or dark theme.

![More statistics charts](screenshots/statistics-details.jpg)

### Expense forecast

The forecast mixes two things: the average of each calendar month over all your visits (habits, holidays), and the trend of the last months (up, flat or down). The code is in `JS/predictExpenses.js`.

## Other pages

- **Contact** (`form.php`): sends a message to the team by email, or keeps it in a file (see [Emails](10-email.md)).
- **L'équipe** (`aboutUs.php`): the five authors on flip cards, and the project story.

![The team page](screenshots/team.jpg)

- **Données personnelles** (`personalData.php`): what is stored and how to delete it.
- **404** (`404.php`): a friendly "Place introuvable" page.

## Design

- **Light and dark themes**: the toggle is in the header; the choice is kept in the session.
- **Responsive**: on phones, the results and details open in a bottom sheet over the map.

![Dark mode](screenshots/dark.jpg)

![Results on a phone](screenshots/mobile-results.jpg)

### Easter eggs

From `JS/easter.js` (nothing there changes your data):

- The Konami code (↑ ↑ ↓ ↓ ← → ← → B A) turns on rally mode.
- Five quick clicks on the logo make it spin and send a car across the header.
- A few words typed in the search box get a special answer.
- A message for developers in the browser console, and a greeting for night owls on the home page.

Related: [Parking search](07-parking-search.md) · [Data model](05-data-model.md) · [Overview](01-overview.md)
