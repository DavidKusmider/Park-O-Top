<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Historique détaillé';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
	<?php include_once("head.php"); ?>
	<script src="JS/fullHistory.js"></script>
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero">
		<div class="container">
			<span class="eyebrow">Mes stationnements</span>
			<h1>Liste des visites</h1>
			<p>Tous vos stationnements, un par un ou regroupés par parking.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<div class="toolbar" role="group" aria-label="Affichage">
			<button type="button" class="btn" style="--clr: var(--clr-blue)" onclick="createFullTable();"><i class="fa-solid fa-list" aria-hidden="true"></i> <span id="fullList">Liste complète</span></button>
			<button type="button" class="btn" style="--clr: var(--clr-green)" onclick="createTableByParking();"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> Liste par parking</button>
			<a href="history.php" class="btn" style="--clr: var(--clr-neutral)"><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Retour</a>
		</div>
		<div class="table-wrap">
			<table class="table" id="tableFullHistory"></table>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
	<script>window.addEventListener('load', createFullTable);</script>
</body>
</html>
