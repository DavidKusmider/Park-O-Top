<?php
/*
	Favourite parkings of the logged in user (JSON).
	GET: the list. POST action=add (parking fields) or action=remove (id): answers the new list.
*/
require_once __DIR__ . '/config.php';
require_login_api();

$idUser = current_user_id();

function list_favorites(int $idUser): array {
	$stmt = db_query(
		'SELECT idFavorite, name, address, lat, lng, capacity, fee, card, cash, openingHours
		 FROM Favorites WHERE idUser = ? ORDER BY createdAt DESC, idFavorite DESC',
		'i', [$idUser]
	);
	$result = [];
	foreach ($stmt->get_result() as $row) {
		foreach (['idFavorite', 'capacity', 'fee', 'card', 'cash'] as $key) {
			$row[$key] = (int) $row[$key];
		}
		$row['lat'] = (float) $row['lat'];
		$row['lng'] = (float) $row['lng'];
		$result[] = $row;
	}
	return $result;
}

/* -1 (unknown), 0 (no) or 1 (yes) */
function flag(string $name): int {
	$value = filter_var($_POST[$name] ?? '', FILTER_VALIDATE_INT);
	return in_array($value, [0, 1], true) ? $value : -1;
}

function short_text(string $name, int $max): ?string {
	$value = trim((string) ($_POST[$name] ?? ''));
	return $value === '' ? null : mb_substr($value, 0, $max);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
	json_response(list_favorites($idUser));
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	json_response(['error' => 'Méthode non autorisée'], 405);
}

switch ($_POST['action'] ?? '') {
	case 'add':
		$lat = filter_var($_POST['lat'] ?? '', FILTER_VALIDATE_FLOAT);
		$lng = filter_var($_POST['lng'] ?? '', FILTER_VALIDATE_FLOAT);
		if ($lat === false || $lng === false || abs($lat) > 90 || abs($lng) > 180) {
			json_response(['error' => 'Position du parking invalide'], 422);
		}
		$count = (int) db_query('SELECT COUNT(*) FROM Favorites WHERE idUser = ?', 'i', [$idUser])->get_result()->fetch_row()[0];
		if ($count >= 100) {
			json_response(['error' => '100 favoris maximum'], 422);
		}
		$capacity = filter_var($_POST['capacity'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => 100000]]);
		// INSERT IGNORE: adding the same place twice does nothing (unique key on the position)
		db_query(
			'INSERT IGNORE INTO Favorites (idUser, name, address, lat, lng, capacity, fee, card, cash, openingHours)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
			'issddiiiis',
			[$idUser, short_text('name', 100), short_text('address', 255), $lat, $lng, $capacity === false ? 0 : $capacity,
			 flag('fee'), flag('card'), flag('cash'), short_text('openingHours', 255)]
		);
		json_response(list_favorites($idUser));

	case 'remove':
		$id = filter_var($_POST['id'] ?? '', FILTER_VALIDATE_INT);
		if ($id === false) {
			json_response(['error' => 'Favori inconnu'], 422);
		}
		// Only a favourite of the logged in user can be removed
		db_query('DELETE FROM Favorites WHERE idFavorite = ? AND idUser = ?', 'ii', [$id, $idUser]);
		json_response(list_favorites($idUser));

	default:
		json_response(['error' => 'Action inconnue'], 400);
}
