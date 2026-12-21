<?php
/*
	Save the parking selected on the map in the session (POST),
	so that addToHistory.php can prefill its form.
*/
require_once __DIR__ . '/config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	json_response(['error' => 'Méthode non autorisée'], 405);
}

function field(string $name, int $max = 100): string {
	$value = trim((string) ($_POST[$name] ?? ''));
	return ($value === 'undefined' || $value === 'null') ? '' : mb_substr($value, 0, $max);
}

$lat = filter_var($_POST['lat'] ?? '', FILTER_VALIDATE_FLOAT);
$lng = filter_var($_POST['lng'] ?? '', FILTER_VALIDATE_FLOAT);
if ($lat === false || $lng === false || abs($lat) > 90 || abs($lng) > 180) {
	json_response(['error' => 'Position invalide'], 422);
}

$_SESSION['currentParking'] = [
	'pos' => ['lat' => $lat, 'lng' => $lng],
	'name' => field('name'),
	'address' => [
		'houseNumber' => field('houseNumber', 10),
		'street' => field('street'),
		'city' => field('city'),
		'country' => field('country'),
		'postalCode' => field('postalCode', 10),
	],
];

json_response($_SESSION['currentParking']);
