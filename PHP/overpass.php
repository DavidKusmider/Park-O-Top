<?php
/*
	OpenStreetMap data for the map, fetched by the server (JSON).
	- type=parkings   : parkings around a point (lat, lng, radius in m) or in an area (area = name), max results
	- type=activity   : number of activities around a point (used to estimate the free slots)
	- type=population : population of a city (Nominatim)

	When every Overpass server is busy, parkings come from Nominatim (the OpenStreetMap search engine,
	same data, separate servers). A server that just failed is skipped for a while, so a busy
	server only slows down one search.

	Why on the server:
	- answers are cached on disk, so a repeated search or estimate is instant
	  and the busy public Overpass servers get far fewer requests;
	- the browser only talks to this site (no errors from other servers in its console);
	- the query is built here from checked values (the browser can't send any query).
*/
require_once __DIR__ . '/config.php';
session_write_close(); // no session needed: don't block the user's other requests

const PARKINGS_TTL = 6 * 3600;       // parkings change rarely
const ACTIVITY_TTL = 7 * 24 * 3600;  // shops, offices… change even less
const POPULATION_TTL = 30 * 24 * 3600;
const ADDRESS_TTL = 7 * 24 * 3600;    // address typed in the search field
const NOMINATIM_PARKINGS_TTL = 3600; // fallback answer: Overpass is tried again after 1 h
const USER_AGENT = "ParkOTop/1.0 (parking search web app)";
const OVERPASS_BUDGET = 20;          // seconds for all Overpass servers together
const SERVER_PAUSE = 120;            // seconds a failing server is skipped

/* Public Overpass servers, tried in this order (OVERPASS_SERVERS in .env can replace them) */
function overpass_servers(): array {
	$list = env('OVERPASS_SERVERS', 'https://overpass-api.de/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter');
	return array_values(array_filter(array_map('trim', explode(',', $list))));
}

/* ---------- HTTP ---------- */

function http_get(string $url, int $timeout) {
	$curl = curl_init($url);
	curl_setopt_array($curl, [
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_TIMEOUT => $timeout,
		CURLOPT_CONNECTTIMEOUT => 4,
		CURLOPT_USERAGENT => USER_AGENT,
		CURLOPT_HTTPHEADER => ['Accept: application/json', 'Accept-Language: fr'],
	]);
	$body = curl_exec($curl);
	$status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
	return $status === 200 && $body ? json_decode($body, true) : null;
}

function http_post(string $url, array $fields, int $timeout): array {
	$curl = curl_init($url);
	curl_setopt_array($curl, [
		CURLOPT_RETURNTRANSFER => true,
		CURLOPT_POST => true,
		CURLOPT_POSTFIELDS => http_build_query($fields),
		CURLOPT_TIMEOUT => $timeout,
		CURLOPT_CONNECTTIMEOUT => 5,
		CURLOPT_USERAGENT => USER_AGENT,
		CURLOPT_HTTPHEADER => ['Accept: application/json'],
	]);
	$body = curl_exec($curl);
	$status = (int) curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
	$error = $body === false ? curl_error($curl) : '';
	return [$status, $body === false ? '' : $body, $error];
}

/*
	Run an Overpass query on the first server that answers.
	Busy servers (429/502/503/504) are retried once; an answer that isn't JSON moves on to the next server.
*/
function overpass(string $query): ?array {
	$data = '[out:json][timeout:15];' . $query;
	$errors = [];
	$start = microtime(true);
	foreach (overpass_servers() as $server) {
		$host = parse_url($server, PHP_URL_HOST) ?: $server;
		$pauseKey = 'down:' . $server;
		if (cache_get($pauseKey, SERVER_PAUSE) !== null) {
			$errors[] = "$host: skipped (failed recently)";
			continue;
		}
		for ($attempt = 0; $attempt < 2; $attempt++) {
			$left = (int) floor(OVERPASS_BUDGET - (microtime(true) - $start));
			if ($left < 3) {
				break 2; // no time left: the caller uses its fallback
			}
			[$status, $body, $error] = http_post($server, ['data' => $data], min(16, $left));
			if ($status === 200) {
				$json = json_decode($body, true);
				if (isset($json['elements']) && is_array($json['elements'])) {
					return $json;
				}
				$errors[] = "$host: invalid answer";
				break;
			}
			$errors[] = "$host: " . ($status ?: $error);
			if ($status !== 429 || $attempt === 1) {
				break; // only "too many requests" is worth a second try on the same server
			}
			usleep(1000000);
		}
		cache_set($pauseKey, ['until' => time() + SERVER_PAUSE]);
	}
	error_log('Overpass failed: ' . implode(' | ', $errors));
	return null;
}

