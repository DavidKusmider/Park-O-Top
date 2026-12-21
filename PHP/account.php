<?php
/*
	Account settings of the logged in user (POST from profile.php, then redirect back).
	action=profile | password | budget | delete
	budget also answers in JSON when asked with ajax=1 (inline edit on history.php).
*/
require_once __DIR__ . '/config.php';

$ajax = ($_POST['ajax'] ?? '') === '1';

function back(string $message, bool $ok = false): void {
	global $ajax;
	if ($ajax) {
		json_response($ok ? ['ok' => true, 'message' => $message] : ['error' => $message], $ok ? 200 : 422);
	}
	header('Location: ../profile.php?' . ($ok ? 'ok' : 'message') . '=' . urlencode($message));
	exit;
}

if ($ajax) {
	require_login_api();
} elseif (!is_logged_in()) {
	header('Location: ../registerLogin.php?message=' . urlencode('Veuillez vous connecter'));
	exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
	back('Méthode non autorisée');
}

$idUser = current_user_id();

/* Check the current password of the user */
function password_ok(int $idUser, string $passwd): bool {
	$hash = db_query('SELECT passwd FROM Users WHERE idUser = ?', 'i', [$idUser])->get_result()->fetch_row()[0] ?? '';
	return $passwd !== '' && password_verify($passwd, $hash);
}

switch ($_POST['action'] ?? '') {
	case 'profile':
		$lastName = trim($_POST['lastName'] ?? '');
		$firstName = trim($_POST['firstName'] ?? '');
		$email = trim($_POST['email'] ?? '');
		$errors = [];
		if (!valid_name($lastName)) $errors[] = 'nom invalide';
		if (!valid_name($firstName)) $errors[] = 'prénom invalide';
		if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100) $errors[] = 'email invalide';
		if ($errors) {
			back('Champs invalides : ' . implode(', ', $errors));
		}
		$taken = (int) db_query('SELECT COUNT(*) FROM Users WHERE email = ? AND idUser <> ?', 'si', [$email, $idUser])->get_result()->fetch_row()[0];
		if ($taken > 0) {
			back('Cet email est déjà utilisé par un autre compte');
		}
		db_query('UPDATE Users SET lastName = ?, firstName = ?, email = ? WHERE idUser = ?', 'sssi', [$lastName, $firstName, $email, $idUser]);
		$_SESSION['VAR_profil'] = array_merge($_SESSION['VAR_profil'], ['lastName' => $lastName, 'firstName' => $firstName, 'email' => $email]);
		back('Vos informations sont à jour', true);

	case 'password':
		$current = $_POST['currentPasswd'] ?? '';
		$new = $_POST['newPasswd'] ?? '';
		if (!password_ok($idUser, $current)) {
			back('Le mot de passe actuel est incorrect');
		}
		if (strlen($new) < 8) {
			back('Le nouveau mot de passe doit contenir au moins 8 caractères');
		}
		if ($new !== ($_POST['confirmPasswd'] ?? '')) {
			back('Les deux nouveaux mots de passe ne sont pas identiques');
		}
		db_query('UPDATE Users SET passwd = ? WHERE idUser = ?', 'si', [password_hash($new, PASSWORD_BCRYPT), $idUser]);
		session_regenerate_id(true);
		back('Mot de passe modifié', true);

	case 'budget':
		$raw = trim((string) ($_POST['budget'] ?? ''));
		if ($raw === '') {
			db_query('UPDATE Users SET budget = NULL WHERE idUser = ?', 'i', [$idUser]);
			back('Budget supprimé', true);
		}
		$budget = filter_var(str_replace(',', '.', $raw), FILTER_VALIDATE_FLOAT);
		if ($budget === false || $budget < 1 || $budget > 99999) {
			back('Le budget doit être compris entre 1 et 99 999 €');
		}
		db_query('UPDATE Users SET budget = ? WHERE idUser = ?', 'di', [round($budget, 2), $idUser]);
		back('Budget mensuel enregistré', true);

	case 'delete':
		if (!password_ok($idUser, $_POST['passwd'] ?? '')) {
			back('Mot de passe incorrect : le compte n\'a pas été supprimé');
		}
		// Visits and favourites are deleted with the user (ON DELETE CASCADE)
		db_query('DELETE FROM Users WHERE idUser = ?', 'i', [$idUser]);
		$_SESSION = [];
		session_destroy();
		header('Location: ../index.php?ok=' . urlencode('Votre compte et toutes vos données ont été supprimés'));
		exit;

	default:
		back('Action inconnue');
}
