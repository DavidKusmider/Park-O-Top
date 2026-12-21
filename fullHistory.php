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

	<div id="bannerFullHistory">
		<h1 id="titleAddHistory">Liste détaillée des parkings utilisés</h1>
	</div>
	<div id="contentFullHistory">
		<a class="detailsButtons" style="--clr:#6eff3e" onclick="createFullTable();"><span id="fullList">Liste complète</span><i></i></a>
		<a class="detailsButtons" style="--clr:#6eff3e" onclick="createTableByParking();"><span>Liste par parking</span><i></i></a>
		<table id="tableFullHistory"></table>
	</div>

	<?php include_once("Footer.php"); ?>
	<script>window.onload = createFullTable;</script>
</body>
</html>