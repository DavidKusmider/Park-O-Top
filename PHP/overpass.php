<?php
/*
	OpenStreetMap data for the map, fetched by the server (JSON).
	- type=parkings   : parkings around a point (lat, lng, radius in m) or in an area (area = name), max results
	- type=activity   : number of activities around a point (used to estimate the free slots)
	- type=population : population of a city (Nominatim)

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
const USER_AGENT = "ParkOTop/1.0 (parking search web app)";

/* Public Overpass servers, tried in this order (OVERPASS_SERVERS in .env can replace them) */
function overpass_servers(): array {
	$list = env('OVERPASS_SERVERS', 'https://overpass-api.de/api/interpreter,https://maps.mail.ru/osm/tools/overpass/api/interpreter,https://overpass.kumi.systems/api/interpreter,https://overpass.private.coffee/api/interpreter');
	return array_values(array_filter(array_map('trim', explode(',', $list))));
}

/* ---------- Small file cache ---------- */

function cache_file(string $key): string {
	$dir = rtrim(env('STORAGE_DIR', '/var/www/storage'), '/') . '/cache';
	if (!is_dir($dir)) {
		@mkdir($dir, 0770, true);
	}
	return $dir . '/' . sha1($key) . '.json';
}

/* Cached value, or null. With $maxAge = null, an old value is also returned (used when every server fails). */
function cache_get(string $key, ?int $maxAge) {
	$file = cache_file($key);
	if (!is_file($file) || ($maxAge !== null && time() - filemtime($file) > $maxAge)) {
		return null;
	}
	$value = json_decode((string) file_get_contents($file), true);
	return is_array($value) ? $value : null;
}

function cache_set(string $key, array $value): void {
	$file = cache_file($key);
	@file_put_contents($file . '.tmp', json_encode($value));
	@rename($file . '.tmp', $file);
}

/* ---------- HTTP ---------- */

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
	curl_close($curl);
	return [$status, $body === false ? '' : $body, $error];
}

/*
	Run an Overpass query on the first server that answers.
	Busy servers (429/502/503/504) are retried once; an answer that isn't JSON moves on to the next server.
*/
function overpass(string $query): ?array {
	$data = '[out:json][timeout:20];' . $query;
	$errors = [];
	foreach (overpass_servers() as $i => $server) {
		$host = parse_url($server, PHP_URL_HOST) ?: $server;
		for ($attempt = 0; $attempt < 2; $attempt++) {
			[$status, $body, $error] = http_post($server, ['data' => $data], 22);
			if ($status === 200) {
				$json = json_decode($body, true);
				if (isset($json['elements']) && is_array($json['elements'])) {
					return $json;
				}
				$errors[] = "$host: invalid answer";
				break;
			}
			$errors[] = "$host: " . ($status ?: $error);
			if (!in_array($status, [429, 502, 503, 504], true) || $attempt === 1) {
				break;
			}
			usleep($i === 0 ? 1000000 : 500000); // busy: wait a little, then retry once
		}
	}
	error_log('Overpass failed: ' . implode(' | ', $errors));
	return null;
}

/* Answer from the cache, else from Overpass (then cached), else from an old cache entry */
function cached_overpass(string $query, int $ttl): array {
	$cached = cache_get($query, $ttl);
	if ($cached !== null) {
		return $cached;
	}
	$json = overpass($query);
	if ($json !== null) {
		cache_set($query, $json);
		return $json;
	}
	$old = cache_get($query, null);
	if ($old !== null) {
		return $old;
	}
	json_response(['error' => 'Les serveurs OpenStreetMap sont surchargés. Réessayez dans un instant.'], 503);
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
		// Public parkings only. Nodes need a capacity tag (without borders, no surface to estimate it).
		$filter = '[amenity=parking][access!~"^(private|no)$"]';
		$area = trim((string) ($_GET['area'] ?? ''));
		if ($area !== '') {
			if (!preg_match("/^[\p{L}\d' -]{1,60}$/u", $area)) {
				json_response(['error' => 'Zone invalide'], 400);
			}
			// ["ref:INSEE"] keeps only French administrative areas (there are other "Paris" in the world)
			$prefix = 'area[name="' . $area . '"]["ref:INSEE"]->.searchArea;';
			$where = '(area.searchArea)';
		} else {
			// Rounded position (about 10 m): nearby searches share the same cache entry
			$lat = round(float_param('lat', -90, 90), 4);
			$lng = round(float_param('lng', -180, 180), 4);
			$radius = int_param('radius', 100, 10000, 1000);
			$prefix = '';
			$where = "(around:$radius,$lat,$lng)";
		}
		// More results than needed: some are dropped by the browser, then the nearest ones are kept
		$query = $prefix . "(way$filter$where;relation$filter$where;node$filter" . "[capacity]$where;);out tags bb " . ($max * 3) . ';';
		json_response(cached_overpass($query, PARKINGS_TTL));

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
		$around = "(around:500,$lat,$lng)";
		$query = implode('', array_map(fn($f) => "nwr$f$around;out count;", $filters));
		$json = cached_overpass($query, ACTIVITY_TTL);
		$counts = array_map(fn($e) => (int) ($e['tags']['total'] ?? 0), $json['elements']);
		json_response(['counts' => array_pad(array_slice($counts, 0, count($filters)), count($filters), 0)]);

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
		$url = rtrim(env('NOMINATIM_URL', 'https://nominatim.openstreetmap.org'), '/') . '/search?' . http_build_query([
			'countrycodes' => 'fr', 'format' => 'json', 'extratags' => 1, 'limit' => 1, 'city' => $city,
		]);
		$curl = curl_init($url);
		curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_USERAGENT => USER_AGENT]);
		$body = curl_exec($curl);
		curl_close($curl);
		$json = $body ? json_decode($body, true) : null;
		if (!is_array($json)) {
			json_response(['population' => 0]); // optional data: not cached, tried again next time
		}
		$result = ['population' => (int) ($json[0]['extratags']['population'] ?? 0)];
		cache_set($key, $result);
		json_response($result);

	default:
		json_response(['error' => 'Type inconnu'], 400);
}
