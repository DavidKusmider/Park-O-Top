<?php
/*
	Load the OpenStreetMap features filtered by osmium (GeoJSON sequence files) into MySQL.
	Usage: php load.php <data folder> <number of files>

	Tables (replaced at once at the end, so the site never sees a half-loaded import):
	- OsmFeatures: one row per feature and category (parking, shop, office…), with its center, bounds and,
	  for parkings, the tags shown on the site;
	- OsmAreas: the areas covered by the imported files (the site only answers from local data inside them).
*/

const PARKING = 10;
const BATCH = 1000;

/* Category of each activity, in the same order as PHP/overpass.php and JS/getParkingData.js */
function categories(array $tags): array {
	$amenity = $tags['amenity'] ?? '';
	$found = [];
	if (in_array($amenity, ['restaurant', 'fast_food', 'food_court'], true)) $found[] = 0;
	if (in_array($amenity, ['college', 'library', 'music_school', 'university'], true)) $found[] = 1;
	if ($amenity === 'hospital') $found[] = 2;
	if (in_array($amenity, ['cinema', 'theatre'], true)) $found[] = 3;
	if (isset($tags['shop'])) $found[] = 4;
	if (($tags['aeroway'] ?? '') === 'aerodrome') $found[] = 5;
	if (($tags['railway'] ?? '') === 'station') $found[] = 6;
	if (isset($tags['tourism'])) $found[] = 7;
	if (isset($tags['leisure'])) $found[] = 8;
	if (isset($tags['office'])) $found[] = 9;
	if ($amenity === 'parking') $found[] = PARKING;
	return $found;
}

/* Tags kept for parkings (what the site shows) */
const PARKING_TAGS = ['name', 'capacity', 'fee', 'access', 'parking', 'opening_hours', 'operator', 'maxheight',
	'payment:cash', 'payment:coins', 'payment:credit_card', 'payment:debit_card', 'amenity', 'covered', 'maxstay', 'wheelchair',
	'capacity:disabled', 'capacity:charging', 'supervised', 'website', 'image', 'wikimedia_commons', 'wikidata'];

/* Bounds of any GeoJSON geometry: [minLat, minLng, maxLat, maxLng] */
function bounds(array $coordinates, ?array &$box = null): array {
	$box ??= [INF, INF, -INF, -INF];
	if (isset($coordinates[0]) && !is_array($coordinates[0])) {
		[$lng, $lat] = $coordinates;
		$box = [min($box[0], $lat), min($box[1], $lng), max($box[2], $lat), max($box[3], $lng)];
		return $box;
	}
	foreach ($coordinates as $part) {
		bounds($part, $box);
	}
	return $box;
}

function env_value(string $name, string $default = ''): string {
	$value = getenv($name);
	return ($value === false || $value === '') ? $default : $value;
}

[$script, $folder, $count] = $argv + [null, '/data', '1'];

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
$db = new mysqli(env_value('DB_HOST', 'db'), env_value('MYSQL_USER'), env_value('MYSQL_PASSWORD'), env_value('MYSQL_DATABASE', 'usersdata'));
$db->set_charset('utf8mb4');

