<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Graphiques';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
	<?php include_once("head.php"); ?>
	<script src="./assets/vendor/chartjs/chart.umd.min.js"></script>
	<script src="JS/charts.js"></script>
	<script src="JS/userGraphs.js"></script>
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero">
		<div class="container">
			<span class="eyebrow">Statistiques</span>
			<h1>Graphiques</h1>
			<p>Vos dépenses et vos stationnements, mois par mois.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<form class="toolbar chart-toolbar" id="yearForm" novalidate>
			<div class="year-stepper" role="group" aria-label="Année affichée">
				<button type="button" class="icon-btn" id="prevYear" aria-label="Année précédente"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
				<label class="visually-hidden" for="yearGraph">Année</label>
				<input class="year-stepper__input" id="yearGraph" name="yearGraph" type="number" min="2000" max="2100" inputmode="numeric">
				<button type="button" class="icon-btn" id="nextYear" aria-label="Année suivante"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
			</div>
			<button type="submit" id="refreshDate" class="btn btn--sm" style="--clr: var(--clr-blue)">Afficher</button>
			<p class="chart-toolbar__hint" id="compareHint"></p>
		</form>

		<div class="stats chart-stats" aria-live="polite">
			<div class="stat" style="--stat-clr: var(--chart-1)">
				<span class="stat__icon"><i class="fa-solid fa-euro-sign" aria-hidden="true"></i></span>
				<span class="stat__label">Total dépensé</span>
				<span class="stat__value" id="statTotal">–</span>
				<span class="stat__delta" id="statTotalDelta"></span>
			</div>
			<div class="stat" style="--stat-clr: var(--chart-2)">
				<span class="stat__icon"><i class="fa-solid fa-square-parking" aria-hidden="true"></i></span>
				<span class="stat__label">Stationnements</span>
				<span class="stat__value" id="statVisits">–</span>
				<span class="stat__delta" id="statVisitsDelta"></span>
			</div>
			<div class="stat" style="--stat-clr: var(--clr-amber)">
				<span class="stat__icon"><i class="fa-solid fa-receipt" aria-hidden="true"></i></span>
				<span class="stat__label">Prix moyen d'un stationnement</span>
				<span class="stat__value" id="statAverage">–</span>
			</div>
			<div class="stat" style="--stat-clr: var(--clr-violet)">
				<span class="stat__icon"><i class="fa-solid fa-calendar-check" aria-hidden="true"></i></span>
				<span class="stat__label">Mois le plus cher</span>
				<span class="stat__value" id="statTopMonth">–</span>
			</div>
		</div>

		<div class="chart-grid">
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Dépenses</h2>
						<p>En euros, par mois</p>
					</div>
					<div class="chart-legend">
						<span style="--legend-clr: var(--chart-1)" id="legendYear"></span>
						<span class="chart-legend__ghost" id="legendPrevYear"></span>
					</div>
				</header>
				<div class="chart-box">
					<canvas id="expenses" role="img" aria-label="Dépenses par mois"></canvas>
					<div class="chart-empty" id="expensesEmpty" hidden>
						<i class="fa-solid fa-chart-line" aria-hidden="true"></i>
						<p>Aucune dépense enregistrée cette année.</p>
						<a class="btn btn--sm" style="--clr: var(--clr-green)" href="addToHistory.php"><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter un stationnement</a>
					</div>
				</div>
			</section>
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Stationnements</h2>
						<p>Nombre par mois</p>
					</div>
				</header>
				<div class="chart-box">
					<canvas id="visits" role="img" aria-label="Stationnements par mois"></canvas>
					<div class="chart-empty" id="visitsEmpty" hidden>
						<i class="fa-solid fa-chart-column" aria-hidden="true"></i>
						<p>Aucun stationnement enregistré cette année.</p>
					</div>
				</div>
			</section>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
	<script nonce="<?= csp_nonce() ?>">window.addEventListener('load', initialize);</script>
</body>
</html>
