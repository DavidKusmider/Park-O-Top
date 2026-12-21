<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Trouver un parking';
?>
<!DOCTYPE html>
<html lang="fr">
	<head>
		<?php include_once("head.php"); ?>
		<script src="./JS/index.js"></script>
		<script src="./JS/global.js"></script>
		<script src="./JS/map.js"></script>
		<script src="./JS/getParkingData.js"></script>
		<script>
			// Address typed in the header search bar (searched once the map is ready)
			window.pendingAddressSearch = <?= json_encode(mb_substr(trim($_GET['q'] ?? ''), 0, 200), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
		</script>
		<?php if (env('GOOGLE_MAPS_API_KEY') !== ''): ?>
		<script src="https://maps.googleapis.com/maps/api/js?key=<?= e(urlencode(env('GOOGLE_MAPS_API_KEY'))) ?>&callback=initMap&v=weekly&language=fr&region=FR" defer></script>
		<?php endif; ?>
	</head>

	<body>
		<?php include_once("Header.php"); ?>

		<?php
			if (!empty($_GET["message"])) {
				$error_msg = $_GET["message"];
				include("./PHP/errorMessage.php");
			}
		?>

		<main id="main" class="container map-layout">
			<aside class="card filters" id="sideBarContent" aria-label="Filtres de recherche">
				<h2 class="card__title">
					<span><i class="fa-solid fa-sliders" aria-hidden="true"></i> Filtres</span>
					<button type="button" class="icon-btn filters-toggle" onclick="toggleMenuVisibility()" aria-label="Afficher les filtres"><i class="fa-solid fa-chevron-down"></i></button>
				</h2>
				<form class="filters__body" onsubmit="getSearchFilters(); return false;">
					<div class="field">
						<label for="selectSearchParams">Département ou arrondissement</label>
						<select id="selectSearchParams">
							<option selected value="null">Autour de moi</option>
							<optgroup label="Paris - Arrondissements" id="arrondissementsOptgroup"></optgroup>
							<optgroup label="Départements d'Île-de-France" id="departementsOptgroup"></optgroup>
						</select>
					</div>
					<div class="field">
						<label for="nbMaxSlider">Nombre maximum de parkings : <output>10</output></label>
						<input id="nbMaxSlider" name="nbMaxSlider" type="range" oninput="this.previousElementSibling.querySelector('output').value = this.value;" value="10" min="1" max="200" step="1">
					</div>
					<div class="field">
						<label for="distanceSlider">Distance : <output>1</output> km</label>
						<input id="distanceSlider" name="distanceSlider" type="range" oninput="this.previousElementSibling.querySelector('output').value = this.value;" value="1" min="0.5" max="10" step="0.5">
					</div>
					<button type="submit" class="btn btn--block" style="--clr: var(--clr-blue)"><i class="fa-solid fa-filter" aria-hidden="true"></i> Appliquer mes filtres</button>
				</form>
			</aside>

			<section class="map-area" aria-label="Carte des parkings">
				<?php if (env('GOOGLE_MAPS_API_KEY') === ''): ?>
				<p class="alert alert--warning" id="mapConfigError"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>La carte est indisponible : la variable GOOGLE_MAPS_API_KEY est vide dans le fichier .env.</span></p>
				<?php endif; ?>

				<div class="map-frame">
					<span id="searchMsgBox" role="status" aria-live="polite" hidden></span>
					<div id="map"></div>
				</div>

				<div class="card" id="searchDetailsSideBar">
					<h2 class="card__title" id="titleParkSelected"><i class="fa-solid fa-square-parking" aria-hidden="true"></i> Parking sélectionné</h2>
					<dl class="parking-details" id="selectedParkingTable">
						<div><dt>Adresse</dt><dd id="addressSelectedParking"></dd></div>
						<div><dt>Places disponibles (estimation)</dt><dd id="nbSlotsSelectedParking"></dd></div>
						<div><dt>Horaires</dt><dd id="openingHoursSelectedParking"></dd></div>
						<div><dt>Paiement</dt><dd id="paymentSelectedParking"></dd></div>
					</dl>

					<div class="instruction-wrapper">
						<h3>Itinéraire</h3>
						<div class="table-wrap instruction-scroll">
							<table class="table">
								<thead><tr><th>Instructions</th><th>Distance</th></tr></thead>
								<tbody class="instruction"></tbody>
							</table>
						</div>
					</div>
				</div>
			</section>
		</main>

		<?php include_once("Footer.php"); ?>

		<script>window.addEventListener('load', initializeForms);</script>
	</body>
</html>
