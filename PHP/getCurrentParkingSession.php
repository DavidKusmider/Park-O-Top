<?php
require_once __DIR__ . '/config.php';

if (!isset($_SESSION['currentParking'])) {
	json_response(['error' => 'Aucun parking sélectionné'], 404);
}

json_response($_SESSION['currentParking']);
