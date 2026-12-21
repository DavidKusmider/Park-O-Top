<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = 'Prédiction des dépenses';
?>
<!DOCTYPE html>
<html lang="fr">
<head>
	<?php include_once("head.php"); ?>
	<script src="./assets/vendor/chartjs/chart.umd.min.js"></script>
	<script src="JS/charts.js"></script>
	<script src="JS/predictExpenses.js"></script>
</head>

<body>
	<?php include_once("Header.php"); ?>

	<section class="page-hero">
		<div class="container">
			<span class="eyebrow">Statistiques</span>
			<h1>Prédiction des dépenses</h1>
			<p>Une estimation de vos dépenses des 5 prochains mois, à partir de vos 6 derniers mois et de vos habitudes de chaque mois.</p>
		</div>
	</section>

	<main id="main" class="container page">
		<div class="stats chart-stats" aria-live="polite">
			<div class="stat" style="--stat-clr: var(--chart-2)">
				<span class="stat__icon"><i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i></span>
				<span class="stat__label">Prévu sur les 5 prochains mois</span>
				<span class="stat__value" id="statPredicted">–</span>
			</div>
			<div class="stat" style="--stat-clr: var(--chart-1)">
				<span class="stat__icon"><i class="fa-solid fa-calendar-days" aria-hidden="true"></i></span>
				<span class="stat__label">Moyenne des 6 derniers mois</span>
				<span class="stat__value" id="statKnownAverage">–</span>
			</div>
			<div class="stat" style="--stat-clr: var(--clr-amber)">
				<span class="stat__icon"><i class="fa-solid fa-arrow-trend-up" aria-hidden="true" id="statTrendIcon"></i></span>
				<span class="stat__label">Tendance</span>
				<span class="stat__value" id="statTrend">–</span>
			</div>
		</div>

		<section class="card chart-card">
			<header class="chart-card__head">
				<div>
					<h2>Dépenses mensuelles</h2>
					<p>En euros : les 6 derniers mois, puis la prévision</p>
				</div>
				<div class="chart-legend" id="graphLegend">
					<span class="legendPredict" style="--legend-clr: var(--chart-1)">Valeurs réelles</span>
					<span class="legendPredict chart-legend__dashed" style="--legend-clr: var(--chart-2)">Valeurs prédites</span>
				</div>
			</header>
			<div class="chart-box chart-box--tall"><canvas id="expensesPredict" role="img" aria-label="Prédiction des dépenses mensuelles"></canvas></div>
			<p class="chart-note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i> La prévision mélange la tendance récente et vos habitudes de chaque mois. Elle s'affine avec le nombre de stationnements enregistrés.</p>
		</section>
	</main>
	<?php include_once("Footer.php"); ?>
	<script nonce="<?= csp_nonce() ?>">window.addEventListener('load', () => predict());</script>
</body>
</html>
