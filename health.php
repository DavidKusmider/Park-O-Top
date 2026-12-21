<?php
// Health check for Docker (no session, no database): Apache and PHP answer
header('Content-Type: text/plain');
header('Cache-Control: no-store');
echo 'ok';