/* Tables of an import (the unique key drops the features found in 2 neighbouring extracts) */
function create_tables(mysqli $db, string $suffix): void {
	$db->query("CREATE TABLE IF NOT EXISTS OsmFeatures$suffix (
		id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
		category TINYINT UNSIGNED NOT NULL,
		osmType ENUM('node', 'way', 'relation') NOT NULL,
		osmId BIGINT UNSIGNED NOT NULL,
		lat DOUBLE NOT NULL,
		lng DOUBLE NOT NULL,
		minLat DOUBLE NOT NULL, minLng DOUBLE NOT NULL, maxLat DOUBLE NOT NULL, maxLng DOUBLE NOT NULL,
		tags JSON NULL,
		KEY idx_category_position (category, lat, lng),
		UNIQUE KEY uniq_feature (category, osmType, osmId)
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
	$db->query("CREATE TABLE IF NOT EXISTS OsmAreas$suffix (
		id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
		name VARCHAR(200) NOT NULL,
		minLat DOUBLE NOT NULL, minLng DOUBLE NOT NULL, maxLat DOUBLE NOT NULL, maxLng DOUBLE NOT NULL,
		shape MULTIPOLYGON NULL,
		features INT UNSIGNED NOT NULL,
		importedAt DATETIME NOT NULL
	) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/*
	Border of a Geofabrik region (.poly file: rings of "lon lat" lines, a "!" before a hole)
	as WKT MULTIPOLYGON, or null.
*/
function poly_to_wkt(string $file): ?string {
	$lines = @file($file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
	if (!$lines) {
		return null;
	}
	$polygons = [];
	$ring = null;
	$hole = false;
	foreach (array_slice($lines, 1) as $line) {
		$line = trim($line);
		if ($line === 'END') {
			if ($ring === null) {
				break; // end of the file
			}
			if (count($ring) >= 4) {
				if ($ring[0] !== end($ring)) {
					$ring[] = $ring[0];
				}
				$text = '(' . implode(',', $ring) . ')';
				if ($hole && $polygons) {
					$polygons[count($polygons) - 1][] = $text;
				} elseif (!$hole) {
					$polygons[] = [$text];
				}
			}
			$ring = null;
		} elseif ($ring === null) {
			$ring = [];
			$hole = str_starts_with($line, '!');
		} elseif (preg_match('/^(-?[\d.eE+-]+)\s+(-?[\d.eE+-]+)$/', $line, $m)) {
			$ring[] = (float) $m[1] . ' ' . (float) $m[2];
		}
	}
	if (!$polygons) {
		return null;
	}
	return 'MULTIPOLYGON(' . implode(',', array_map(fn($p) => '(' . implode(',', $p) . ')', $polygons)) . ')';
}

create_tables($db, '');
// Load into new tables, then swap them with the old ones in one step
$db->query('DROP TABLE IF EXISTS OsmFeatures_new, OsmAreas_new, OsmFeatures_old, OsmAreas_old');
create_tables($db, '_new');

$rows = [];
$flush = function () use ($db, &$rows): void {
	if (!$rows) {
		return;
	}
	$placeholders = implode(',', array_fill(0, count($rows), '(?,?,?,?,?,?,?,?,?,?)'));
	$stmt = $db->prepare("INSERT IGNORE INTO OsmFeatures_new (category, osmType, osmId, lat, lng, minLat, minLng, maxLat, maxLng, tags) VALUES $placeholders");
	$stmt->bind_param(str_repeat('isidddddds', count($rows)), ...array_merge(...$rows));
	$stmt->execute();
	$rows = [];
};

$total = 0;
for ($i = 1; $i <= (int) $count; $i++) {
	$file = "$folder/filtered-$i.geojsonseq";
	$info = json_decode((string) @file_get_contents("$folder/info-$i.json"), true) ?: [];
	$features = 0;
	$covered = null; // bounds of the data, if the file header has none
	$handle = fopen($file, 'r');
	if ($handle === false) {
		fwrite(STDERR, "Missing file $file\n");
		exit(1);
	}
	while (($line = fgets($handle)) !== false) {
		$feature = json_decode(trim($line, "\x1e \n\r"), true);
		if (!isset($feature['geometry']['coordinates'], $feature['properties'])) {
			continue;
		}
		$tags = $feature['properties'];
		$type = $tags['@type'] ?? 'node';
		$id = (int) ($tags['@id'] ?? 0);
		$categories = categories($tags);
		if (!$categories || !in_array($type, ['node', 'way', 'relation'], true)) {
			continue;
		}
		// osmium exports a closed way twice (line and polygon): keep the polygon only
		$points = $feature['geometry']['coordinates'];
		if ($type === 'way' && ($feature['geometry']['type'] ?? '') === 'LineString' && count($points) > 3 && $points[0] === end($points)) {
			continue;
		}
		$box = bounds($feature['geometry']['coordinates']);
		$lat = ($box[0] + $box[2]) / 2;
		$lng = ($box[1] + $box[3]) / 2;
		$covered = $covered === null ? $box : [min($covered[0], $box[0]), min($covered[1], $box[1]), max($covered[2], $box[2]), max($covered[3], $box[3])];
		foreach ($categories as $category) {
			$kept = $category === PARKING ? json_encode(array_intersect_key($tags, array_flip(PARKING_TAGS)), JSON_UNESCAPED_UNICODE) : null;
			$rows[] = [$category, $type, $id, $lat, $lng, $box[0], $box[1], $box[2], $box[3], $kept];
			if (count($rows) >= BATCH) {
				$flush();
			}
		}
		$features++;
	}
	fclose($handle);
	$flush();

	// Covered area: the box of the extract (header), else the box of its features
	$header = $info['header']['boxes'][0] ?? ($info['data']['bbox'] ?? null);
	$area = $header ? [$header[1], $header[0], $header[3], $header[2]] : $covered;
	if ($area !== null) {
		// Region name written by import.sh (e.g. "europe/france/ile-de-france"), else the file name
		$name = trim((string) @file_get_contents("$folder/name-$i.txt")) ?: basename((string) ($info['file']['name'] ?? "file $i"));
		$shape = poly_to_wkt("$folder/border-$i.poly");
		$stmt = $db->prepare('INSERT INTO OsmAreas_new (name, minLat, minLng, maxLat, maxLng, shape, features, importedAt)
			VALUES (?, ?, ?, ?, ?, ST_GeomFromText(?), ?, NOW())');
		$stmt->bind_param('sddddsi', $name, $area[0], $area[1], $area[2], $area[3], $shape, $features);
		$stmt->execute();
		echo $shape ? "    border of $name loaded\n" : "    no border file for $name: its rectangle is used\n";
	}
	echo "    $features features from file $i\n";
	$total += $features;
}

$db->query('RENAME TABLE OsmFeatures TO OsmFeatures_old, OsmFeatures_new TO OsmFeatures, OsmAreas TO OsmAreas_old, OsmAreas_new TO OsmAreas');
$db->query('DROP TABLE OsmFeatures_old, OsmAreas_old');
echo "    $total features loaded\n";
