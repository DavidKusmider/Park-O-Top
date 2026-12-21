/*
  Calculate the distance in meters between two points in polar coordinates by using the Haversine function
*/

function distMeters(x0, x1) {
  //src : https://en.wikipedia.org/wiki/Haversine_formula
  const R = 6371e3; // Earth radius

  // Convert degrees to radians
  const phi1 = x0.lat * Math.PI / 180;
  const phi2 = x1.lat * Math.PI / 180;

  // Get lat and lng variation in radians
  const dphi = (x1.lat - x0.lat) * Math.PI / 180;
  const dlambda = (x1.lng - x0.lng) * Math.PI / 180;

  // Haversine function
  const h = Math.sin(dphi / 2) ** 2 + Math.cos(phi1) * Math.cos(phi2) * (Math.sin(dlambda / 2) ** 2);

  // Distance in meters = (Inverse haversine of h) * r = 2 * r * arcsin(sqrt(h))
  return 2 * R * Math.asin(Math.sqrt(h));
}

/*
  Get the capacity from the given data object
*/

function getCapacity(data, surface) {
  /*
  Surface -> capacity : https://www.dimensions.com/element/90-degree-parking-spaces-layouts
  400m² -> 12 slots
  */
  let capacity = 0;

  if (data.hasOwnProperty('capacity') && !isNaN(parseInt(data.capacity))) {
    // The capacity is in the data given so we can directly use it
    capacity = parseInt(data.capacity);
  } else {
    // The capacity isn't in the data, so we have to calculate it by using the surface
    capacity = surface * (3 / 100);
    capacity = Math.round(capacity);
  }
  // If there is an error (surface <= 0 for instance) then 0 is return
  if (capacity < 0) {
    capacity = 0;
  }
  return capacity
}

/*
  Get the fee from the given data object
*/

function getFee(data) {
  if (data.hasOwnProperty('fee')) {
    if (data.fee == "yes") {
      return 1;
    } else if (data.fee == "no" || data.fee == "donation") {
      return 0;
    }
    return -1;
  }
}

/*
  Get the accepted payment methods from the given data object
*/

function getPaymentMethod(data) {
  let payment = { cash: -1, card: -1 };

  if (data.hasOwnProperty('payment:cash')) {
    if (data["payment:cash"] == "yes" || data["payment:cash"] == "only") {
      payment.cash = 1;
    } else if (data["payment:cash"] == "no") {
      payment.cash = 0;
    }
  }
  if (data.hasOwnProperty('payment:coins')) {
    if (data["payment:coins"] == "yes" || data["payment:coins"] == "only") {
      payment.cash = 1;
    } else if (payment.cash == -1 && data["payment:coins"] == "no") {
      payment.cash = 0;
    }
  }

  if (data.hasOwnProperty('payment:credit_card')) {
    if (data["payment:credit_card"] == "yes" || data["payment:credit_card"] == "only") {
      payment.card = 1;
    } else if (data["payment:credit_card"] == "no") {
      payment.card = 0;
    }
  }
  if (data.hasOwnProperty('payment:debit_card')) {
    if (data["payment:debit_card"] == "yes" || data["payment:debit_card"] == "only") {
      payment.card = 1;
    } else if (payment.card == -1 && data["payment:debit_card"] == "no") {
      payment.card = 0;
    }
  }

  return payment;
}

/*
  OpenStreetMap data comes from PHP/overpass.php: the server queries Overpass,
  keeps the answers in a cache and tries several public servers when one is busy.
*/

const OSM_TIMEOUT_MS = 75000;

async function osmData(params) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSM_TIMEOUT_MS);
  try {
    const response = await fetch('./PHP/overpass.php?' + new URLSearchParams(params), { signal: controller.signal });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.error || 'serveurs OpenStreetMap indisponibles');
    }
    return json;
  } catch (err) {
    throw err.name === 'AbortError' ? new Error('délai dépassé') : err;
  } finally {
    clearTimeout(timer);
  }
}


/*
  Get the address from a position defined by its latitude and longitude, by using Opencagedata's API
*/

async function getAddressFromPos(pos) {
  // The server calls OpenCage with the key stored in .env
  const response = await fetch("./PHP/geocode.php?lat=" + encodeURIComponent(pos.lat) + "&lng=" + encodeURIComponent(pos.lng));
  const address = await response.json();
  if (!response.ok) {
    throw new Error(address.error || "Adresse introuvable");
  }
  return address;
}