/* ---------- Nominatim (fallback for the parkings) ---------- */

/*
	Countries where addresses and towns are searched (.env SEARCH_COUNTRIES, ISO codes separated by commas,
	e.g. "fr,be,ch"; empty: the whole world). Default: France.
*/
function search_countries(): string {
	// Not set: France. Set but empty: the whole world.
	$value = getenv('SEARCH_COUNTRIES');
	$codes = array_filter(array_map('trim', explode(',', strtolower($value === false ? 'fr' : $value))), fn($c) => preg_match('/^[a-z]{2}$/', $c));
	return implode(',', $codes);
}

/* Nominatim parameters limited to the chosen countries */
function in_countries(array $params): array {
	$countries = search_countries();
	return $countries === '' ? $params : $params + ['countrycodes' => $countries];
}

function nominatim_url(array $params): string {
	return rtrim(env('NOMINATIM_URL', 'https://nominatim.openstreetmap.org'), '/') . '/search?' . http_build_query($params);
}

/* Nominatim allows 1 request per second: wait for our turn (shared by all PHP processes) */
function nominatim_wait(): void {
	$lock = fopen(cache_file('nominatim-lock'), 'c+');
	if ($lock === false) {
		return;
	}
	flock($lock, LOCK_EX);
	$last = (float) stream_get_contents($lock);
	$wait = $last + 1.05 - microtime(true);
	if ($wait > 0) {
		usleep((int) ($wait * 1000000));
	}
	ftruncate($lock, 0);
	rewind($lock);
	fwrite($lock, (string) microtime(true));
	flock($lock, LOCK_UN);
	fclose($lock);
}

function nominatim(array $params): ?array {
	nominatim_wait();
	$json = http_get(nominatim_url($params + ['format' => 'jsonv2']), 10);
	return is_array($json) ? $json : null;
}

/*
	Parkings in a box [south, west, north, east], in the same shape as an Overpass answer.
	Nominatim gives at most 50 places, sorted by importance.
*/
function nominatim_parkings(array $box): ?array {
	[$south, $west, $north, $east] = $box;
	$places = nominatim([
		'amenity' => 'parking', 'extratags' => 1, 'limit' => 50, 'bounded' => 1,
		'viewbox' => "$west,$north,$east,$south",
	]);
	if ($places === null) {
		return null;
	}
	$elements = [];
	foreach ($places as $place) {
		if (($place['category'] ?? '') !== 'amenity' || ($place['type'] ?? '') !== 'parking') {
			continue;
		}
		$tags = is_array($place['extratags'] ?? null) ? $place['extratags'] : [];
		if (preg_match('/^(private|no)$/', $tags['access'] ?? '')) {
			continue;
		}
		$tags['amenity'] = 'parking';
		if (($place['name'] ?? '') !== '') {
			$tags['name'] = $place['name'];
		}
		$element = ['type' => $place['osm_type'] ?? 'node', 'id' => (int) ($place['osm_id'] ?? 0), 'tags' => $tags];
		if ($element['type'] === 'node') {
			if (!isset($tags['capacity'])) {
				continue; // same rule as the Overpass query: a point without capacity can't be estimated
			}
			$element['lat'] = (float) $place['lat'];
			$element['lon'] = (float) $place['lon'];
		} else {
			$bb = array_map('floatval', $place['boundingbox'] ?? [0, 0, 0, 0]);
			$element['bounds'] = ['minlat' => $bb[0], 'maxlat' => $bb[1], 'minlon' => $bb[2], 'maxlon' => $bb[3]];
		}
		$elements[] = $element;
	}
	return ['elements' => $elements, 'source' => 'nominatim'];
}

/* Box around a point, $radius in meters */
function box_around(float $lat, float $lng, int $radius): array {
	$dLat = $radius / 111320;
	$dLng = $radius / (111320 * max(0.1, cos(deg2rad($lat))));
	return [$lat - $dLat, $lng - $dLng, $lat + $dLat, $lng + $dLng];
}

