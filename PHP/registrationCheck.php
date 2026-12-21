<?php
require_once __DIR__ . '/config.php';

function back_to_register(string $message): void {
	header('Location: ../registerLogin.php?form=Register&message=' . urlencode($message));
	exit;
}

require_post_form('../registerLogin.php?form=Register');

// At most 5 new accounts per address and per hour
$wait = throttle_wait('register:' . client_ip(), 5);
if ($wait > 0) {
	back_to_register(wait_message($wait, 'Trop de comptes créés depuis cette connexion'));
}

$lastName = trim($_POST['lastName'] ?? '');
$firstName = trim($_POST['firstName'] ?? '');
$email = trim($_POST['email'] ?? '');
$passwd = $_POST['passwd'] ?? '';

// Keep the values (never the password) to prefill the form if there is an error
$_SESSION['registerForm'] = ['lastName' => $lastName, 'firstName' => $firstName, 'email' => $email];

$errors = [];
if (!valid_name($lastName)) {
	$errors[] = 'nom invalide';
}
if (!valid_name($firstName)) {
	$errors[] = 'prénom invalide';
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) {
	$errors[] = 'email invalide';
}
$problem = password_problem($passwd, $email);
if ($problem !== null) {
	$errors[] = $problem;
}
if (($_POST['valid_conditions'] ?? '') !== 'on') {
	$errors[] = 'vous devez accepter les conditions';
}
if ($errors) {
	back_to_register('Champs invalides : ' . implode(', ', $errors));
}

$stmt = db_query('SELECT COUNT(*) FROM Users WHERE email = ?', 's', [$email]);
if ((int) $stmt->get_result()->fetch_row()[0] > 0) {
	throttle_hit('register:' . client_ip(), 3600); // also limits the guessing of registered emails
	back_to_register('Email déjà utilisé');
}

db_query(
	'INSERT INTO Users (email, lastName, firstName, passwd) VALUES (?, ?, ?, ?)',
	'ssss',
	[$email, $lastName, $firstName, hash_password($passwd)]
);
$idUser = db()->insert_id; // read it now: the next queries change insert_id

// The account is created: log the user in
throttle_hit('register:' . client_ip(), 3600);
session_regenerate_id(true);
unset($_SESSION['registerForm'], $_SESSION['csrfToken']);
$_SESSION['VAR_profil'] = [
	'idUser' => $idUser,
	'lastName' => $lastName,
	'firstName' => $firstName,
	'email' => $email,
];

header('Location: ../index.php?message=' . urlencode('Connecté'));
exit;