/*
  Get the surface of the rectangle defined by 2 points defined by their latitude and longitude
*/

function getSurface(x0, x1) {
  let lowerLeft = x0;
  let upperLeft = { lat: x1.lat, lng: x0.lng };
  let lowerRight = { lat: x0.lat, lng: x1.lng };
  let latLength = distMeters(lowerLeft, upperLeft);
  let lngLength = distMeters(lowerLeft, lowerRight);

  return latLength * lngLength;
}

/*
  Get the parking name from the data if it's defined
*/

function getParkingName(data) {
  if (data.hasOwnProperty('name')) {
    return data.name;
  } else {
    return "";
  }
}

/*
  Other OpenStreetMap details shown in the parking page and used by the filters
*/

function parkingExtra(element) {
  const tags = element.tags || {};
  const number = (value) => { const n = parseInt(value, 10); return Number.isFinite(n) && n >= 0 ? n : null; };
  return {
    osm: element.type && element.id ? element.type + '/' + element.id : '',
    type: tags.parking || '',                // underground, multi-storey, surface, street_side…
    covered: tags.covered === 'yes',
    maxheight: tags.maxheight || '',
    maxstay: tags.maxstay || '',
    operator: tags.operator || '',
    website: /^https?:\/\//.test(tags.website || '') ? tags.website : '',
    disabled: number(tags['capacity:disabled']),
    charging: number(tags['capacity:charging']),
    wheelchair: tags.wheelchair || '',
    supervised: tags.supervised === 'yes',
    image: tags.image || '',
    commons: tags.wikimedia_commons || '',
    wikidata: tags.wikidata || ''
  };
}

/*
  Get all of the parkings in the searched area and get or calculate their associated data
*/

async function getParkingsData(searchPos, userPos, areaName, maxDistance, maxElements) {

  if (maxElements < 1) {
    maxElements = 10;
  }

  let searchRadius = maxDistance * 1000; // in meters

  if (searchRadius < 0.5) {
    searchRadius = 0.5;
  }
  // We only take nodes with the capacity tag because we don't have borders to get an surface used to get an approximation of this capacity

  // The query itself is built by the server (PHP/overpass.php)
  const params = { type: 'parkings', max: maxElements };
  if (areaName) {
    params.area = areaName;
  } else {
    params.lat = searchPos.lat;
    params.lng = searchPos.lng;
    params.radius = Math.round(searchRadius);
  }

  let data = [];

  try {
    const out = await osmData(params);
    let nbParkings = out.elements.length;


    for (let i = 0; i < nbParkings; i++) {
      let parking = {
        capacity: 0,
        nbFreeSlots: -1,
        fee: getFee(out.elements[i].tags),
        address: null,
        name: "",
        distance: -1,
        pos: { lat: 0.0, lng: 0.0 },
        paymentMethod: { card: -1, cash: -1 },
        openingHours: "non spécifié"
      };

      let surface = 0;

      if (out.elements[i].type == "area" || !out.elements[i].tags || out.elements[i].tags.amenity != "parking") {
        continue; // ignore the "area" elements used to filter the search
      }

      if (out.elements[i].type != "node") {
        // We consider that its position is at the the center of its area
        parking.pos.lat = (out.elements[i].bounds.maxlat + out.elements[i].bounds.minlat) / 2;
        parking.pos.lng = (out.elements[i].bounds.maxlon + out.elements[i].bounds.minlon) / 2;

        let x0 = { lat: out.elements[i].bounds.minlat, lng: out.elements[i].bounds.minlon };
        let x1 = { lat: out.elements[i].bounds.maxlat, lng: out.elements[i].bounds.maxlon };
        surface = getSurface(x0, x1);
      } else {
        parking.pos.lat = out.elements[i].lat;
        parking.pos.lng = out.elements[i].lon;
      }

      if (parking.pos.lat < -90 || parking.pos.lat > 90 || parking.pos.lng < -180 || parking.pos.lng > 180) {
        continue; // skip this parking since it's nto valid
      }

      if (out.elements[i].hasOwnProperty("tags")) {
        parking.paymentMethod = getPaymentMethod(out.elements[i].tags);
        if (parking.fee == -1) {
          // No "fee" tag: if a payment method is accepted, the parking is not free
          if (parking.paymentMethod.card == 1 || parking.paymentMethod.cash == 1) {
            parking.fee = 1;
          }
        }

        parking.capacity = getCapacity(out.elements[i].tags, surface);

        parking.name = getParkingName(out.elements[i].tags);

        if (userPos.lat != null && userPos.lng != null) {
          parking.distance = distMeters(parking.pos, userPos);
        }
        // if capacity is invalid then we skip the parking
        if (parking.capacity > 0) {
          data.push(parking);
        }
        parking.extra = parkingExtra(out.elements[i]);
        if (out.elements[i].tags.hasOwnProperty("opening_hours")) {
          parking.openingHours = out.elements[i].tags.opening_hours;
        } else {
          parking.openingHours = "non spécifié";
        }

      }
    }
    // Nearest parkings to the searched point first, and no more than asked
    if (searchPos.lat != null && searchPos.lng != null) {
      data.sort((a, b) => distMeters(a.pos, searchPos) - distMeters(b.pos, searchPos));
    }
    const result = data.slice(0, maxElements);
    result.source = out.source || 'overpass'; // "local", "overpass" or "nominatim"
    return result;
  }
  catch (error) {
    throw error;
  }
}

