<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = "Ajouter à l'historique";
?>

<!DOCTYPE html>
<html lang="fr">
	<head>
		<?php include_once("head.php"); ?>
		<script src="./JS/addToHistory.js"></script>
	</head>
	<body>
		<?php include_once("Header.php"); ?>
		<div class="contentAddToHistory">
			<div id="bannerAddToHistory" >
				<h1 id="titleAddHistory">Ajouter ce parking à votre historique</h1>
        	</div>
			<?php
				// Prefill the form with the parking selected on the map (read-only when known)
				$parking = $_SESSION['currentParking'] ?? ['name' => '', 'address' => []];
				function prefill(?string $value): string {
					return ($value === null || $value === '') ? 'value=""' : 'value="' . e($value) . '" readonly';
				}
				$address = $parking['address'];
			?>
			<?php if (!isset($_SESSION['currentParking'])): ?>
				<p class="invalid-box">Aucun parking sélectionné : choisissez d'abord un parking sur la <a href="index.php">carte</a>.</p>
			<?php endif; ?>
			<form id="addToHistoryForm" novalidate>
				<div class="input-container">
					<input required id="expenses" type="number" class="text-input" name="expenses" value="0" min="0" max="999.99" step="0.01">
					<label for="expenses" class="label">Argent dépensé (€)</label>
				</div>
				<div class="input-container">
					<input id="name" type="text" class="text-input" name="name" maxlength="100" <?= prefill($parking['name'] ?? '') ?>>
					<label for="name" class="label">Nom du parking</label>
				</div>
				<div class="input-container">
					<input id="houseNumber" type="text" class="text-input" name="houseNumber" maxlength="10" <?= prefill($address['houseNumber'] ?? '') ?>>
					<label for="houseNumber" class="label">N° de rue</label>
				</div>
				<div class="input-container">
					<input id="street" type="text" class="text-input" name="street" maxlength="100" <?= prefill($address['street'] ?? '') ?>>
					<label for="street" class="label">Nom de rue</label>
				</div>
				<div class="input-container">
					<input id="city" type="text" class="text-input" name="city" maxlength="100" <?= prefill($address['city'] ?? '') ?>>
					<label for="city" class="label">Ville</label>
				</div>
				<div class="input-container">
					<input id="country" type="text" class="text-input" name="country" maxlength="100" <?= prefill($address['country'] ?? '') ?>>
					<label for="country" class="label">Pays</label>
				</div>
				<div class="input-container">
					<input id="postalCode" type="text" inputmode="numeric" pattern="[0-9]{5}" class="text-input" name="postalCode" maxlength="5" <?= prefill($address['postalCode'] ?? '') ?>>
					<label for="postalCode" class="label">Code postal</label>
				</div>
			</form>
			
			<p id="infoBox"></p>
			<button type="button" id="btnAddToHistory" onclick="addToHistory()" <?= isset($_SESSION['currentParking']) ? '' : 'disabled' ?>>Ajouter</button>
			<div class="popupAddToHistory" id="popupAddToHistory">
				<img src="./assets/img/iconeCheckAddToHistory.png" alt="" />
				<h2>L'ajout du parking a été effectué</h2>
				<p>Vous pouvez retrouver tous vos parkings préférés dans votre historique</p>
				<button type="button" id="btnClosePopup">OK</button>
			</div>			
		</div>
		<?php include_once("Footer.php"); ?>
		
	</body>

</html>