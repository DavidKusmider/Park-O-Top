<?php
/*
	Shared configuration and helpers.
	Every secret comes from environment variables (see .env.example).
	docker-compose loads them from the .env file at the project root.
*/

if (session_status() !== PHP_SESSION_ACTIVE) {
	session_start();
}

/*
	Read an environment variable, with a default value
*/
function env(string $name, string $default = ''): string {
	$value = getenv($name);
	return ($value === false || $value === '') ? $default : $value;
}

/*
	Open (once) the connection to the database, with the application user (not root)
*/
function db(): mysqli {
	static $link = null;
	if ($link === null) {
		mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
		try {
			$link = new mysqli(
				env('DB_HOST', 'db'),
				env('MYSQL_USER'),
				env('MYSQL_PASSWORD'),
				env('MYSQL_DATABASE', 'usersdata')
			);
			$link->set_charset('utf8mb4');
			migrate_schema($link);
		} catch (mysqli_sql_exception $e) {
			error_log('Database connection failed: ' . $e->getMessage());
			http_response_code(503);
			exit('Base de données indisponible, réessayez dans quelques instants.');
		}
	}
	return $link;
}

/*
	Bring an existing database up to date (new databases already get it from data/init.sql).
	A flag file avoids checking on every request.
*/
const SCHEMA_VERSION = 2;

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
		header('Location: registerLogin.php?message=' . urlencode('Veuillez vous connecter'));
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
		echo json_encode(['error' => 'Connexion requise']);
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