/* Box of a French town, from its name */
function town_box(string $name): ?array {
	$key = 'townbox:' . mb_strtolower($name);
	$cached = cache_get($key, POPULATION_TTL);
	if ($cached !== null) {
		return $cached;
	}
	$places = nominatim(in_countries(['city' => $name, 'limit' => 1]));
	if (empty($places[0]['boundingbox'])) {
		return null;
	}
	$bb = array_map('floatval', $places[0]['boundingbox']);
	$box = [$bb[0], $bb[2], $bb[1], $bb[3]];
	cache_set($key, $box);
	return $box;
}

/*
	Answer from the cache, else from Overpass (then cached), else from $fallback (cached 1 h),
	else from an old cache entry.
*/
function cached_overpass(string $query, int $ttl, ?callable $fallback = null): array {
	$cached = cache_get($query, $ttl);
	if ($cached !== null) {
		return $cached;
	}
	$fallbackKey = 'fallback:' . $query;
	$recent = $fallback ? cache_get($fallbackKey, NOMINATIM_PARKINGS_TTL) : null;
	if ($recent !== null) {
		return $recent;
	}
	$json = overpass($query);
	if ($json !== null) {
		cache_set($query, $json);
		return $json;
	}
	$json = $fallback ? $fallback() : null;
	if ($json !== null) {
		cache_set($fallbackKey, $json);
		return $json;
	}
	$old = cache_get($query, null);
	if ($old !== null) {
		return $old;
	}
	json_response(['error' => 'Les serveurs OpenStreetMap sont surchargés. Réessayez dans un instant.'], 503);
}

/* ---------- Local OpenStreetMap data (imported with the osm-import tool) ---------- */

const LOCAL_PARKING = 10;

/* True when an imported extract covers this point (false if nothing was imported or the database is down) */
function local_covers(float $lat, float $lng): bool {
	try {
		// The rectangle first (fast), then the exact border of the region when the import has it
		$row = db_query(
			'SELECT 1 FROM OsmAreas WHERE ? BETWEEN minLat AND maxLat AND ? BETWEEN minLng AND maxLng
			 AND (shape IS NULL OR ST_Contains(shape, ST_GeomFromText(?))) LIMIT 1',
			'dds', [$lat, $lng, sprintf('POINT(%.7F %.7F)', $lng, $lat)]
		)->get_result()->fetch_row();
		return $row !== null;
	} catch (DatabaseUnavailable | mysqli_sql_exception $e) {
		return false; // no import yet (missing table) or no database
	}
}

/* Distance in meters, for SQL: rows of a box, then exact circle */
const DISTANCE_SQL = '6371000 * 2 * ASIN(SQRT(POW(SIN(RADIANS(lat - ?) / 2), 2) + COS(RADIANS(?)) * COS(RADIANS(lat)) * POW(SIN(RADIANS(lng - ?) / 2), 2)))';

/*
	Public parkings from the local tables, in the shape of an Overpass answer.
	$center + $radius: a circle; else the whole box.
*/
function local_parkings(array $box, ?array $center, int $radius, int $limit): array {
	[$south, $west, $north, $east] = $box;
	$distance = $center ? DISTANCE_SQL : '0';
	$params = $center ? [$center[0], $center[0], $center[1]] : [];
	$sql = "SELECT osmType, osmId, lat, lng, minLat, minLng, maxLat, maxLng, tags, $distance AS distance
		FROM OsmFeatures
		WHERE category = ? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?
		  AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(tags, '$.access')), '') NOT IN ('private', 'no')
		  AND (osmType <> 'node' OR JSON_EXTRACT(tags, '$.capacity') IS NOT NULL)"
		. ($center ? ' HAVING distance <= ?' : '') . ' ORDER BY distance LIMIT ?';
	$params = array_merge($params, [LOCAL_PARKING, $south, $north, $west, $east], $center ? [$radius] : [], [$limit]);
	$types = ($center ? 'ddd' : '') . 'idddd' . ($center ? 'i' : '') . 'i';
	$elements = [];
	foreach (db_query($sql, $types, $params)->get_result() as $row) {
		$element = ['type' => $row['osmType'], 'id' => (int) $row['osmId'], 'tags' => json_decode($row['tags'] ?? '{}', true) ?: []];
		if ($row['osmType'] === 'node') {
			$element['lat'] = (float) $row['lat'];
			$element['lon'] = (float) $row['lng'];
		} else {
			$element['bounds'] = ['minlat' => (float) $row['minLat'], 'minlon' => (float) $row['minLng'], 'maxlat' => (float) $row['maxLat'], 'maxlon' => (float) $row['maxLng']];
		}
		$elements[] = $element;
	}
	return ['elements' => $elements, 'source' => 'local'];
}

