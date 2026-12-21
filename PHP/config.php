<?php
/*
	Shared configuration and helpers.
	Every secret comes from environment variables (see .env.example).
	docker-compose loads them from the .env file at the project root.
*/

/*
	Read an environment variable, with a default value
*/
function env(string $name, string $default = ''): string {
	$value = getenv($name);
	return ($value === false || $value === '') ? $default : $value;
}

/* ===================== Security: HTTPS, session, headers ===================== */

/* True when the page is served over HTTPS (TRUST_PROXY=1 when a reverse proxy ends TLS in front of Apache) */
function is_https(): bool {
	if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
		return true;
	}
	return env('TRUST_PROXY') === '1' && strtolower($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https';
}

/* Random value allowed to run the inline scripts of this page (Content-Security-Policy) */
function csp_nonce(): string {
	static $nonce = null;
	return $nonce ??= base64_encode(random_bytes(16));
}

/*
	Content-Security-Policy: only this site's scripts (and inline scripts with the nonce) can run.
	Other headers (nosniff, frame, referrer, permissions) are set by Apache for every file.
*/
function send_security_headers(): void {
	if (headers_sent()) {
		return;
	}
	// Google Maps loads its own scripts, images, fonts and workers from Google's servers
	$policy = [
		'default-src' => "'self'",
		'script-src' => "'self' 'nonce-" . csp_nonce() . "' https://maps.googleapis.com https://maps.gstatic.com",
		'style-src' => "'self' 'unsafe-inline' https://fonts.googleapis.com",
		'img-src' => "'self' data: blob: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.googleusercontent.com https://commons.wikimedia.org https://upload.wikimedia.org https://*.fbcdn.net",
		'font-src' => "'self' https://fonts.gstatic.com",
		'worker-src' => "blob:",
		'frame-src' => "https://*.google.com",
		'connect-src' => "'self' https://*.googleapis.com https://*.google.com https://*.gstatic.com data: blob: https://router.project-osrm.org https://routing.openstreetmap.de",
		'object-src' => "'none'",
		'base-uri' => "'self'",
		'form-action' => "'self'",
		'frame-ancestors' => "'none'",
	];
	header('Content-Security-Policy: ' . implode('; ', array_map(fn($k, $v) => "$k $v", array_keys($policy), $policy)));
	if (is_https()) {
		header('Strict-Transport-Security: max-age=31536000; includeSubDomains');
	}
}

const SESSION_IDLE_SECONDS = 2 * 3600; // logged out after 2 hours without activity

if (session_status() !== PHP_SESSION_ACTIVE && PHP_SAPI !== 'cli') {
	ini_set('session.use_strict_mode', '1');   // unknown session ids are refused
	ini_set('session.use_only_cookies', '1');
	ini_set('session.use_trans_sid', '0');
	// "__Host-" cookies are only accepted over HTTPS, for this exact host
	session_name(is_https() ? '__Host-parkotop' : 'parkotop');
	session_set_cookie_params([
		'lifetime' => 0,
		'path' => '/',
		'secure' => is_https(),
		'httponly' => true,      // not readable by JavaScript
		'samesite' => 'Lax',     // not sent with forms posted from other sites
	]);
	session_start();
	if (isset($_SESSION['VAR_profil'], $_SESSION['lastSeen']) && time() - $_SESSION['lastSeen'] > SESSION_IDLE_SECONDS) {
		unset($_SESSION['VAR_profil']);
		session_regenerate_id(true);
		$_SESSION['sessionExpired'] = true;
	}
	$_SESSION['lastSeen'] = time();
	send_security_headers();
}

/* ===================== CSRF protection ===================== */

/* Secret token of the session, sent back with every POST (hidden field or X-CSRF-Token header) */
function csrf_token(): string {
	if (empty($_SESSION['csrfToken'])) {
		$_SESSION['csrfToken'] = bin2hex(random_bytes(32));
	}
	return $_SESSION['csrfToken'];
}

function csrf_field(): string {
	return '<input type="hidden" name="csrf_token" value="' . e(csrf_token()) . '">';
}

