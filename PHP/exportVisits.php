<?php
/*
	Download every visit of the logged in user as a CSV file (opens in Excel / LibreOffice).
*/
require_once __DIR__ . '/config.php';
if (!is_logged_in()) {
	header('Location: ../registerLogin.php?message=' . urlencode('Veuillez vous connecter'));
	exit;
}

$stmt = db_query(
	'SELECT v.dateVisited, v.expenses, p.name, a.houseNumber, a.street, a.postalCode, a.city, a.country
	 FROM ParkingVisite v JOIN Parking p ON p.idParking = v.idParking JOIN Addresses a ON a.idAddress = p.idAddress
	 WHERE v.idUser = ? ORDER BY v.dateVisited DESC, v.idVisite DESC',
	'i', [current_user_id()]
);

/* A cell starting with = + - @ would be read as a formula by spreadsheets */
function safe_cell($value): string {
	$value = (string) $value;
	return preg_match('/^[=+\-@\t\r]/', $value) ? "'" . $value : $value;
}

header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="parkotop-visites-' . date('Y-m-d') . '.csv"');
header('Cache-Control: no-store');

$out = fopen('php://output', 'w');
fwrite($out, "\xEF\xBB\xBF"); // BOM: Excel then reads the accents correctly
fputcsv($out, ['Date', 'Montant (€)', 'Parking', 'Numéro', 'Rue', 'Code postal', 'Ville', 'Pays'], ';');
foreach ($stmt->get_result() as $row) {
	fputcsv($out, [
		$row['dateVisited'],
		number_format((float) $row['expenses'], 2, ',', ''),
		safe_cell($row['name'] ?? ''),
		safe_cell($row['houseNumber'] ?? ''),
		safe_cell($row['street'] ?? ''),
		$row['postalCode'] ?? '',
		safe_cell($row['city'] ?? ''),
		safe_cell($row['country'] ?? ''),
	], ';');
}
fclose($out);
