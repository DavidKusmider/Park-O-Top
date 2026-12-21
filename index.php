<?php
require_once __DIR__ . '/PHP/config.php';
$pageTitle = 'Trouver un parking';
$query = mb_substr(trim($_GET['q'] ?? ''), 0, 200);
?>
<!DOCTYPE html>
<html lang="fr">
	<head>
		<?php include_once("head.php"); ?>
<?php if (env('GOOGLE_MAPS_API_KEY')): ?>
		<script>
			// Google Maps bootstrap loader: the libraries are loaded on demand with google.maps.importLibrary()
			(g=>{var h,a,k,p="The Google Maps JavaScript API",c="google",l="importLibrary",q="__ib__",m=document,b=window;b=b[c]||(b[c]={});var d=b.maps||(b.maps={}),r=new Set,e=new URLSearchParams,u=()=>h||(h=new Promise(async(f,n)=>{await (a=m.createElement("script"));e.set("libraries",[...r]+"");for(k in g)e.set(k.replace(/[A-Z]/g,t=>"_"+t[0].toLowerCase()),g[k]);e.set("callback",c+".maps."+q);a.src=`https://maps.${c}apis.com/maps/api/js?`+e;d[q]=f;a.onerror=()=>h=n(Error(p+" could not load."));a.nonce=m.querySelector("script[nonce]")?.nonce||"";m.head.append(a)}));d[l]?console.warn(p+" only loads once. Ignoring:",g):d[l]=(f,...n)=>r.add(f)&&u().then(()=>d[l](f,...n))})({
				key: <?= json_encode(env('GOOGLE_MAPS_API_KEY'), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>,
				v: "weekly",
				language: "fr",
				region: "FR"
			});
		</script>
<?php endif; ?>
		<script src="./JS/global.js"></script>
		<script src="./JS/index.js"></script>
		<script src="./JS/map.js"></script>
		<script src="./JS/getParkingData.js"></script>
		<script>
			// Address typed in a search bar (searched once the page is ready)
			window.pendingAddressSearch = <?= json_encode($query, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>;
		</script>
	</head>

	<body class="page-explore">
		<?php include_once("Header.php"); ?>

		<main id="main" class="explore">
			<div class="explore__map">
				<div id="map" aria-label="Carte des parkings"></div>
				<div class="map-config-error" id="mapConfigError"<?= env('GOOGLE_MAPS_API_KEY') ? ' hidden' : '' ?>>
					<div>
						<i class="fa-solid fa-map-location-dot fa-2x" aria-hidden="true"></i>
						<p>La carte Google Maps n'est pas disponible (clé <code>GOOGLE_MAPS_API_KEY</code> absente ou refusée). La recherche de parkings fonctionne quand même dans la liste.</p>
					</div>
				</div>
				<span id="searchMsgBox" role="status" aria-live="polite" hidden></span>
			</div>

			<aside class="panel" id="sideBarContent" aria-label="Recherche de parkings">
				<button type="button" class="panel__handle" onclick="toggleMenuVisibility()" aria-label="Agrandir ou réduire le panneau"></button>

				<div class="panel__top">
					<form class="panel__search" id="search-address-form" role="search" onsubmit="searchAddressFromPanel(); return false;">
						<div class="search-input">
							<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
							<label for="search-address-text" class="visually-hidden">Adresse, ville ou lieu</label>
							<input class="input" id="search-address-text" name="q" type="search" maxlength="200" autocomplete="street-address" placeholder="Adresse, ville, lieu…" value="<?= e($query) ?>">
						</div>
						<button type="submit" class="btn btn--solid btn--icon" style="--clr: var(--clr-red)" aria-label="Rechercher"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
					</form>

					<button type="button" class="btn btn--block" style="--clr: var(--clr-blue)" id="nearMeButton" onclick="searchNearUser()"><i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i> Parkings autour de moi</button>

					<details class="filters" id="filtersBox">
						<summary><i class="fa-solid fa-sliders" aria-hidden="true"></i> Filtres <span class="summary__value" id="filtersSummary"></span> <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>
						<form class="filters__body" onsubmit="getSearchFilters(); return false;">
							<div class="field">
								<label for="selectSearchParams">Zone</label>
								<select id="selectSearchParams">
									<option selected value="null">Autour du lieu recherché</option>
									<optgroup label="Paris - Arrondissements" id="arrondissementsOptgroup"></optgroup>
									<optgroup label="Départements d'Île-de-France" id="departementsOptgroup"></optgroup>
								</select>
							</div>
							<div class="field">
								<label for="distanceSlider">Distance maximale : <output>1</output> km</label>
								<input id="distanceSlider" name="distanceSlider" type="range" oninput="this.previousElementSibling.querySelector('output').value = this.value;" value="1" min="0.5" max="10" step="0.5">
							</div>
							<div class="field">
								<label for="nbMaxSlider">Nombre de parkings : <output>10</output></label>
								<input id="nbMaxSlider" name="nbMaxSlider" type="range" oninput="this.previousElementSibling.querySelector('output').value = this.value;" value="10" min="1" max="100" step="1">
							</div>
							<button type="submit" class="btn btn--block btn--sm" style="--clr: var(--clr-neutral)"><i class="fa-solid fa-rotate" aria-hidden="true"></i> Appliquer et rechercher</button>
						</form>
					</details>
				</div>

				<div class="segmented panel__tabs" id="panelTabs" role="group" aria-label="Listes">
					<button type="button" data-tab="results" aria-pressed="true"><i class="fa-solid fa-list" aria-hidden="true"></i> Résultats</button>
					<button type="button" data-tab="favorites" aria-pressed="false"><i class="fa-solid fa-star" aria-hidden="true"></i> Favoris <span class="tab-count" id="favoritesCount"></span></button>
				</div>

				<div class="panel__body" id="panelBody">
					<section id="resultsView" aria-live="polite">
						<div class="empty-state" id="resultsEmpty">
							<i class="fa-solid fa-square-parking" aria-hidden="true"></i>
							<strong>Trouvez un parking</strong>
							<p>Cherchez une adresse ou utilisez votre position : les parkings publics proches s'affichent ici, du plus proche au plus loin.</p>
						</div>
						<div id="resultsBlock" hidden>
							<div class="results__head">
								<h2 id="resultsCount"></h2>
								<label class="visually-hidden" for="resultsSort">Trier les parkings</label>
								<select id="resultsSort">
									<option value="distance">Les plus proches</option>
									<option value="capacity">Les plus grands</option>
									<option value="free">Gratuits d'abord</option>
								</select>
							</div>
							<ul class="results" id="resultsList"></ul>
						</div>
					</section>

					<section id="favoritesView" hidden>
						<div class="empty-state" id="favoritesEmpty">
							<i class="fa-regular fa-star" aria-hidden="true"></i>
							<strong>Aucun favori</strong>
							<p>Ouvrez un parking et touchez l'étoile pour le retrouver ici en un clic.</p>
						</div>
						<ul class="results" id="favoritesList"></ul>
					</section>

					<section class="details" id="searchDetailsSideBar" hidden aria-labelledby="titleParkSelected">
						<div class="details__top">
							<button type="button" class="icon-btn" id="backToResults" aria-label="Retour à la liste"><i class="fa-solid fa-arrow-left"></i></button>
							<div>
								<h2 id="titleParkSelected"></h2>
								<p class="details__address" id="addressSelectedParking"></p>
							</div>
							<button type="button" class="icon-btn fav-btn" id="favoriteButton" aria-pressed="false" aria-label="Ajouter aux favoris" title="Ajouter aux favoris"><i class="fa-regular fa-star"></i></button>
						</div>
						<div class="details__badges" id="paymentSelectedParking"></div>

						<div class="details__actions">
							<button type="button" class="btn btn--solid" style="--clr: var(--clr-blue)" id="routeButton"><i class="fa-solid fa-route" aria-hidden="true"></i> Itinéraire</button>
							<a class="btn" style="--clr: var(--clr-neutral)" id="externalNavLink" href="#" target="_blank" rel="noopener"><i class="fa-solid fa-diamond-turn-right" aria-hidden="true"></i> Ouvrir dans Maps</a>
							<button type="button" class="btn" style="--clr: var(--clr-amber)" id="timerButton"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> Minuteur</button>
							<a class="btn btn--wide" style="--clr: var(--clr-green)" id="addVisitLink" href="addToHistory.php"><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter à mon historique</a>
						</div>

						<dl class="facts" id="selectedParkingTable">
							<div class="wide">
								<dt>Places libres (estimation)</dt>
								<dd><span id="nbSlotsSelectedParking"></span><div class="gauge" id="slotsGauge" hidden><span></span></div></dd>
							</div>
							<div><dt>Distance</dt><dd id="distanceSelectedParking"></dd></div>
							<div><dt>Capacité</dt><dd id="capacitySelectedParking"></dd></div>
							<div class="wide"><dt>Horaires</dt><dd id="openingHoursSelectedParking"></dd></div>
						</dl>

						<div id="routeBox" hidden>
							<h3>Itinéraires</h3>
							<div class="routes" id="routesList"></div>
							<ol class="steps instruction" id="stepsList"></ol>
						</div>
					</section>
				</div>

				<nav class="panel__links" aria-label="Liens">
					<a href="./aboutUs.php">L'équipe</a>
					<a href="./form.php">Contact</a>
					<a href="./personalData.php">Données personnelles</a>
					<span>© <?= date('Y') ?> Park'O Top · données © OpenStreetMap</span>
				</nav>
			</aside>
		</main>

		<script>window.addEventListener('load', initializeForms);</script>
	</body>
</html>