/* Number of features of each activity category within $radius meters */
function local_activity_counts(float $lat, float $lng, int $radius, int $categories): array {
	$box = box_around($lat, $lng, $radius);
	$sql = 'SELECT category, COUNT(*) FROM OsmFeatures
		WHERE category < ? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? AND ' . DISTANCE_SQL . ' <= ?
		GROUP BY category';
	$counts = array_fill(0, $categories, 0);
	$result = db_query($sql, 'idddddddi', [$categories, $box[0], $box[2], $box[1], $box[3], $lat, $lat, $lng, $radius])->get_result();
	foreach ($result as $row) {
		$counts[(int) $row['category']] = (int) $row['COUNT(*)'];
	}
	return $counts;
}

/* ---------- Photos ---------- */

const PHOTO_TTL = 24 * 3600; // Mapillary links expire after a few days

/* "File:Parking.jpg", a Commons URL or a bare file name -> "Parking.jpg" (null if it isn't one) */
function commons_file(string $value): ?string {
	if ($value === '' || strlen($value) > 300 || preg_match('/[\x00-\x1f<>"{}|]/', $value)) {
		return null;
	}
	if (preg_match('~^https?://(commons\.wikimedia\.org/wiki/|upload\.wikimedia\.org/.*/)(File:)?([^/?#]+)$~i', $value, $m)) {
		$value = rawurldecode($m[3]);
	}
	$value = preg_replace('/^(File|Fichier|Image):/i', '', $value);
	return preg_match('/\.(jpe?g|png|webp|gif|tiff?)$/i', $value) ? str_replace(' ', '_', $value) : null;
}

function commons_photo(string $file): array {
	$name = rawurlencode($file);
	return [
		'url' => "https://commons.wikimedia.org/wiki/Special:FilePath/$name?width=800",
		'link' => "https://commons.wikimedia.org/wiki/File:$name",
		'credit' => 'Wikimedia Commons',
	];
}

function find_photo(float $lat, float $lng, string $commons, string $wikidata, string $image): array {
	// 1. Photo named in the OpenStreetMap tags
	$file = commons_file($commons) ?? commons_file($image);
	if ($file) {
		return commons_photo($file);
	}
	// 2. Photo of the Wikidata item (property P18)
	if (preg_match('/^Q\d{1,12}$/', $wikidata)) {
		$json = http_get("https://www.wikidata.org/wiki/Special:EntityData/$wikidata.json", 6);
		$value = $json['entities'][$wikidata]['claims']['P18'][0]['mainsnak']['datavalue']['value'] ?? null;
		if (is_string($value) && ($file = commons_file($value))) {
			return commons_photo($file);
		}
	}
	// 3. Street-level photo taken within about 40 m (needs a free Mapillary token)
	$token = env('MAPILLARY_TOKEN');
	if ($token !== '') {
		[$south, $west, $north, $east] = box_around($lat, $lng, 40);
		$json = http_get('https://graph.mapillary.com/images?' . http_build_query([
			'access_token' => $token,
			'fields' => 'id,thumb_1024_url,captured_at,creator',
			'bbox' => "$west,$south,$east,$north",
			'limit' => 5,
		]), 6);
		foreach ($json['data'] ?? [] as $photo) {
			if (!empty($photo['thumb_1024_url']) && str_starts_with($photo['thumb_1024_url'], 'https://')) {
				$date = isset($photo['captured_at']) ? date('m/Y', (int) ($photo['captured_at'] / 1000)) : '';
				return [
					'url' => $photo['thumb_1024_url'],
					'link' => 'https://www.mapillary.com/app/?pKey=' . rawurlencode((string) $photo['id']),
					'credit' => 'Mapillary' . (isset($photo['creator']['username']) ? ' · ' . $photo['creator']['username'] : '') . ($date ? " · $date" : ''),
				];
			}
		}
	}
	// 4. Photo hosted elsewhere: only a link (the page doesn't load images from unknown sites)
	if (preg_match('~^https://[^\s<>"]{5,490}$~', $image)) {
		return ['url' => null, 'link' => $image, 'credit' => parse_url($image, PHP_URL_HOST) ?: ''];
	}
	return ['url' => null];
}

