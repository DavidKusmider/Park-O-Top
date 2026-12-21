---
title: Security
date: 2026-12-21
tags: [park-o-top, security]
---

![Security](assets/banners/06-security.svg)

# Security

What protects the accounts, the data and the server, and where it is in the code.
Most of it is in `PHP/config.php` (shared by every page) and `docker/` (Apache and PHP settings).

## Summary

| Threat | Protection | Where |
|---|---|---|
| Stolen database | Argon2id password hashes | `hash_password()` in `config.php` |
| Password guessing | Rate limits per account and per address | `connectionCheck.php`, `RateLimits` table |
| Forged requests from another site (CSRF) | Secret token in every form and `fetch()` | `csrf_valid()`, `JS/security.js` |
| Injected scripts (XSS) | Escaped output and a Content-Security-Policy with a nonce | `e()`, `send_security_headers()` |
| SQL injection | Prepared statements only | `db_query()` |
| Session theft | HttpOnly, SameSite=Lax, Secure cookie; new id at log-in; 2-hour idle limit | `config.php` |
| Reading another user's data | Every query filters on the session user id | `visit.php`, `favorites.php`, `queryMysqliReadOnly.php` |
| Leaked keys | Keys only in `.env`, read by the server | `env()`, `.gitignore`, `.dockerignore` |
| Private files served by mistake | Apache returns 404 for them | `docker/apache-security.conf` |

## Passwords

![Password hashing: Argon2id with a random salt; old bcrypt hashes are upgraded at the next log-in](assets/diagrams/password-hash.svg)

- New passwords are hashed with **Argon2id** (`password_hash` with `PASSWORD_ARGON2ID`). The salt is random and stored in the hash.
- Older **bcrypt** hashes still work, and are replaced by Argon2id at the next successful log-in (`password_needs_rehash`).
- Rules for a new password (`password_problem()`): 8 to 128 characters, at least one letter and one digit, and not the email address.
- When the email has no account, the server still checks a dummy hash, so the answer time does not tell which emails exist.
- Changing the password or deleting the account asks for the current password (5 wrong tries per 15 minutes).

## Rate limits

![Log-in rate limit: wrong passwords are counted in a 15-minute window; after the fifth one, the next try must wait](assets/diagrams/throttle.svg)

The counters live in the `RateLimits` table. A bucket is a name such as `login:ip:203.0.113.7`, stored as its SHA-1.

| Action | Limit | Window |
|---|---|---|
| Wrong log-in, same account from the same address | 5 | 15 min |
| Wrong log-in, any account from the same address | 20 | 15 min |
| Wrong current password (account page) | 5 | 15 min |
| New accounts from one address | 5 | 1 hour |
| Contact messages from one address | 5 | 1 hour |
| Car park searches | 60 | 10 min |
| Address searches | 60 | 10 min |
| Address of a car park (OpenCage) | 60 | 10 min |
| Photos | 120 | 10 min |

A blocked user sees how long to wait ("Trop de tentatives… réessayez dans N minutes"). A successful log-in clears the account counter.

> [!WARNING]
> The address is `REMOTE_ADDR`. Behind a reverse proxy every visitor has the proxy's address, so they share the limits. `TRUST_PROXY=1` only tells the site that the connection is HTTPS; it does not read `X-Forwarded-For`.

## CSRF (cross-site request forgery)

![CSRF: the token from the session must come back with each form; a forged form has none and is refused](assets/diagrams/csrf.svg)

- `csrf_token()` creates 32 random bytes per session.
- Forms carry it in a hidden `csrf_token` field (`csrf_field()`); `head.php` also puts it in a `<meta name="csrf-token">` tag.
- `JS/security.js` wraps `fetch()` and adds the `X-CSRF-Token` header to every POST, PUT, PATCH or DELETE sent to the site.
- `csrf_valid()` compares it with `hash_equals()`. A missing or wrong token gives `403` for APIs, or a message on the form.
- Every endpoint that changes data accepts **POST only** (`require_post_api()`, `require_post_form()`), and log-out is a POST form too.

## Sessions

| Setting | Value |
|---|---|
| Cookie name | `parkotop`, or `__Host-parkotop` over HTTPS (bound to the exact host) |
| Flags | `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS |
| Strict mode | Unknown session ids are refused; no id in URLs |
| New id | At log-in, at sign-up and when the session expires (`session_regenerate_id(true)`) |
| Idle limit | 2 hours without a request (`SESSION_IDLE_SECONDS`), then "Votre session a expiré" |
| Log-out | Destroys the session data and the cookie |

## HTTP headers

Set by PHP on every page (`send_security_headers()`):

```text
Content-Security-Policy: default-src 'self';
  script-src 'self' 'nonce-…';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https://*.basemaps.cartocdn.com https://commons.wikimedia.org
          https://upload.wikimedia.org https://*.fbcdn.net;
  font-src 'self';
  connect-src 'self' https://router.project-osrm.org https://routing.openstreetmap.de;
  object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
Strict-Transport-Security: max-age=31536000; includeSubDomains   (HTTPS only)
```

- The **nonce** is new for each page. Only scripts from the site and inline scripts with the nonce run; no page uses `onclick=` attributes.
- `style-src` allows inline styles for the `style=""` attributes and the map library.
- The `google-maps` branch adds the Google Maps hosts to the policy.

Set by Apache on every file (`docker/apache-security.conf`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (geolocation for the site only; camera, microphone, payment and USB off), `Cross-Origin-Opener-Policy: same-origin`. `ServerTokens Prod`, `ServerSignature Off` and `expose_php = Off` hide the versions.

## Files Apache refuses to serve

`docker/apache-security.conf` answers **404** for:

- hidden files (`.env`, `.git`…), except `.well-known`;
- the folders `data/`, `docs/`, `docker/`, `storage/`, `node_modules/`, `vendor/`;
- the extensions `.sql`, `.md`, `.yml`, `.lock`, `.log`, `.sh`, `.ini`, `.env`, `.conf`, backups;
- `Dockerfile`, `composer.json`, and the PHP files that are only included (`config.php`, `errorMessage.php`, `head.php`, `Header.php`, `Footer.php`).

Directory listing is off. PHPMailer and the cache are outside the web root (`/var/www/vendor`, `/var/www/storage`).

## Output and input

- **Escaping**: every value printed in HTML goes through `e()` (`htmlspecialchars` with `ENT_QUOTES`, UTF-8). JavaScript writes data with `textContent`, or through `escapeHtml()` when it builds markup; `innerHTML` only receives fixed markup.
- **SQL**: `db_query()` always uses prepared statements with typed parameters.
- **Validation**: dates (`valid_date()`), names (`valid_name()`), prices, positions and lengths are checked on the server, not only in the browser.
- **CSV export**: a cell that starts with `=`, `+`, `-` or `@` is prefixed so that spreadsheets do not run it as a formula.
- **Errors**: `display_errors = Off`; errors go to the container log. A database problem shows a short reason with no secret ("Base de données indisponible…").

## Secrets

- All keys and passwords come from environment variables, loaded from `.env` by Docker Compose (`env_file`). `.env` is in `.gitignore` and `.dockerignore`; `.env.example` lists every variable with no value.
- Keys that must stay secret (**OpenCage**, **SMTP**, **Mapillary**, **MySQL**) are used only by PHP.
- The **CARTO** and **Google Maps** keys are visible in the browser by design: restrict them to your domain in their consoles.

Related: [Architecture](03-architecture.md) · [Data model](05-data-model.md) · [Configuration](12-configuration.md)
