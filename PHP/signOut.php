<?php
require_once __DIR__ . '/config.php';

// Destroy the whole session (data and cookie)
$_SESSION = [];
if (ini_get('session.use_cookies')) {
	$p = session_get_cookie_params();
	setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}
session_destroy();

header('Location: ../registerLogin.php?message=' . urlencode('Vous vous êtes déconnecté'));
exit;