function cache_set_and_return(string $key, array $value): array {
	cache_set($key, $value);
	return $value;
}

/* ---------- Checked parameters ---------- */

function float_param(string $name, float $min, float $max): float {
	$value = filter_var($_GET[$name] ?? '', FILTER_VALIDATE_FLOAT);
	if ($value === false || $value < $min || $value > $max) {
		json_response(['error' => "Paramètre $name invalide"], 400);
	}
	return $value;
}

function int_param(string $name, int $min, int $max, int $default): int {
	$value = filter_var($_GET[$name] ?? $default, FILTER_VALIDATE_INT);
	return ($value === false) ? $default : max($min, min($max, $value));
}

/* ---------- Requests ---------- */

switch ($_GET['type'] ?? '') {
	case 'parkings':
		$max = int_param('max', 1, 100, 10);
		// Protects the public servers: at most 60 parking searches per address and per 10 minutes
		$wait = throttle('osm:' . client_ip(), 60, 600);
		if ($wait > 0) {
			json_response(['error' => wait_message($wait, 'Trop de recherches')], 429);
		}
		// Public parkings only. Nodes need a capacity tag (without borders, no surface to estimate it).
		$filter = '[amenity=parking][access!~"^(private|no)$"]';
		$area = trim((string) ($_GET['area'] ?? ''));
		if ($area !== '') {
			if (!preg_match("/^[\p{L}\d' -]{1,60}$/u", $area)) {
				json_response(['error' => 'Zone invalide'], 400);
			}
			// In France, ["ref:INSEE"] keeps only French administrative areas (there are other "Paris" in the world)
			$prefix = 'area[name="' . $area . '"]' . (search_countries() === 'fr' ? '["ref:INSEE"]' : '["boundary"="administrative"]') . '->.searchArea;';
			$where = '(area.searchArea)';
			$fallback = function () use ($area) {
				$box = town_box($area);
				return $box ? nominatim_parkings($box) : null;
			};
		} else {
			// Rounded position (about 10 m): nearby searches share the same cache entry
			$lat = round(float_param('lat', -90, 90), 4);
			$lng = round(float_param('lng', -180, 180), 4);
			$radius = int_param('radius', 100, 10000, 1000);
			$prefix = '';
			$where = "(around:$radius,$lat,$lng)";
			$fallback = fn() => nominatim_parkings(box_around($lat, $lng, $radius));
		}
		// Imported data first: instant, and no public server involved
		if ($area !== '') {
			$box = town_box($area);
			if ($box && local_covers(($box[0] + $box[2]) / 2, ($box[1] + $box[3]) / 2)) {
				json_response(local_parkings($box, null, 0, $max * 3));
			}
		} elseif (local_covers($lat, $lng)) {
			json_response(local_parkings(box_around($lat, $lng, $radius), [$lat, $lng], $radius, $max * 3));
		}
		// More results than needed: some are dropped by the browser, then the nearest ones are kept
		$query = $prefix . "(way$filter$where;relation$filter$where;node$filter" . "[capacity]$where;);out tags bb " . ($max * 3) . ';';
		json_response(cached_overpass($query, PARKINGS_TTL, $fallback));

	case 'activity':
		// Rounded position (about 100 m): the activities in a 500 m circle barely change
		$lat = round(float_param('lat', -90, 90), 3);
		$lng = round(float_param('lng', -180, 180), 3);
		// Same order as the activities in JS/getParkingData.js
		$filters = [
			'[amenity~"^(restaurant|fast_food|food_court)$"]',
			'[amenity~"^(college|library|music_school|university)$"]',
			'[amenity=hospital]',
			'[amenity~"^(cinema|theatre)$"]',
			'[shop]',
			'[aeroway=aerodrome]',
			'[railway=station]',
			'[tourism]',
			'[leisure]',
			'[office]',
			'[amenity=parking]',
		];
		if (local_covers($lat, $lng)) {
			json_response(['counts' => local_activity_counts($lat, $lng, 500, count($filters)), 'source' => 'local']);
		}
		$around = "(around:500,$lat,$lng)";
		$query = implode('', array_map(fn($f) => "nwr$f$around;out count;", $filters));
		$cached = cache_get($query, ACTIVITY_TTL);
		$json = $cached ?? overpass($query);
		if ($json === null) {
			// Optional data: the browser then makes a rougher estimate
			json_response(['counts' => null]);
		}
		if ($cached === null) {
			cache_set($query, $json);
		}
		$counts = array_map(fn($e) => (int) ($e['tags']['total'] ?? 0), $json['elements']);
		json_response(['counts' => array_pad(array_slice($counts, 0, count($filters)), count($filters), 0)]);

	// Address typed in the search field -> position (France only). Done here rather than in the browser:
	// the answers are shared through the cache and the calls are spaced as Nominatim asks.
	case 'address':
		// Markup characters are never part of an address
		$q = trim(preg_replace('/[\x00-\x1f<>"]+/u', ' ', (string) ($_GET['q'] ?? '')) ?? '');
		if ($q === '' || mb_strlen($q) > 200) {
			json_response(['notFound' => true]);
		}
		$key = 'address:' . mb_strtolower($q);
		$cached = cache_get($key, ADDRESS_TTL);
		if ($cached !== null) {
			json_response($cached);
		}
		$wait = throttle('address:' . client_ip(), 60, 600);
		if ($wait > 0) {
			json_response(['error' => wait_message($wait, 'Trop de recherches d\'adresse')], 429);
		}
		$json = nominatim(in_countries(['limit' => 1, 'q' => $q]));
		if ($json === null) {
			json_response(['error' => 'La recherche d\'adresse ne répond pas, réessayez dans quelques instants.'], 503);
		}
		$result = isset($json[0]['lat'], $json[0]['lon'])
			? ['lat' => (float) $json[0]['lat'], 'lng' => (float) $json[0]['lon'], 'label' => (string) ($json[0]['display_name'] ?? $q)]
			: ['notFound' => true];
		cache_set($key, $result);
		json_response($result);

	case 'population':
		$city = trim((string) ($_GET['city'] ?? ''));
		if ($city === '' || !preg_match("/^[\p{L}\d' -]{1,80}$/u", $city)) {
			json_response(['population' => 0]);
		}
		$key = 'population:' . mb_strtolower($city);
		$cached = cache_get($key, POPULATION_TTL);
		if ($cached !== null) {
			json_response($cached);
		}
		$json = nominatim(in_countries(['extratags' => 1, 'limit' => 1, 'city' => $city]));
		if ($json === null) {
			json_response(['population' => 0]); // optional data: not cached, tried again next time
		}
		$result = ['population' => (int) ($json[0]['extratags']['population'] ?? 0)];
		cache_set($key, $result);
		json_response($result);

	// Areas imported with the osm-import tool (answered from MySQL, without public servers)
	case 'coverage':
		try {
			$rows = db_query('SELECT name, minLat, minLng, maxLat, maxLng, features, importedAt FROM OsmAreas ORDER BY name')->get_result()->fetch_all(MYSQLI_ASSOC);
		} catch (DatabaseUnavailable | mysqli_sql_exception $e) {
			$rows = []; // nothing imported yet
		}
		json_response(['areas' => array_map(fn($r) => [
			'name' => $r['name'],
			'box' => [(float) $r['minLat'], (float) $r['minLng'], (float) $r['maxLat'], (float) $r['maxLng']],
			'features' => (int) $r['features'],
			'importedAt' => $r['importedAt'],
		], $rows), 'countries' => search_countries()]);

	// Photo of a parking: OpenStreetMap tags (Wikimedia Commons, Wikidata), else Mapillary street-level photos
	case 'photo':
		$lat = round(float_param('lat', -90, 90), 5);
		$lng = round(float_param('lng', -180, 180), 5);
		$commons = trim((string) ($_GET['commons'] ?? ''));
		$wikidata = trim((string) ($_GET['wikidata'] ?? ''));
		$image = trim((string) ($_GET['image'] ?? ''));
		$key = "photo:$lat,$lng|$commons|$wikidata|$image";
		$cached = cache_get($key, PHOTO_TTL);
		if ($cached !== null) {
			json_response($cached);
		}
		$wait = throttle('photo:' . client_ip(), 120, 600);
		if ($wait > 0) {
			json_response(['error' => wait_message($wait, 'Trop de photos demandées')], 429);
		}
		json_response(cache_set_and_return($key, find_photo($lat, $lng, $commons, $wikidata, $image)));

	default:
		json_response(['error' => 'Type inconnu'], 400);
}
