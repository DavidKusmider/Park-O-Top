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

	<div class="contentPredictExpenses">
		<div class="graphsContainer">
			<div id="graphLegend">
                <div style="display:flex;">
                    <div style="background-color: blue; height:10px; width:25px; margin:7px"></div>
                    <span style="font-size:20px;" class="legendPredict"> : Valeurs réelles</span>
                </div>
                <br>
                <div style="display:flex;">
                    <div style="background-color: red; height:10px; width:25px; margin:7px"></div>
                    <span style="font-size:20px;" class="legendPredict"> : Valeurs prédites</span>
                </div>
			</div>
			<canvas class="graph" id="expensesPredict" ></canvas>
		</div>
	</div>
	<?php include_once("Footer.php"); ?>
	<script>window.onload = async function() {await predict(); }</script>
</body>
</html>