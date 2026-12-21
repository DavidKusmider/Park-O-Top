<?php
/*
	Light / dark theme, kept in the session.
	GET ?action=get -> "dark" or "light"
	POST action=set&value=dark|light
*/
require_once __DIR__ . '/config.php';

$action = $_REQUEST['action'] ?? '';

if ($action === 'set' && $_SERVER['REQUEST_METHOD'] === 'POST') {
	$_SESSION['darkModeOn'] = (($_POST['value'] ?? '') === 'dark');
	json_response(['theme' => $_SESSION['darkModeOn'] ? 'dark' : 'light']);
}

if ($action === 'get') {
	echo !empty($_SESSION['darkModeOn']) ? 'dark' : 'light';
	exit;
}

json_response(['error' => 'Action inconnue'], 400);
