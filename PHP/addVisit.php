<?php
/*
	Add a parking visit to the history of the logged in user (POST, JSON answer).
	The address and the parking are created if they don't exist yet.
	Replaces addAddress.php, addParking.php and addParkingVisited.php.
*/
require_once __DIR__ . '/config.php';
require_login_api();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	json_response(['error' => 'Méthode non autorisée'], 405);
}

/*
	Read an optional text field, limited in length ('' becomes null)
*/
function text_field(string $name, int $max): ?string {
	$value = trim((string) ($_POST[$name] ?? ''));
	if ($value === '' || $value === 'undefined' || $value === 'null') {
		return null;
	}
	return mb_substr($value, 0, $max);
}

$errors = [];

$expenses = filter_var($_POST['expenses'] ?? '', FILTER_VALIDATE_FLOAT);
if ($expenses === false || $expenses < 0 || $expenses > 999.99) {
	$errors['expenses'] = 'Le montant doit être compris entre 0 et 999,99 €';
}

$lat = filter_var($_POST['lat'] ?? '', FILTER_VALIDATE_FLOAT);
$lng = filter_var($_POST['lng'] ?? '', FILTER_VALIDATE_FLOAT);
if ($lat === false || $lng === false || abs($lat) > 90 || abs($lng) > 180) {
	$errors['position'] = 'Position du parking invalide, sélectionnez un parking sur la carte';
}

$postalCode = text_field('postalCode', 10);
if ($postalCode !== null && !preg_match('/^\d{4,5}$/', $postalCode)) {
	$errors['postalCode'] = 'Le code postal doit contenir 5 chiffres';
}

if ($errors) {
	json_response(['errors' => $errors], 422);
}

$name = text_field('name', 100);
$houseNumber = text_field('houseNumber', 10);
$street = text_field('street', 100);
$city = text_field('city', 100);
$country = text_field('country', 100);
$postalCode = $postalCode !== null ? (int) $postalCode : null;
$date = date('Y-m-d');

$link = db();
$link->begin_transaction();
try {
	// Address: reuse it if the same position already exists (<=> also matches NULL values)
	$stmt = db_query(
		'SELECT idAddress FROM Addresses WHERE lat = CAST(? AS DECIMAL(15,12)) AND lng = CAST(? AS DECIMAL(15,12)) AND houseNumber <=> ? AND street <=> ? AND city <=> ? LIMIT 1',
		'ddsss', [$lat, $lng, $houseNumber, $street, $city]
	);
	$row = $stmt->get_result()->fetch_row();
	if ($row) {
		$idAddress = (int) $row[0];
	} else {
		db_query(
			'INSERT INTO Addresses (houseNumber, street, city, country, postalCode, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)',
			'ssssidd', [$houseNumber, $street, $city, $country, $postalCode, $lat, $lng]
		);
		$idAddress = $link->insert_id;
	}

	// Parking: reuse it if it already exists at this address with the same name
	$stmt = db_query('SELECT idParking FROM Parking WHERE idAddress = ? AND name <=> ? LIMIT 1', 'is', [$idAddress, $name]);
	$row = $stmt->get_result()->fetch_row();
	if ($row) {
		$idParking = (int) $row[0];
	} else {
		db_query('INSERT INTO Parking (idAddress, name) VALUES (?, ?)', 'is', [$idAddress, $name]);
		$idParking = $link->insert_id;
	}

	// Visit of the logged in user
	db_query(
		'INSERT INTO ParkingVisite (idUser, idParking, dateVisited, expenses) VALUES (?, ?, ?, ?)',
		'iisd', [current_user_id(), $idParking, $date, $expenses]
	);
	$link->commit();
} catch (mysqli_sql_exception $e) {
	$link->rollback();
	error_log('addVisit failed: ' . $e->getMessage());
	json_response(['error' => "Une erreur est survenue, l'opération n'a pas été enregistrée"], 500);
}

json_response(['ok' => true, 'idParking' => $idParking]);
