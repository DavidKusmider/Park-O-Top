<?php
require_once __DIR__ . '/config.php';
require_post_form('../index.php');

// Destroy the whole session (data and cookie)
$_SESSION = [];
if (ini_get('session.use_cookies')) {
	$p = session_get_cookie_params();
	setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}
session_destroy();

header('Location: ../registerLogin.php?ok=' . urlencode('Vous êtes déconnecté. À bientôt !'));
exit;
