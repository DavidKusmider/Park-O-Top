<?php
/*
	Read-only statistics about the logged in user (JSON or plain text answers)
	Every query is filtered on the user id stored in the session.
*/
require_once __DIR__ . '/config.php';
require_login_api();

$data = $_GET['data'] ?? '';
$idUser = current_user_id();

function money($value): float {
	return round((float) $value, 2);
}

function require_range(): array {
	$start = $_GET['start'] ?? '';
	$end = $_GET['end'] ?? '';
	if (!valid_date($start) || !valid_date($end) || $start > $end) {
		json_response(['error' => 'Dates invalides'], 400);
	}
	return [$start, $end];
}

switch ($data) {
	// Expenses or visits per month for one year
	case 'expenses':
	case 'visits':
		$year = filter_var($_GET['y'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1970, 'max_range' => 2100]]);
		if ($year === false) {
			json_response(['error' => 'Année invalide'], 400);
		}
		$aggregate = $data === 'expenses' ? 'SUM(expenses)' : 'COUNT(*)';
		$stmt = db_query(
			"SELECT MONTH(dateVisited) AS m, $aggregate AS n FROM ParkingVisite
			 WHERE idUser = ? AND YEAR(dateVisited) = ? GROUP BY MONTH(dateVisited)",
			'ii', [$idUser, $year]
		);
		$result = [];
		foreach ($stmt->get_result() as $row) {
			$result[] = ['year' => $year, 'month' => (int) $row['m'], 'value' => money($row['n'])];
		}
		json_response($result);

	// Details of one year for the statistics page: weekdays, parkings, free or paid, monthly budget
	case 'yearDetails':
		$year = filter_var($_GET['y'] ?? '', FILTER_VALIDATE_INT, ['options' => ['min_range' => 1970, 'max_range' => 2100]]);
		if ($year === false) {
			json_response(['error' => 'Année invalide'], 400);
		}
		$range = [$idUser, "$year-01-01", "$year-12-31"];
		$weekdays = array_fill(0, 7, ['visits' => 0, 'expenses' => 0.0]);
		$stmt = db_query(
			'SELECT WEEKDAY(dateVisited) AS d, COUNT(*) AS n, SUM(expenses) AS total FROM ParkingVisite
			 WHERE idUser = ? AND dateVisited BETWEEN ? AND ? GROUP BY WEEKDAY(dateVisited)',
			'iss', $range
		);
		foreach ($stmt->get_result() as $row) {
			$weekdays[(int) $row['d']] = ['visits' => (int) $row['n'], 'expenses' => money($row['total'])];
		}
		$stmt = db_query(
			"SELECT COALESCE(NULLIF(p.name, ''), CONCAT_WS(' ', a.street, a.city), 'Parking') AS name, COUNT(*) AS n, SUM(v.expenses) AS total
			 FROM ParkingVisite v JOIN Parking p ON p.idParking = v.idParking JOIN Addresses a ON a.idAddress = p.idAddress
			 WHERE v.idUser = ? AND v.dateVisited BETWEEN ? AND ?
			 GROUP BY p.idParking, name ORDER BY total DESC, n DESC LIMIT 5",
			'iss', $range
		);
		$parkings = [];
		foreach ($stmt->get_result() as $row) {
			$parkings[] = ['name' => $row['name'], 'visits' => (int) $row['n'], 'expenses' => money($row['total'])];
		}
		$row = db_query(
			'SELECT COALESCE(SUM(expenses = 0), 0) AS free, COALESCE(SUM(expenses > 0), 0) AS paid FROM ParkingVisite
			 WHERE idUser = ? AND dateVisited BETWEEN ? AND ?',
			'iss', $range
		)->get_result()->fetch_assoc();
		$budget = db_query('SELECT budget FROM Users WHERE idUser = ?', 'i', [$idUser])->get_result()->fetch_row()[0] ?? null;
		json_response([
			'weekdays' => $weekdays,
			'parkings' => $parkings,
			'free' => (int) $row['free'],
			'paid' => (int) $row['paid'],
			'budget' => $budget === null ? null : money($budget),
		]);

	case 'idUser':
		echo $idUser;
		exit;

	// Summary of the history page
	case 'expensesProfile':
		[$start, $end] = require_range();
		$stmt = db_query('SELECT COALESCE(SUM(expenses), 0) FROM ParkingVisite WHERE idUser = ? AND dateVisited BETWEEN ? AND ?', 'iss', [$idUser, $start, $end]);
		echo money($stmt->get_result()->fetch_row()[0]);
		exit;

	case 'visitedProfile':
		[$start, $end] = require_range();
		$stmt = db_query('SELECT COUNT(*) FROM ParkingVisite WHERE idUser = ? AND dateVisited BETWEEN ? AND ?', 'iss', [$idUser, $start, $end]);
		echo (int) $stmt->get_result()->fetch_row()[0];
		exit;

	case 'favoriteProfile':
		[$start, $end] = require_range();
		$stmt = db_query(
			"SELECT COALESCE(p.name, CONCAT_WS(' ', a.houseNumber, a.street, a.city)) AS favpark
			 FROM ParkingVisite v JOIN Parking p ON p.idParking = v.idParking JOIN Addresses a ON a.idAddress = p.idAddress
			 WHERE v.idUser = ? AND v.dateVisited BETWEEN ? AND ?
			 GROUP BY p.idParking ORDER BY COUNT(*) DESC LIMIT 1",
			'iss', [$idUser, $start, $end]
		);
		$row = $stmt->get_result()->fetch_assoc();
		echo $row ? $row['favpark'] : '';
		exit;

	// Average expenses for each month of the year (index 1 to 12), used by the prediction
	case 'allExpensesByMonthMean':
		$stmt = db_query(
			'SELECT m, AVG(total) AS expenses FROM (
				SELECT MONTH(dateVisited) AS m, SUM(expenses) AS total FROM ParkingVisite WHERE idUser = ?
				GROUP BY YEAR(dateVisited), MONTH(dateVisited)
			 ) t GROUP BY m',
			'i', [$idUser]
		);
		$result = array_fill(1, 12, 0.0);
		foreach ($stmt->get_result() as $row) {
			$result[(int) $row['m']] = money($row['expenses']);
		}
		json_response($result);

	// Total expenses per month in a date range
	case 'allExpensesByMonthInRange':
		[$start, $end] = require_range();
		$stmt = db_query(
			'SELECT YEAR(dateVisited) AS y, MONTH(dateVisited) AS m, SUM(expenses) AS total FROM ParkingVisite
			 WHERE idUser = ? AND dateVisited BETWEEN ? AND ? GROUP BY YEAR(dateVisited), MONTH(dateVisited)',
			'iss', [$idUser, $start, $end]
		);
		$result = [];
		foreach ($stmt->get_result() as $row) {
			$result[] = ['year' => (int) $row['y'], 'month' => (int) $row['m'], 'value' => money($row['total'])];
		}
		json_response($result);

	// Every visit, most recent first
	case 'allVisitsFull':
		$stmt = db_query(
			'SELECT v.idVisite, v.dateVisited, v.expenses, p.name, a.houseNumber, a.street, a.city, a.country, a.postalCode
			 FROM ParkingVisite v JOIN Parking p ON p.idParking = v.idParking JOIN Addresses a ON a.idAddress = p.idAddress
			 WHERE v.idUser = ? ORDER BY v.dateVisited DESC, v.idVisite DESC',
			'i', [$idUser]
		);
		$result = [];
		foreach ($stmt->get_result() as $row) {
			$row['idVisite'] = (int) $row['idVisite'];
			$row['expenses'] = money($row['expenses']);
			$result[] = $row;
		}
		json_response($result);

	// Monthly budget and what was spent this month
	case 'budget':
		$budget = db_query('SELECT budget FROM Users WHERE idUser = ?', 'i', [$idUser])->get_result()->fetch_row()[0] ?? null;
		$spent = db_query(
			'SELECT COALESCE(SUM(expenses), 0) FROM ParkingVisite WHERE idUser = ? AND dateVisited BETWEEN ? AND ?',
			'iss', [$idUser, date('Y-m-01'), date('Y-m-t')]
		)->get_result()->fetch_row()[0];
		json_response(['budget' => $budget === null ? null : money($budget), 'spent' => money($spent)]);

	// Visits grouped by parking
	case 'allVisits':
		$stmt = db_query(
			'SELECT COUNT(*) AS nbVisits, SUM(v.expenses) AS expenses, p.name, a.houseNumber, a.street, a.city, a.country, a.postalCode
			 FROM ParkingVisite v JOIN Parking p ON p.idParking = v.idParking JOIN Addresses a ON a.idAddress = p.idAddress
			 WHERE v.idUser = ? GROUP BY p.idParking, a.idAddress ORDER BY nbVisits DESC',
			'i', [$idUser]
		);
		$result = [];
		foreach ($stmt->get_result() as $row) {
			$row['nbVisits'] = (int) $row['nbVisits'];
			$row['expenses'] = money($row['expenses']);
			$result[] = $row;
		}
		json_response($result);

	default:
		json_response(['error' => 'Paramètre data inconnu'], 400);
}
