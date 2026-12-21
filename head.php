<?php require_once __DIR__ . '/PHP/config.php'; ?>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="csrf-token" content="<?= e(csrf_token()) ?>" />
<title><?= empty($pageTitle) ? "PARK'O TOP" : e($pageTitle) . " - PARK'O TOP" ?></title>

<meta name="keywords" content="parking app,park'o top,projet web,parking,recherche parking,stationnement,localisation,voiture,place parking,trajet parking,itineraire parking"/>
<meta name="description" content="Ce site internet aide les automobilistes à trouver une place de parking facilement et rapidement."/>
<meta name="author" content="MENEUST Robin, ETRILLARD Yann, KUSMIDER David, BARRÉ Romain, RUELLAN Baptiste"/>

<!-- Theme chosen by the user (kept in the session), applied before the page is drawn -->
<script nonce="<?= csp_nonce() ?>">document.documentElement.dataset.theme = <?= json_encode(!empty($_SESSION['darkModeOn']) ? 'dark' : 'light') ?>;</script>

<!-- Icons (served locally) -->
<link rel="stylesheet" href="./assets/vendor/fontawesome/css/all.min.css" />

<!-- Design system: tokens (theme.css) then components and pages (app.css) -->
<link rel="stylesheet" href="./assets/css/theme.css" />
<link rel="stylesheet" href="./assets/css/app.css" />
<script src="./JS/security.js"></script>
<script nonce="<?= csp_nonce() ?>">window.PARKOTOP = { loggedIn: <?= is_logged_in() ? 'true' : 'false' ?>, googleMapId: <?= json_encode(env('GOOGLE_MAPS_MAP_ID') ?: 'DEMO_MAP_ID', JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?> };</script>
<script src="./JS/theme.js" defer></script>
<script src="./JS/timer.js" defer></script>
<script src="./JS/easter.js" defer></script>
<link rel="icon" type="image/png" href="./assets/img/logo3.png" />
