<?php
/*
	Reverse geocoding (position -> address) through OpenCage.
	The call is made by the server so the OPENCAGE_API_KEY never reaches the browser.
*/
require_once __DIR__ . '/config.php';

$lat = filter_var($_GET['lat'] ?? '', FILTER_VALIDATE_FLOAT);
$lng = filter_var($_GET['lng'] ?? '', FILTER_VALIDATE_FLOAT);
if ($lat === false || $lng === false || abs($lat) > 90 || abs($lng) > 180) {
	json_response(['error' => 'Position invalide'], 400);
}

$key = env('OPENCAGE_API_KEY');
if ($key === '') {
	json_response(['error' => 'OPENCAGE_API_KEY manquante dans .env'], 500);
}

// Small cache in the session: the same parking is often clicked several times
$cacheKey = round($lat, 6) . ',' . round($lng, 6);
if (isset($_SESSION['geocodeCache'][$cacheKey])) {
	json_response($_SESSION['geocodeCache'][$cacheKey]);
}

$url = 'https://api.opencagedata.com/geocode/v1/json?' . http_build_query([
	'q' => $lat . ',' . $lng,
	'key' => $key,
	'language' => 'fr',
	'limit' => 1,
	'no_annotations' => 1,
]);
$curl = curl_init($url);
curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4]);
$body = curl_exec($curl);
if ($body === false) {
	error_log('OpenCage request failed: ' . curl_error($curl));
}
curl_close($curl);
$json = $body ? json_decode($body, true) : null;

if (!isset($json['results'][0])) {
	error_log('OpenCage error: ' . ($json['status']['message'] ?? 'no answer'));
	json_response(['error' => "L'adresse n'a pas pu être récupérée"], 502);
}

$c = $json['results'][0]['components'];
$address = [
	'houseNumber' => $c['house_number'] ?? '',
	'street' => $c['road'] ?? ($c['street'] ?? ($c['pedestrian'] ?? '')),
	'city' => $c['city'] ?? ($c['town'] ?? ($c['village'] ?? ($c['municipality'] ?? ''))),
	'postalCode' => $c['postcode'] ?? '',
	'country' => $c['country'] ?? '',
	'formatted' => $json['results'][0]['formatted'] ?? '',
];

$_SESSION['geocodeCache'][$cacheKey] = $address;
json_response($address);
