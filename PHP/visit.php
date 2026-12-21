<?php
/*
	Change or delete one visit of the logged in user (POST, JSON answer).
	action=update (id, date, expenses) or action=delete (id).
*/
require_once __DIR__ . '/config.php';
require_login_api();

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	json_response(['error' => 'Méthode non autorisée'], 405);
}

$idUser = current_user_id();
$id = filter_var($_POST['id'] ?? '', FILTER_VALIDATE_INT);
if ($id === false) {
	json_response(['error' => 'Visite inconnue'], 422);
}

// The visit must belong to the logged in user
$stmt = db_query('SELECT idVisite FROM ParkingVisite WHERE idVisite = ? AND idUser = ?', 'ii', [$id, $idUser]);
if (!$stmt->get_result()->fetch_row()) {
	json_response(['error' => 'Visite introuvable'], 404);
}

switch ($_POST['action'] ?? '') {
	case 'update':
		$errors = [];
		$date = $_POST['date'] ?? '';
		if (!valid_date($date) || $date < '1970-01-01' || $date > date('Y-m-d')) {
			$errors['date'] = 'La date doit être valide et ne pas être dans le futur';
		}
		$expenses = filter_var($_POST['expenses'] ?? '', FILTER_VALIDATE_FLOAT);
		if ($expenses === false || $expenses < 0 || $expenses > 999.99) {
			$errors['expenses'] = 'Le montant doit être compris entre 0 et 999,99 €';
		}
		if ($errors) {
			json_response(['errors' => $errors], 422);
		}
		db_query('UPDATE ParkingVisite SET dateVisited = ?, expenses = ? WHERE idVisite = ? AND idUser = ?', 'sdii', [$date, $expenses, $id, $idUser]);
		json_response(['ok' => true, 'date' => $date, 'expenses' => round($expenses, 2)]);

	case 'delete':
		db_query('DELETE FROM ParkingVisite WHERE idVisite = ? AND idUser = ?', 'ii', [$id, $idUser]);
		json_response(['ok' => true]);

	default:
		json_response(['error' => 'Action inconnue'], 400);
}
