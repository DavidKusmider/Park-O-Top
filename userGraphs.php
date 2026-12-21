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
		<form class="toolbar" onsubmit="window.refreshDate(); return false;">
			<div class="field" style="margin: 0;">
				<label for="yearGraph">Année</label>
				<input class="input" id="yearGraph" name="yearGraph" type="number" min="2000" max="2100" style="max-width: 140px;">
			</div>
			<button type="submit" id="refreshDate" class="btn" style="--clr: var(--clr-blue)">Valider</button>
		</form>
		<div class="chart-grid">
			<div class="card"><div class="chart-box"><canvas id="expenses" aria-label="Dépenses par mois"></canvas></div></div>
			<div class="card"><div class="chart-box"><canvas id="visits" aria-label="Stationnements par mois"></canvas></div></div>
		</div>
	</main>

	<?php include_once("Footer.php"); ?>
	<script>window.addEventListener('load', initialize);</script>
</body>
</html>