/*
  Number of each activity in a 500 m circle around a point (same order as in getNbOfAvailableSlots)
*/

async function countNearbyElements(pos) {
  try {
    const out = await osmData({ type: 'activity', lat: pos.lat, lng: pos.lng });
    return Array.isArray(out.counts) ? out.counts : null;
  } catch (err) {
    return null; // the estimate is then made from the size of the town
  }
}

/*
  Usual number of each activity within 500 m, by size of town.
  Used when the real counts can't be fetched (OpenStreetMap servers busy).
*/
function typicalCounts(population) {
  if (population > 500000) return [10, 2, 0, 1, 10, 0, 1, 6, 6, 10, 6];
  if (population > 50000) return [8, 1, 0, 0, 10, 0, 0, 3, 4, 5, 4];
  return [3, 0, 0, 0, 4, 0, 0, 1, 2, 1, 2];
}

/*
  Population of a city (optional: 0 when unknown)
*/

const cityPopulationCache = new Map();

async function getCityPopulation(city) {
  if (!city) {
    return 0;
  }
  if (!cityPopulationCache.has(city)) {
    const population = osmData({ type: 'population', city: city }).then((out) => out.population || 0).catch(() => 0);
    cityPopulationCache.set(city, population);
  }
  return cityPopulationCache.get(city);
}


/*
  Flatten x into [0, max[ (a higher speed reaches max faster)
*/

function flatten(x, max, speed) {
  const scaled = x * speed;
  return scaled / (1 + Math.abs(scaled) / max);
}

/*
  Return true during French school holidays (approximate dates, zone C)
*/

function isHolidays(date) {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return (month == 10 && day >= 21) || (month == 11 && day < 7) || (month == 12 && day >= 17) || (month == 1 && day < 3)
    || (month == 2 && day >= 18) || (month == 3 && day < 6) || (month == 4 && day >= 22) || (month == 5 && day < 9)
    || (month == 7 && day >= 8) || month == 8;
}

/*
  How busy each kind of place is, hour by hour (0 = nobody, 1 = rush).
  day: 0 = Sunday … 6 = Saturday. Shops are mostly closed on Sundays in France.
*/

