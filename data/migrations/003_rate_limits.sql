-- Rate limit counters (login, sign-up, contact form, address lookups)
CREATE TABLE IF NOT EXISTS RateLimits (
	bucket CHAR(40) NOT NULL PRIMARY KEY,
	hits INT UNSIGNED NOT NULL,
	resetAt INT UNSIGNED NOT NULL,
	KEY idx_reset (resetAt)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
