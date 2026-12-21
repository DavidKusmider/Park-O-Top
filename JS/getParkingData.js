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
  Get all of the parkings in the searched area and get or calculate their associated data
*/

async function getParkingsData(searchPos, userPos, areaName, maxDistance, maxElements) {
  // Progress shown over the map (setSearchMessage is defined in map.js)
  const status = (text) => { if (typeof setSearchMessage === 'function') setSearchMessage(text, 'loading'); };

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
    status("Recherche des parkings…");
    const out = await osmData(params);
    let nbParkings = out.elements.length;

    status("Traitement des données…");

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
    return data.slice(0, maxElements);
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
  Flatten the given data so that it's between 0 and max. And change the curve slope by changing the speed arguments (a higher speed means a faster convergence to max)
*/

function flatten(x, max, speed) {
  let newX = x * speed;
  let result = (newX / (1 + (Math.abs(newX) / max)));
  if (x < 0) {
    result *= -1;
  }
  return result
}

/*
  Get the time period (morning, noon,...) from the given hour of the day
*/

function getTimePeriod(hour) {

  /*
  9 - 11 morning
  11 - 14 noon
  14 - 18 afternoon
  18 - 21 evening
  21 - 3 night
  */

  if (hour >= 9) {
    if (hour >= 11) {
      if (hour >= 14) {
        if (hour >= 18) {
          if (hour >= 21) {
            return "night";
          }
          else {
            return "evening";
          }
        }
        else {
          return "afternoon";
        }
      }
      else {
        return "noon";
      }
    }
    else {
      return "morning";
    }
  } else if (hour <= 3) {
    return "night";
  } else {
    return "ignore";
  }
}

/*
  Return true if we are during school holidays in France (approximate dates, zone C)
*/

function isHolidays(date) {
  if ((date.month == 10 && date.day >= 21)
    || (date.month == 11 && date.day < 7)
    || (date.month == 12 && date.day >= 17)
    || (date.month == 1 && date.day < 3)
    || (date.month == 2 && date.day >= 18)
    || (date.month == 3 && date.day < 6)
    || (date.month == 4 && date.day >= 22)
    || (date.month == 5 && date.day < 9)
    || (date.month == 7 && date.day >= 8)
    || (date.month == 8)) {
    return true;
  }
  return false;
}

/*
  Get the weight of an element by using its data. We use the population density, the opening hours and the default weight of the object.
  The date is also used, for instance during holidays there is more tourists, so touristic activities will get a higher weight
*/

function getWeight(population, currentDate, holidays_ratio, openingHours, importance) {
  let weight = 1;

  if (openingHours[getTimePeriod(currentDate.hour)] == false) {
    weight += 0.1;
  }

  //holidays ratio : 0 means that the date has no influence whereas 1 means that this place is only open during holidays. Values between 0 and 1 are accepted and gives the increase rate depending on if we are during holidays or not
  if (isHolidays(currentDate)) {
    if (holidays_ratio > 0.0)
      weight += importance * holidays_ratio;
  } else if (holidays_ratio > 0.0) {
    weight *= (1 - holidays_ratio);
  }

  // for area with a very low density, there isn't a big difference between 10 and 100 inhabitants. And if population <= 0 then that's an error so we should not use it in our calculations
  if (population > 100) {
    weight += (population / 1000000);
  }
  weight *= Math.abs(importance);
  weight = flatten(weight, 1, 1);
  if (importance < 0) {
    weight *= -1;
  }
  return weight;
}

/*
  Calculate the availability of a parking, which is number between 0 (full) and 1 (empty)
*/

function getAvailability(data) {
  let availability = 0.0;

  // for each activity types (shops, ...), we add its associated value (weight * number of occurrences) to the final score (unavailability here)
  for (const e of data) {
    // We flatten x because, for instance, it doesn't make a lot of difference if there are 1 or 3 shops, especially since we don't know how big those shops are, so we want to limit the value between 0 and 10, to avoid getting way too big values
    availability += e.weight * flatten(e.count, 10, 1);
  }

  // Flatten the result, so that it stays in [0,1]
  availability = 1 - flatten(availability, 1, 0.1);

  // Readjust the values (we rarely have an empty or a completely full parking)
  if (availability < 0.1) {
    availability = 0.1;
  } else if (availability > 0.9) {
    availability = 0.9;
  }

  return availability;
}

/*
  Predict the number of available slots in the given parking
*/

async function getNbOfAvailableSlots(parking) {
  let capacity = parking.capacity;
  let searchPos = parking.pos;
  let date = new Date();
  let currentDate = { hour: date.getHours(), month: date.getMonth() + 1, day: date.getDate() }; // months from 1 to 12, like isHolidays()

  // Optional: the population of the city gives a more accurate value (never throws).
  // The address of the parking is already known (shown in the details), so no extra request is needed.
  const cityPopulation = await getCityPopulation(parking.address && parking.address.city);

  // [Overpass filter, holidays ratio, opening hours, importance] of each activity
  const always = { morning: true, noon: true, afternoon: true, evening: true, night: true };
  const day = { morning: true, noon: true, afternoon: true, evening: true, night: false };
  const activities = [
    ['[amenity~"^(restaurant|fast_food|food_court)$"]', 0.0, { morning: false, noon: true, afternoon: false, evening: true, night: false }, 0.5],
    ['[amenity~"^(college|library|music_school|university)$"]', 0.0, day, 0.3], // we don't consider that it's closed during week-end here
    ['[amenity=hospital]', 0.0, always, 1],
    ['[amenity~"^(cinema|theatre)$"]', 0.0, day, 1],
    ['[shop]', 0.0, day, 1],
    ['[aeroway=aerodrome]', 0.2, always, 5],
    ['[railway=station]', 0.2, day, 0.7],
    ['[tourism]', 0.8, { morning: true, noon: true, afternoon: true, evening: false, night: false }, 0.5],
    ['[leisure]', 0.0, day, 1],
    ['[office]', 0.0, { morning: true, noon: false, afternoon: true, evening: false, night: false }, 0.7],
    ['[amenity=parking]', 0.0, always, -0.8]
  ];

  // One request for the 11 activities (the filters themselves are in PHP/overpass.php)
  let counts = await countNearbyElements(searchPos);
  parking.approximate = counts === null;
  if (counts === null) {
    counts = typicalCounts(cityPopulation);
  }
  const data = activities.map((a, i) => ({
    weight: getWeight(cityPopulation, currentDate, a[1], a[2], a[3]),
    count: counts[i]
  }));

  const availability = getAvailability(data);
  return Math.floor(availability * capacity);
}