const between = (h, from, to) => h >= from && h < to;
const ACTIVITY_CURVES = [
  // Restaurants: lunch and dinner
  (h) => between(h, 12, 14) || between(h, 19, 22) ? 1 : between(h, 11, 12) || between(h, 14, 15) || between(h, 18, 19) ? 0.5 : between(h, 7, 23) ? 0.15 : 0,
  // Schools, libraries, universities: week days
  (h, day) => (day === 0 ? 0 : day === 6 ? 0.3 : 1) * (between(h, 8, 18) ? 1 : between(h, 7, 8) || between(h, 18, 20) ? 0.4 : 0),
  // Hospitals: all day, visits in the afternoon
  (h) => between(h, 13, 20) ? 1 : between(h, 8, 13) ? 0.8 : 0.35,
  // Cinemas and theatres: evenings, and afternoons at the week end
  (h, day) => between(h, 19, 23) ? 1 : between(h, 14, 19) ? (day === 0 || day === 6 ? 0.8 : 0.35) : 0,
  // Shops: day time, more in the late afternoon and on Saturdays
  (h, day) => (day === 0 ? 0.2 : day === 6 ? 1.25 : 1) * (between(h, 15, 19) ? 1 : between(h, 10, 15) ? 0.75 : between(h, 9, 10) || between(h, 19, 20) ? 0.35 : 0),
  // Airports: from early morning to late evening
  (h) => between(h, 6, 22) ? 0.9 : 0.3,
  // Railway stations: commuting hours
  (h, day) => (day === 0 || day === 6 ? 0.6 : 1) * (between(h, 7, 10) || between(h, 17, 20) ? 1 : between(h, 6, 23) ? 0.5 : 0.05),
  // Tourism: day time, more at the week end
  (h, day) => (day === 0 || day === 6 ? 1.2 : 1) * (between(h, 10, 18) ? 1 : between(h, 8, 21) ? 0.4 : 0.1),
  // Leisure (sports, parks): evenings and week ends
  (h, day) => (day === 0 || day === 6 ? 1 : 0.6) * (between(h, 9, 21) ? (between(h, 17, 21) ? 1 : 0.7) : 0.05),
  // Offices: working hours on week days
  (h, day) => (day === 0 || day === 6 ? 0.05 : 1) * (between(h, 9, 12) || between(h, 14, 18) ? 1 : between(h, 8, 9) || between(h, 12, 14) || between(h, 18, 19) ? 0.6 : 0.03),
  // Other parkings nearby: they take some of the cars (negative)
  () => 1
];
// Weight of each kind of place (same order as the counts of PHP/overpass.php)
const ACTIVITY_IMPORTANCE = [0.5, 0.3, 1, 1, 1, 5, 0.7, 0.5, 1, 0.7, -0.8];
// Extra weight during the school holidays (tourism up, schools down)
const ACTIVITY_HOLIDAYS = [1, 0.3, 1, 1.1, 1, 1.2, 1.1, 1.6, 1.2, 0.85, 1];

/*
  Share of the parking that is taken (0.08 to 0.95) at an hour of a day,
  from the places within 500 m and the size of the town.
*/

function occupancyAt(counts, population, date, hour) {
  const day = date.getDay();
  const holidays = isHolidays(date);
  const town = population > 100 ? 1 + Math.min(population / 1000000, 2) * 0.5 : 1;
  let demand = 0;
  counts.forEach((count, i) => {
    const curve = ACTIVITY_CURVES[i] ? ACTIVITY_CURVES[i](hour, day) : 0;
    demand += ACTIVITY_IMPORTANCE[i] * curve * (holidays ? ACTIVITY_HOLIDAYS[i] : 1) * town * flatten(count, 10, 1);
  });
  // People living nearby leave their car at night: a parking is rarely empty
  const residents = hour < 7 || hour >= 20 ? 0.25 : 0.12;
  const occupancy = residents + flatten(Math.max(demand, 0), 1, 0.12) * (1 - residents);
  return Math.min(0.95, Math.max(0.08, occupancy));
}

/*
  Places within 500 m and town size of a parking (fetched once, kept on the parking)
*/

async function parkingActivity(parking) {
  if (!parking.activity) {
    parking.activity = (async () => {
      const population = await getCityPopulation(parking.address && parking.address.city);
      let counts = await countNearbyElements(parking.pos);
      const approximate = counts === null;
      if (approximate) {
        counts = typicalCounts(population);
      }
      return { counts, population, approximate };
    })();
  }
  return parking.activity;
}

/*
  Estimated number of free slots now
*/

async function getNbOfAvailableSlots(parking) {
  const activity = await parkingActivity(parking);
  parking.approximate = activity.approximate;
  const now = new Date();
  return Math.floor((1 - occupancyAt(activity.counts, activity.population, now, now.getHours())) * parking.capacity);
}

/*
  Estimated occupancy (0 to 1) of each hour of today, from 6:00 to 23:00
*/

async function occupancyProfile(parking) {
  const activity = await parkingActivity(parking);
  const today = new Date();
  const hours = [];
  for (let hour = 6; hour <= 23; hour++) {
    hours.push({ hour, occupancy: occupancyAt(activity.counts, activity.population, today, hour) });
  }
  return hours;
}
