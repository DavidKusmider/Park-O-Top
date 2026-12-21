<?php
require_once __DIR__ . '/PHP/config.php';
http_response_code(404);
$pageTitle = 'Place introuvable';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
	<base href="/"><?php /* relative links also work from /some/missing/folder/ */ ?>
	<?php include_once(__DIR__ . "/head.php"); ?>
</head>

<body>
	<?php include_once(__DIR__ . "/Header.php"); ?>

	<main id="main" class="container page not-found">
		<div class="not-found__sign" aria-hidden="true">
			<span class="not-found__p">P</span>
			<span class="not-found__code">404</span>
		</div>
		<h1>Place introuvable</h1>
		<p class="muted">Cette page s'est garée ailleurs. Elle a peut-être été déplacée, ou l'adresse contient une faute de frappe.</p>
		<div class="not-found__road" aria-hidden="true"><i class="fa-solid fa-car-side"></i></div>
		<div class="card__actions not-found__actions">
			<a class="btn btn--solid" style="--clr: var(--clr-red)" href="index.php"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Retour à la carte</a>
			<a class="btn" style="--clr: var(--clr-neutral)" href="form.php"><i class="fa-solid fa-envelope" aria-hidden="true"></i> Signaler un lien cassé</a>
		</div>
	</main>

	<?php include_once(__DIR__ . "/Footer.php"); ?>
</body>
</html>