function csrf_valid(): bool {
	$sent = $_POST['csrf_token'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
	return is_string($sent) && $sent !== '' && !empty($_SESSION['csrfToken']) && hash_equals($_SESSION['csrfToken'], $sent);
}

const CSRF_MESSAGE = 'Votre session a expiré ou la demande ne vient pas de ce site. Rechargez la page et réessayez.';

/* AJAX endpoints: POST only, with a valid token */
function require_post_api(): void {
	if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
		header('Allow: POST');
		json_response(['error' => 'Méthode non autorisée'], 405);
	}
	if (!csrf_valid()) {
		json_response(['error' => CSRF_MESSAGE], 403);
	}
}

/* Classic forms: POST only, with a valid token, else back to $page with a message */
function require_post_form(string $page): void {
	if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !csrf_valid()) {
		$message = $_SERVER['REQUEST_METHOD'] !== 'POST' ? 'Méthode non autorisée' : CSRF_MESSAGE;
		header('Location: ' . $page . (str_contains($page, '?') ? '&' : '?') . 'message=' . urlencode($message));
		exit;
	}
}

/*
	Open (once) the connection to the database, with the application user (not root)
*/
function db(): mysqli {
	static $link = null;
	if ($link === null) {
		mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
		try {
			$candidate = new mysqli(
				env('DB_HOST', 'db'),
				env('MYSQL_USER'),
				env('MYSQL_PASSWORD'),
				env('MYSQL_DATABASE', 'usersdata')
			);
			$candidate->set_charset('utf8mb4');
		} catch (mysqli_sql_exception $e) {
			error_log('Database connection failed (' . $e->getCode() . '): ' . $e->getMessage());
			throw new DatabaseUnavailable(db_error_reason($e->getCode()), 0, $e);
		}
		try {
			migrate_schema($candidate);
		} catch (mysqli_sql_exception $e) {
			error_log('Database migration failed (' . $e->getCode() . '): ' . $e->getMessage());
			throw new DatabaseUnavailable("la mise à jour de la base de données a échoué (voir les logs du conteneur de l'application)", 0, $e);
		}
		$link = $candidate;
	}
	return $link;
}

/* The database can't be used: the message says why, without any secret */
class DatabaseUnavailable extends RuntimeException {}

function db_error_reason(int $code): string {
	switch ($code) {
		case 1045:
			return "l'utilisateur ou le mot de passe MySQL de .env ne correspond pas à la base existante"
				. " (la base garde les identifiants de sa première création)";
		case 1044:
		case 1049:
			return "la base MYSQL_DATABASE de .env n'existe pas sur le serveur MySQL";
		case 2002:
		case 2005:
		case 2006:
			return 'le serveur MySQL ne répond pas (il démarre peut-être encore)';
		default:
			return "le serveur MySQL a refusé la connexion (code $code)";
	}
}

