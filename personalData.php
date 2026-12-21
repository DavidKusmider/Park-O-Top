<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Données personnelles';
?>

<!DOCTYPE html>
<html lang="fr">
<head>
	<?php include_once("head.php"); ?>
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero">
		<div class="container">
			<span class="eyebrow">RGPD</span>
			<h1>Données personnelles</h1>
			<p>Politique de protection des données personnelles.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<article class="card prose">
			<p><strong>Dernière mise à jour : juin 2023</strong></p>
			<p>Le groupe PARK'O TOP est soucieux de la protection des données personnelles. Il met en œuvre une démarche d'amélioration continue de sa conformité au Règlement général de protection des données (RGPD), à la Directive ePrivacy, ainsi qu'à la loi n° 78-17 du 6 janvier 1978 dite Informatique et Libertés pour assurer le meilleur niveau de protection à vos données personnelles.</p>
			<p>Pour toute information sur la protection des données personnelles, vous pouvez également consulter le site de la Commission Nationale de l'Informatique et des Libertés <a href="https://www.cnil.fr" target="_blank" rel="noopener">www.cnil.fr</a>.</p>
			<h2>Exercer vos droits</h2>
			<p>Vous voulez exercer vos droits sur vos données personnelles ? Contactez-nous avec le formulaire de contact.</p>
			<a href="./form.php" class="btn btn--solid">Nous contacter</a>
		</article>
	</main>

	<?php include_once("Footer.php"); ?>
</body>
</html>
