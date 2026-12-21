<?php
require_once __DIR__ . '/config.php';

function back_to_register(string $message): void {
	header('Location: ../registerLogin.php?form=Register&message=' . urlencode($message));
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	back_to_register('Méthode non autorisée');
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
if (strlen($passwd) < 8) {
	$errors[] = 'mot de passe trop court (8 caractères minimum)';
}
if (($_POST['valid_conditions'] ?? '') !== 'on') {
	$errors[] = 'vous devez accepter les conditions';
}
if ($errors) {
	back_to_register('Champs invalides : ' . implode(', ', $errors));
}

$stmt = db_query('SELECT COUNT(*) FROM Users WHERE email = ?', 's', [$email]);
if ((int) $stmt->get_result()->fetch_row()[0] > 0) {
	back_to_register('Email déjà utilisé');
}

db_query(
	'INSERT INTO Users (email, lastName, firstName, passwd) VALUES (?, ?, ?, ?)',
	'ssss',
	[$email, $lastName, $firstName, password_hash($passwd, PASSWORD_BCRYPT)]
);

// The account is created: log the user in
session_regenerate_id(true);
unset($_SESSION['registerForm']);
$_SESSION['VAR_profil'] = [
	'idUser' => db()->insert_id,
	'lastName' => $lastName,
	'firstName' => $firstName,
	'email' => $email,
];

header('Location: ../index.php?message=' . urlencode('Connecté'));
exit;
