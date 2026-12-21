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

		<h2 class="chart-section-title">En détail</h2>
		<div class="chart-grid chart-grid--pairs">
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Dépenses cumulées</h2>
						<p id="cumulativeHint">Total depuis le 1<sup>er</sup> janvier</p>
					</div>
					<div class="chart-legend">
						<span style="--legend-clr: var(--chart-1)" id="legendCumulative"></span>
						<span class="chart-legend__ghost" id="legendCumulativePrev"></span>
						<span class="chart-legend__dashed" style="--legend-clr: var(--clr-amber)" id="legendBudget"></span>
					</div>
				</header>
				<div class="chart-box">
					<canvas id="cumulative" role="img" aria-label="Dépenses cumulées sur l'année"></canvas>
					<div class="chart-empty" id="cumulativeEmpty" hidden>
						<i class="fa-solid fa-chart-area" aria-hidden="true"></i>
						<p>Aucune dépense enregistrée cette année.</p>
					</div>
				</div>
			</section>
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Jours de la semaine</h2>
						<p id="weekdaysHint">Quand vous vous garez</p>
					</div>
				</header>
				<div class="chart-box">
					<canvas id="weekdays" role="img" aria-label="Stationnements par jour de la semaine"></canvas>
					<div class="chart-empty" id="weekdaysEmpty" hidden>
						<i class="fa-solid fa-calendar-week" aria-hidden="true"></i>
						<p>Aucun stationnement enregistré cette année.</p>
					</div>
				</div>
			</section>
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Vos parkings</h2>
						<p>Les 5 où vous dépensez le plus</p>
					</div>
				</header>
				<div class="chart-box">
					<canvas id="parkings" role="img" aria-label="Dépenses par parking"></canvas>
					<div class="chart-empty" id="parkingsEmpty" hidden>
						<i class="fa-solid fa-square-parking" aria-hidden="true"></i>
						<p>Aucun stationnement enregistré cette année.</p>
					</div>
				</div>
			</section>
			<section class="card chart-card">
				<header class="chart-card__head">
					<div>
						<h2>Gratuit ou payant</h2>
						<p>Part des stationnements</p>
					</div>
					<div class="chart-legend">
						<span style="--legend-clr: var(--clr-green)">Gratuit</span>
						<span style="--legend-clr: var(--chart-2)">Payant</span>
					</div>
				</header>
				<div class="chart-box chart-box--donut">
					<canvas id="feeShare" role="img" aria-label="Stationnements gratuits et payants"></canvas>
					<div class="chart-donut-label" id="feeShareLabel" aria-hidden="true"></div>
					<div class="chart-empty" id="feeShareEmpty" hidden>
						<i class="fa-solid fa-chart-pie" aria-hidden="true"></i>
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