/* Pages and APIs: an unavailable database gives a clear 503 answer instead of a PHP error */
set_exception_handler(function (Throwable $e): void {
	$isDb = $e instanceof DatabaseUnavailable;
	if (!$isDb) {
		error_log('Uncaught ' . get_class($e) . ': ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
	}
	$message = $isDb
		? 'Base de données indisponible : ' . $e->getMessage() . '. Réessayez dans quelques instants.'
		: 'Une erreur interne est survenue. Réessayez dans quelques instants.';
	if (!headers_sent()) {
		http_response_code($isDb ? 503 : 500);
	}
	$accept = $_SERVER['HTTP_ACCEPT'] ?? '';
	$isForm = ($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && str_contains($accept, 'text/html') && !isset($_SERVER['HTTP_X_CSRF_TOKEN']);
	$referer = parse_url($_SERVER['HTTP_REFERER'] ?? '');
	if ($isForm && !headers_sent() && ($referer['host'] ?? '') === parse_url('//' . ($_SERVER['HTTP_HOST'] ?? ''), PHP_URL_HOST)) {
		// Classic form: back to the page of the form, with the message
		parse_str($referer['query'] ?? '', $query);
		$query['message'] = $message;
		unset($query['ok']);
		header('Location: ' . ($referer['path'] ?? '/') . '?' . http_build_query($query), true, 303);
		return;
	}
	$wantsJson = str_contains($accept, 'application/json') || str_contains($_SERVER['SCRIPT_NAME'] ?? '', '/PHP/');
	if ($wantsJson) {
		if (!headers_sent()) {
			header('Content-Type: application/json; charset=utf-8');
		}
		echo json_encode(['error' => $message]);
	} else {
		echo '<!DOCTYPE html><html lang="fr"><meta charset="UTF-8"><title>Service indisponible</title>'
			. '<body style="font-family: system-ui, sans-serif; max-width: 40rem; margin: 15vh auto; padding: 0 1rem">'
			. '<h1>Service momentanément indisponible</h1><p>' . e($message) . '</p><p><a href="/">Retour à l\'accueil</a></p>';
	}
});

/*
	Bring an existing database up to date (new databases already get it from data/init.sql).
	A flag file avoids checking on every request.
*/
const SCHEMA_VERSION = 3;

function migrate_schema(mysqli $link): void {
	$flag = rtrim(env('STORAGE_DIR', '/var/www/storage'), '/') . '/schema-version';
	if (is_file($flag) && (int) file_get_contents($flag) >= SCHEMA_VERSION) {
		return;
	}
	$hasFavorites = $link->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Favorites'")->fetch_row()[0] > 0;
	$hasBudget = $link->query("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Users' AND COLUMN_NAME = 'budget'")->fetch_row()[0] > 0;
	if (!$hasFavorites || !$hasBudget) {
		$sql = file_get_contents(dirname(__DIR__) . '/data/migrations/002_favorites_budget.sql');
		foreach (array_filter(array_map('trim', explode(';', preg_replace('/^--.*$/m', '', $sql)))) as $statement) {
			if (stripos($statement, 'CREATE TABLE') === 0 && $hasFavorites) continue;
			if (stripos($statement, 'ALTER TABLE') === 0 && $hasBudget) continue;
			$link->query($statement);
		}
	}
	// Version 3: rate limit counters
	$link->query(trim(preg_replace('/^--.*$/m', '', file_get_contents(dirname(__DIR__) . '/data/migrations/003_rate_limits.sql')), " \n;"));
	@file_put_contents($flag, (string) SCHEMA_VERSION);
}

/*
	Run a prepared statement and return it (types: i = int, d = float, s = string)
*/
function db_query(string $sql, string $types = '', array $params = []): mysqli_stmt {
	$stmt = db()->prepare($sql);
	if ($types !== '') {
		$stmt->bind_param($types, ...$params);
	}
	$stmt->execute();
	return $stmt;
}

/*
	Escape a value before printing it in HTML
*/
function e($value): string {
	return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
}

/*
	True if a user is logged in
*/
function is_logged_in(): bool {
	return isset($_SESSION['VAR_profil']['idUser']);
}

/*
	Id of the logged in user
*/
function current_user_id(): int {
	return (int) ($_SESSION['VAR_profil']['idUser'] ?? 0);
}

/*
	Redirect to the login page if nobody is logged in (pages)
*/
function require_login_page(): void {
	if (!is_logged_in()) {
		$message = empty($_SESSION['sessionExpired']) ? 'Veuillez vous connecter' : 'Votre session a expiré, reconnectez-vous';
		unset($_SESSION['sessionExpired']);
		header('Location: registerLogin.php?message=' . urlencode($message));
		exit;
	}
}

/*
	Stop with a 401 error if nobody is logged in (AJAX endpoints)
*/
function require_login_api(): void {
	if (!is_logged_in()) {
		http_response_code(401);
		header('Content-Type: application/json');
		echo json_encode(['error' => empty($_SESSION['sessionExpired']) ? 'Connexion requise' : 'Votre session a expiré, reconnectez-vous']);
		exit;
	}
}

/*
	Send a JSON response and stop
*/
function json_response($data, int $status = 200): void {
	http_response_code($status);
	header('Content-Type: application/json; charset=utf-8');
	echo json_encode($data);
	exit;
}

/*
	Check a date in the format YYYY-MM-DD
*/
function valid_date($value): bool {
	if (!is_string($value)) {
		return false;
	}
	$d = DateTime::createFromFormat('Y-m-d', $value);
	return $d !== false && $d->format('Y-m-d') === $value;
}

/*
	Check a first or last name (letters with accents, spaces, hyphens, apostrophes)
*/
function valid_name($value): bool {
	return is_string($value) && preg_match("/^\p{L}[\p{L}\s'’-]{0,99}$/u", trim($value)) === 1;
}

/* ===================== Rate limiting ===================== */

/*
	Counters kept in the RateLimits table. A bucket is a name like "login:ip:1.2.3.4"
	(stored as a hash, so no email or IP address is kept in clear).
*/
function client_ip(): string {
	return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

/* Seconds to wait before trying again (0 = allowed). Doesn't count the request. */
function throttle_wait(string $bucket, int $max): int {
	$row = db_query('SELECT hits, resetAt FROM RateLimits WHERE bucket = ?', 's', [sha1($bucket)])->get_result()->fetch_row();
	if (!$row || $row[1] < time() || $row[0] < $max) {
		return 0;
	}
	return max(1, $row[1] - time());
}

/* Count one request in the bucket (a new window starts when the old one is over) */
function throttle_hit(string $bucket, int $window): void {
	$now = time();
	db_query(
		'INSERT INTO RateLimits (bucket, hits, resetAt) VALUES (?, 1, ?) AS new
		 ON DUPLICATE KEY UPDATE hits = IF(RateLimits.resetAt < ?, 1, RateLimits.hits + 1),
		 resetAt = IF(RateLimits.resetAt < ?, new.resetAt, RateLimits.resetAt)',
		'siii', [sha1($bucket), $now + $window, $now, $now]
	);
	if (random_int(1, 100) === 1) {
		db_query('DELETE FROM RateLimits WHERE resetAt < ?', 'i', [$now - 86400]);
	}
}

function throttle_clear(string $bucket): void {
	db_query('DELETE FROM RateLimits WHERE bucket = ?', 's', [sha1($bucket)]);
}

/* Check and count in one go: seconds to wait, or 0 */
function throttle(string $bucket, int $max, int $window): int {
	try {
		$wait = throttle_wait($bucket, $max);
		if ($wait === 0) {
			throttle_hit($bucket, $window);
		}
		return $wait;
	} catch (DatabaseUnavailable $e) {
		return 0; // the map must keep working when the database is down
	}
}

/* "Trop de tentatives, réessayez dans 12 minutes." */
function wait_message(int $seconds, string $what = 'Trop de tentatives'): string {
	$minutes = (int) ceil($seconds / 60);
	return $what . ', réessayez dans ' . ($minutes <= 1 ? '1 minute' : "$minutes minutes") . '.';
}

/* ===================== Passwords ===================== */

/* Argon2id when PHP has it, else bcrypt. Older hashes are upgraded at the next login. */
function password_algo() {
	return defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT;
}

function hash_password(string $passwd): string {
	return password_hash($passwd, password_algo());
}

/* Rules for a new password: null when it is fine, else the reason */
function password_problem(string $passwd, string $email = ''): ?string {
	if (mb_strlen($passwd) < 8) {
		return 'le mot de passe doit contenir au moins 8 caractères';
	}
	if (mb_strlen($passwd) > 128) {
		return 'le mot de passe ne doit pas dépasser 128 caractères';
	}
	if (!preg_match('/\p{L}/u', $passwd) || !preg_match('/\d/', $passwd)) {
		return 'le mot de passe doit contenir au moins une lettre et un chiffre';
	}
	if ($email !== '' && mb_strtolower($passwd) === mb_strtolower($email)) {
		return "le mot de passe ne doit pas être votre email";
	}
	return null;
}

/* ===================== Small file cache (storage folder, outside the web root) ===================== */

function cache_file(string $key): string {
	$dir = rtrim(env('STORAGE_DIR', '/var/www/storage'), '/') . '/cache';
	if (!is_dir($dir)) {
		@mkdir($dir, 0770, true);
	}
	return $dir . '/' . sha1($key) . '.json';
}

/* Cached value, or null. With $maxAge = null, an old value is also returned (used when every server fails). */
function cache_get(string $key, ?int $maxAge) {
	$file = cache_file($key);
	if (!is_file($file) || ($maxAge !== null && time() - filemtime($file) > $maxAge)) {
		return null;
	}
	$value = json_decode((string) file_get_contents($file), true);
	return is_array($value) ? $value : null;
}

function cache_set(string $key, array $value): void {
	$file = cache_file($key);
	@file_put_contents($file . '.tmp', json_encode($value));
	@rename($file . '.tmp', $file);
}
