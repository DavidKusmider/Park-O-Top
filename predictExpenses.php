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
		<div class="card">
			<div class="chart-legend" id="graphLegend">
				<span class="legendPredict" style="--legend-clr: var(--chart-1)">Valeurs réelles</span>
				<span class="legendPredict" style="--legend-clr: var(--chart-2)">Valeurs prédites</span>
			</div>
			<div class="chart-box"><canvas id="expensesPredict" aria-label="Prédiction des dépenses mensuelles"></canvas></div>
		</div>
	</main>
	<?php include_once("Footer.php"); ?>
	<script>window.addEventListener('load', () => predict());</script>
</body>
</html>
