# PHP + Apache with the mysqli extension (the stack is upgraded in a later step)
FROM php:8.0-apache
RUN docker-php-ext-install mysqli && docker-php-ext-enable mysqli \
    # Folder outside the web root for contact messages that could not be emailed
    && mkdir -p /var/www/storage && chown www-data:www-data /var/www/storage
