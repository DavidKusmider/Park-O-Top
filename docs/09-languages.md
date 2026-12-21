---
title: Languages
date: 2026-12-21
tags: [park-o-top, languages, i18n]
aliases: [Internationalisation, i18n]
---

![Languages](assets/banners/09-languages.svg)

# Languages

The site is in **French**, for French drivers. The code, its comments and this documentation are in **English**.
There is no translation system: texts are written directly in the PHP pages and the JavaScript files.

![From the user to French text: pages, notifications, route steps, addresses and number formats](assets/diagrams/french-texts.svg)

## Where the French comes from

| Text | Where | How |
|---|---|---|
| Pages | `*.php` | Written in the HTML; every page has `<html lang="fr">` |
| Server messages | `PHP/*.php` | Errors and success messages, for example `CSRF_MESSAGE` in `config.php` |
| Notifications, buttons, labels | `JS/*.js` | Strings in the scripts (`map.js`, `explore.js`…) |
| Route steps | `stepText()` in `JS/map.js` | OSRM sends maneuvers (`turn`, `roundabout`, `left`…); the site writes the French sentence, for example *Au rond-point, prenez la 2e sortie sur Rue de Rivoli* |
| Addresses of car parks | `PHP/geocode.php` | OpenCage is asked with `language=fr` |
| Addresses and car park names | `PHP/overpass.php` | Nominatim and Overpass are asked with `Accept-Language: fr` |
| Numbers, prices, dates | `JS/charts.js`, `JS/fullHistory.js`… | `Intl.NumberFormat('fr-FR', { currency: 'EUR' })`, `toLocaleDateString('fr-FR')` |
| School holidays | `isHolidays()` in `JS/getParkingData.js` | French dates (zone C, approximate) for the occupancy estimate |

On the `google-maps` branch, Google Maps and the Routes API are loaded in French, and the route steps come from Google.

## Change a text

1. Find it: `grep -rn "Parkings autour de moi" --include=*.php --include=*.js .`
2. Edit it in place, in the same style as the rest: a space before `:`, `?` and `!`, and « guillemets ».
3. Rebuild the image (`docker compose up -d --build`), or use development mode, where changes show at once (see [Deployment](11-deployment.md#development-mode)).

## Add a language (if needed one day)

The site was not built for several languages. A simple path would be:

```mermaid
flowchart LR
    A["Move texts to<br/>lang/fr.php and lang/en.php<br/>(arrays of keys)"] --> B["t('key') helper<br/>in config.php"]
    B --> C["Language from a cookie<br/>or Accept-Language"]
    C --> D["Pass the JS texts<br/>in a JSON block<br/>with the CSP nonce"]
    D --> E["Set html lang,<br/>Intl locale and<br/>OpenCage language"]
```

> [!NOTE]
> The parking data is not language dependent: OpenStreetMap tags (`fee=yes`, `parking=underground`) are the same in every country.

Related: [Features](02-features.md) · [Parking search](07-parking-search.md#routes) · [Architecture](03-architecture.md)
