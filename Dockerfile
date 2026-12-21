# syntax=docker/dockerfile:1

# ---------- Stage 1: PHP packages (Composer) ----------
# Only composer.json and composer.lock are copied, so this layer is rebuilt only when they change.
FROM composer:2.9 AS vendor
WORKDIR /build
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --optimize-autoloader \
        --ignore-platform-req=ext-mysqli

# ---------- Stage 2: the web application (PHP 8.5 + Apache, Debian 13) ----------
FROM php:8.5-apache-trixie AS app

# PHP extension for MySQL, production php.ini, Apache modules and settings
RUN docker-php-ext-install mysqli \
    && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && a2enmod headers \
    && echo 'ErrorDocument 404 /404.php' > /etc/apache2/conf-available/parkotop-errors.conf \
    && echo 'ServerName localhost' > /etc/apache2/conf-available/servername.conf
COPY docker/apache-security.conf /etc/apache2/conf-available/zz-parkotop-security.conf
COPY docker/php-security.ini "$PHP_INI_DIR/conf.d/zz-parkotop.ini"
RUN a2enconf parkotop-errors servername zz-parkotop-security \
    # Writable folder outside the web root: cache, contact messages, schema version
    && mkdir -p /var/www/storage && chown www-data:www-data /var/www/storage

# Composer packages outside the web root (never served)
COPY --from=vendor /build/vendor /var/www/vendor

# Application files (.dockerignore keeps out .git, .env, docs, data…). Owned by root: read-only for Apache.
COPY . /var/www/html/

# Healthy when Apache answers
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD curl -fsS -o /dev/null http://127.0.0.1/health.php || exit 1

EXPOSE 80

# ---------- Optional tool: import of OpenStreetMap data (osmium + PHP CLI) ----------
# Built only when asked: docker compose --profile tools run --rm osm-import
FROM ubuntu:24.04 AS osm-import
RUN export DEBIAN_FRONTEND=noninteractive && apt-get update \
    && apt-get install -y --no-install-recommends osmium-tool php-cli php-mysql curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY docker/osm/ /opt/osm/
RUN chmod +x /opt/osm/import.sh
ENTRYPOINT ["/opt/osm/import.sh"]
