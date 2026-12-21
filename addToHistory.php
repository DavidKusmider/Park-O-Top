<?php
require_once __DIR__ . '/PHP/config.php';
require_login_page();
$pageTitle = "Ajouter à l'historique";

// Prefill the form with the parking selected on the map (read-only when known)
$parking = $_SESSION['currentParking'] ?? ['name' => '', 'address' => []];
$address = $parking['address'];
function prefill(?string $value): string {
	return ($value === null || $value === '') ? 'value=""' : 'value="' . e($value) . '" readonly';
}
?>
<!DOCTYPE html>
<html lang="fr">
	<head>
		<?php include_once("head.php"); ?>
		<script src="./JS/addToHistory.js"></script>
	</head>
	<body>
		<?php include_once("Header.php"); ?>

		<section class="page-hero">
			<div class="container">
				<span class="eyebrow">Historique</span>
				<h1 id="titleAddHistory">Ajouter ce parking</h1>
				<p>Indiquez combien vous avez payé : la visite est ajoutée à votre historique à la date d'aujourd'hui.</p>
			</div>
		</section>

		<main id="main" class="container page">
			<?php if (!isset($_SESSION['currentParking'])): ?>
				<p class="alert alert--warning"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>Aucun parking sélectionné : choisissez d'abord un parking sur la <a href="index.php">carte</a>.</span></p>
			<?php endif; ?>

			<div class="card">
				<form id="addToHistoryForm" novalidate onsubmit="addToHistory(); return false;">
					<div class="field" style="max-width: 280px;">
						<label for="expenses">Argent dépensé (€)</label>
						<div class="affix">
							<input required id="expenses" type="number" name="expenses" value="0" min="0" max="999.99" step="0.01" inputmode="decimal">
							<span class="affix__end" aria-hidden="true">€</span>
						</div>
						<span class="field__hint">La visite est datée d'aujourd'hui.</span>
					</div>

					<h2 class="card__title"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> Parking</h2>
					<div class="form-grid">
						<div class="field">
							<label for="name">Nom du parking</label>
							<input id="name" type="text" name="name" maxlength="100" <?= prefill($parking['name'] ?? '') ?>>
						</div>
						<div class="field">
							<label for="houseNumber">N° de rue</label>
							<input id="houseNumber" type="text" name="houseNumber" maxlength="10" <?= prefill($address['houseNumber'] ?? '') ?>>
						</div>
						<div class="field">
							<label for="street">Rue</label>
							<input id="street" type="text" name="street" maxlength="100" <?= prefill($address['street'] ?? '') ?>>
						</div>
						<div class="field">
							<label for="city">Ville</label>
							<input id="city" type="text" name="city" maxlength="100" <?= prefill($address['city'] ?? '') ?>>
						</div>
						<div class="field">
							<label for="postalCode">Code postal</label>
							<input id="postalCode" type="text" inputmode="numeric" pattern="[0-9]{5}" name="postalCode" maxlength="5" <?= prefill($address['postalCode'] ?? '') ?>>
						</div>
						<div class="field">
							<label for="country">Pays</label>
							<input id="country" type="text" name="country" maxlength="100" <?= prefill($address['country'] ?? '') ?>>
						</div>
					</div>

					<p id="infoBox" role="alert"></p>
					<div class="card__actions">
						<button type="submit" class="btn btn--solid" style="--clr: var(--clr-green)" id="btnAddToHistory" <?= isset($_SESSION['currentParking']) ? '' : 'disabled' ?>><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter</button>
						<a href="index.php" class="btn" style="--clr: var(--clr-neutral)">Retour à la carte</a>
					</div>
				</form>
			</div>

			<div class="modal" id="popupAddToHistory" role="dialog" aria-modal="true" aria-labelledby="popupTitle">
				<div class="modal__box">
					<span class="modal__icon"><i class="fa-solid fa-check" aria-hidden="true"></i></span>
					<h2 id="popupTitle">Parking ajouté</h2>
					<p class="muted">Vous pouvez retrouver tous vos parkings dans votre historique.</p>
					<div class="card__actions" style="justify-content: center;">
						<button type="button" class="btn btn--solid" style="--clr: var(--clr-green)" id="btnClosePopup">OK</button>
						<a href="history.php" class="btn" style="--clr: var(--clr-blue)">Voir l'historique</a>
					</div>
				</div>
			</div>
		</main>
		<?php include_once("Footer.php"); ?>
	</body>
</html>
