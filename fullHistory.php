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
		<div class="toolbar">
			<div class="segmented" role="group" aria-label="Affichage">
				<button type="button" id="viewFull" aria-pressed="true" onclick="createFullTable();"><i class="fa-solid fa-list" aria-hidden="true"></i> <span id="fullList">Liste complète</span></button>
				<button type="button" id="viewByParking" aria-pressed="false" onclick="createTableByParking();"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> Liste par parking</button>
			</div>
			<div class="search-input toolbar__grow">
				<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
				<label for="tableFilter" class="visually-hidden">Filtrer les visites</label>
				<input class="input" id="tableFilter" type="search" placeholder="Filtrer : ville, rue, parking…" oninput="filterTable()">
			</div>
			<span class="muted" id="tableCount" aria-live="polite"></span>
		</div>
		<div class="table-wrap">
			<table class="table" id="tableFullHistory"></table>
			<div class="empty-state" id="tableEmpty" hidden>
				<i class="fa-solid fa-square-parking" aria-hidden="true"></i>
				<strong>Aucune visite pour le moment</strong>
				<p>Choisissez un parking sur la carte, puis « Ajouter à mon historique ».</p>
				<a class="btn btn--sm" style="--clr: var(--clr-red)" href="index.php"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Ouvrir la carte</a>
			</div>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
	<script>window.addEventListener('load', createFullTable);</script>
</body>
</html>
