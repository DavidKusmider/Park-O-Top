<?php
require_once __DIR__ . '/config.php';

function back_to_login(string $message): void {
	header('Location: ../registerLogin.php?message=' . urlencode($message));
	exit;
}

require_post_form('../registerLogin.php');

// Limits: 5 failed logins per account and per address, 20 per address, in 15 minutes
const LOGIN_WINDOW = 15 * 60;

$email = trim($_POST['email'] ?? '');
$passwd = $_POST['passwd'] ?? '';

if ($email === '' || $passwd === '') {
	back_to_login('Vous devez remplir les 2 champs pour vous connecter');
}

// Keep the email to prefill the form if the login fails
$_SESSION['loginEmail'] = mb_substr($email, 0, 100);

$accountBucket = 'login:account:' . mb_strtolower($email) . ':' . client_ip();
$ipBucket = 'login:ip:' . client_ip();
$wait = max(throttle_wait($accountBucket, 5), throttle_wait($ipBucket, 20));
if ($wait > 0) {
	back_to_login(wait_message($wait, 'Trop de tentatives de connexion'));
}

$stmt = db_query('SELECT idUser, lastName, firstName, email, passwd FROM Users WHERE email = ?', 's', [$email]);
$user = $stmt->get_result()->fetch_assoc();

// Same work when the account doesn't exist, so the answer time doesn't tell which emails have an account
$hash = $user['passwd'] ?? '$2y$10$usesomesillystringforsaltuJ5hp9dbXc3S4D8UVeSQHgOzi6Q7K2';
$valid = password_verify($passwd, $hash) && $user;

if (!$valid) {
	throttle_hit($accountBucket, LOGIN_WINDOW);
	throttle_hit($ipBucket, LOGIN_WINDOW);
	back_to_login('Le mail et/ou le mot de passe ne sont pas bons');
}
throttle_clear($accountBucket);

// Old hashes (bcrypt) are replaced by the current algorithm while the password is known
if (password_needs_rehash($user['passwd'], password_algo())) {
	db_query('UPDATE Users SET passwd = ? WHERE idUser = ?', 'si', [hash_password($passwd), $user['idUser']]);
}

// New session id after login (prevents session fixation)
session_regenerate_id(true);
unset($_SESSION['loginEmail'], $_SESSION['csrfToken'], $_SESSION['sessionExpired']); // new CSRF token for the new session

// The password hash is never stored in the session
$_SESSION['VAR_profil'] = [
	'idUser' => (int) $user['idUser'],
	'lastName' => $user['lastName'],
	'firstName' => $user['firstName'],
	'email' => $user['email'],
];

header('Location: ../index.php?message=' . urlencode('Connecté'));
exit;
