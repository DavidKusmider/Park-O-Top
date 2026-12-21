# PHP + Apache with the mysqli extension (the stack is upgraded in a later step)
FROM php:8.0-apache
COPY docker/apache-security.conf /etc/apache2/conf-available/zz-parkotop-security.conf
COPY docker/php-security.ini /usr/local/etc/php/conf.d/parkotop-security.ini
RUN docker-php-ext-install mysqli && docker-php-ext-enable mysqli \
    # Folder outside the web root for contact messages that could not be emailed, and the cache
    && mkdir -p /var/www/storage && chown www-data:www-data /var/www/storage \
    # Custom "page not found"
    && echo 'ErrorDocument 404 /404.php' > /etc/apache2/conf-available/parkotop-errors.conf \
    && a2enmod headers \
    && a2enconf parkotop-errors zz-parkotop-security
