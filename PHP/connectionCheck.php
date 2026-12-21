<?php
require_once __DIR__ . '/config.php';

function back_to_login(string $message): void {
	header('Location: ../registerLogin.php?message=' . urlencode($message));
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	back_to_login('Méthode non autorisée');
}

$email = trim($_POST['email'] ?? '');
$passwd = $_POST['passwd'] ?? '';

if ($email === '' || $passwd === '') {
	back_to_login('Vous devez remplir les 2 champs pour vous connecter');
}

// Keep the email to prefill the form if the login fails
$_SESSION['loginEmail'] = $email;

$stmt = db_query('SELECT idUser, lastName, firstName, email, passwd FROM Users WHERE email = ?', 's', [$email]);
$user = $stmt->get_result()->fetch_assoc();

if (!$user || !password_verify($passwd, $user['passwd'])) {
	back_to_login('Le mail et/ou le mot de passe ne sont pas bons');
}

// New session id after login (prevents session fixation)
session_regenerate_id(true);
unset($_SESSION['loginEmail']);

// The password hash is never stored in the session
$_SESSION['VAR_profil'] = [
	'idUser' => (int) $user['idUser'],
	'lastName' => $user['lastName'],
	'firstName' => $user['firstName'],
	'email' => $user['email'],
];

header('Location: ../index.php?message=' . urlencode('Connecté'));
exit;
