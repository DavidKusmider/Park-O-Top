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
		<script nonce="<?= csp_nonce() ?>">
			// Google Maps bootstrap loader: the libraries are loaded on demand with google.maps.importLibrary()
			(g=>{var h,a,k,p="The Google Maps JavaScript API",c="google",l="importLibrary",q="__ib__",m=document,b=window;b=b[c]||(b[c]={});var d=b.maps||(b.maps={}),r=new Set,e=new URLSearchParams,u=()=>h||(h=new Promise(async(f,n)=>{await (a=m.createElement("script"));e.set("libraries",[...r]+"");for(k in g)e.set(k.replace(/[A-Z]/g,t=>"_"+t[0].toLowerCase()),g[k]);e.set("callback",c+".maps."+q);a.src=`https://maps.${c}apis.com/maps/api/js?`+e;d[q]=f;a.onerror=()=>h=n(Error(p+" could not load."));a.nonce=m.querySelector("script[nonce]")?.nonce||"";m.head.append(a)}));d[l]?console.warn(p+" only loads once. Ignoring:",g):d[l]=(f,...n)=>r.add(f)&&u().then(()=>d[l](f,...n))})({
				key: <?= json_encode(env('GOOGLE_MAPS_API_KEY'), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) ?>,
				v: "weekly",
				language: "fr",
				region: "FR"
			});
		</script>
<?php endif; ?>
		<script src="./assets/vendor/chartjs/chart.umd.min.js" defer></script>
		<script src="./JS/charts.js"></script>
		<script src="./JS/global.js"></script>
		<script src="./JS/explore.js"></script>
		<script src="./JS/index.js"></script>
		<script src="./JS/map.js"></script>
		<script src="./JS/getParkingData.js"></script>
		<script nonce="<?= csp_nonce() ?>">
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
			</div>

			<aside class="panel" id="sideBarContent" aria-label="Recherche de parkings">
				<button type="button" class="panel__handle" aria-label="Agrandir ou réduire le panneau"></button>

				<div class="panel__top">
					<form class="panel__search" id="search-address-form" role="search">
						<div class="search-input">
							<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
							<label for="search-address-text" class="visually-hidden">Adresse, ville ou lieu</label>
							<input class="input" id="search-address-text" name="q" type="search" maxlength="200" autocomplete="street-address" placeholder="Adresse, ville, lieu…" value="<?= e($query) ?>">
						</div>
						<button type="submit" class="btn btn--solid btn--icon" style="--clr: var(--clr-red)" aria-label="Rechercher"><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>
					</form>

					<button type="button" class="btn btn--soft btn--pill btn--block locate-btn" style="--clr: var(--clr-blue)" id="nearMeButton"><span class="locate-btn__pulse" aria-hidden="true"><i class="fa-solid fa-location-crosshairs"></i></span> Parkings autour de moi</button>

					<details class="filters" id="filtersBox">
						<summary>
							<span class="filters__icon" aria-hidden="true"><i class="fa-solid fa-sliders"></i></span>
							<span class="filters__title">
								<span>Filtres <span class="filters__count" id="filtersCount" hidden></span></span>
								<small class="summary__value" id="filtersSummary"></small>
							</span>
							<span class="filters__chevron" aria-hidden="true"><i class="fa-solid fa-chevron-down"></i></span>
						</summary>
						<div class="filters__body" id="filtersForm">
							<p class="filters__section">Recherche</p>
							<div class="filter-row">
								<span class="filter-row__label" id="radiusLabel"><i class="fa-solid fa-bullseye" aria-hidden="true"></i> Rayon</span>
								<div class="segmented segmented--fill" data-filter="radius" role="group" aria-labelledby="radiusLabel">
									<button type="button" data-value="0.5">500 m</button>
									<button type="button" data-value="1">1 km</button>
									<button type="button" data-value="2">2 km</button>
									<button type="button" data-value="5">5 km</button>
									<button type="button" data-value="10">10 km</button>
								</div>
							</div>
							<div class="filter-row">
								<span class="filter-row__label" id="maxLabel"><i class="fa-solid fa-list-ol" aria-hidden="true"></i> Résultats</span>
								<div class="segmented segmented--fill" data-filter="max" role="group" aria-labelledby="maxLabel">
									<button type="button" data-value="10">10</button>
									<button type="button" data-value="20">20</button>
									<button type="button" data-value="50">50</button>
									<button type="button" data-value="100">100</button>
								</div>
							</div>
							<div class="filter-row">
								<label class="filter-row__label" for="selectSearchParams"><i class="fa-solid fa-map" aria-hidden="true"></i> Zone</label>
								<select id="selectSearchParams" class="filter-select">
									<option selected value="null">Autour du lieu recherché</option>
									<optgroup label="Paris - Arrondissements" id="arrondissementsOptgroup"></optgroup>
									<optgroup label="Départements d'Île-de-France" id="departementsOptgroup"></optgroup>
								</select>
							</div>

							<p class="filters__section">Affiner les résultats</p>
							<div class="filter-row">
								<span class="filter-row__label" id="priceLabel"><i class="fa-solid fa-euro-sign" aria-hidden="true"></i> Prix</span>
								<div class="segmented segmented--fill" data-filter="price" role="group" aria-labelledby="priceLabel">
									<button type="button" data-value="all">Tous</button>
									<button type="button" data-value="free">Gratuits</button>
									<button type="button" data-value="paid">Payants</button>
								</div>
							</div>
							<div class="filter-row">
								<span class="filter-row__label" id="paymentLabel"><i class="fa-solid fa-wallet" aria-hidden="true"></i> Paiement</span>
								<div class="chips" data-filter="payment" data-multiple role="group" aria-labelledby="paymentLabel">
									<button type="button" class="chip" data-value="card"><i class="fa-solid fa-credit-card" aria-hidden="true"></i> Carte</button>
									<button type="button" class="chip" data-value="cash"><i class="fa-solid fa-coins" aria-hidden="true"></i> Espèces</button>
								</div>
							</div>
							<div class="filter-row">
								<span class="filter-row__label" id="typeLabel"><i class="fa-solid fa-layer-group" aria-hidden="true"></i> Type</span>
								<div class="chips" data-filter="type" data-multiple role="group" aria-labelledby="typeLabel">
									<button type="button" class="chip" data-value="underground"><i class="fa-solid fa-arrow-down" aria-hidden="true"></i> Souterrain</button>
									<button type="button" class="chip" data-value="multi-storey"><i class="fa-solid fa-building" aria-hidden="true"></i> Silo</button>
									<button type="button" class="chip" data-value="surface"><i class="fa-solid fa-sun" aria-hidden="true"></i> En surface</button>
								</div>
							</div>
							<div class="filter-row">
								<span class="filter-row__label" id="sizeLabel"><i class="fa-solid fa-car" aria-hidden="true"></i> Taille</span>
								<div class="segmented segmented--fill" data-filter="size" role="group" aria-labelledby="sizeLabel">
									<button type="button" data-value="0">Toutes</button>
									<button type="button" data-value="50">50+</button>
									<button type="button" data-value="200">200+</button>
								</div>
							</div>
							<div class="switches">
								<label class="switch"><input type="checkbox" data-filter="open"><span class="switch__track" aria-hidden="true"></span><i class="fa-solid fa-clock" aria-hidden="true"></i> Ouvert maintenant</label>
								<label class="switch"><input type="checkbox" data-filter="disabled"><span class="switch__track" aria-hidden="true"></span><i class="fa-solid fa-wheelchair" aria-hidden="true"></i> Places PMR</label>
								<label class="switch"><input type="checkbox" data-filter="charging"><span class="switch__track" aria-hidden="true"></span><i class="fa-solid fa-charging-station" aria-hidden="true"></i> Recharge électrique</label>
							</div>
							<div class="filters__foot">
								<button type="button" class="btn btn--ghost btn--sm" id="filtersReset" style="--clr: var(--clr-red)"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i> Réinitialiser</button>
								<span>Les résultats se mettent à jour tout seuls.</span>
							</div>
						</div>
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
							<div class="coverage" id="coverageBox" hidden>
								<p><i class="fa-solid fa-bolt" aria-hidden="true"></i> Recherche instantanée dans :</p>
								<div class="chips" id="coverageList"></div>
							</div>
						</div>
						<div id="resultsBlock" hidden>
							<div class="results__head">
								<div>
									<h2 id="resultsCount"></h2>
									<p class="results__sub" id="resultsSub"></p>
								</div>
								<label class="visually-hidden" for="resultsSort">Trier les parkings</label>
								<select id="resultsSort">
									<option value="distance">Les plus proches</option>
									<option value="capacity">Les plus grands</option>
									<option value="free">Gratuits d'abord</option>
								</select>
							</div>
							<div class="chips active-filters" id="activeFilters" hidden></div>
							<ul class="results" id="resultsList"></ul>
							<div class="empty-state empty-state--small" id="resultsFiltered" hidden>
								<i class="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i>
								<strong>Tous les parkings sont masqués</strong>
								<p>Vos filtres ne laissent aucun résultat.</p>
								<button type="button" class="btn btn--soft btn--pill btn--sm" style="--clr: var(--clr-red)" id="clearRefineFilters">Retirer les filtres</button>
							</div>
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

						<figure class="parking-photo" id="parkingPhoto" hidden>
							<img alt="" hidden referrerpolicy="no-referrer">
							<figcaption></figcaption>
						</figure>

						<div class="details__badges" id="paymentSelectedParking"></div>

						<div class="details__actions">
							<button type="button" class="btn btn--solid" style="--clr: var(--clr-blue)" id="routeButton"><i class="fa-solid fa-route" aria-hidden="true"></i> Itinéraire</button>
							<button type="button" class="btn btn--soft btn--pill" style="--clr: var(--clr-amber)" id="timerButton"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> Minuteur</button>
							<button type="button" class="btn btn--soft btn--pill" style="--clr: var(--clr-violet)" id="shareButton"><i class="fa-solid fa-share-nodes" aria-hidden="true"></i> Partager</button>
							<a class="btn btn--dashed btn--wide" style="--clr: var(--clr-green)" id="addVisitLink" href="addToHistory.php"><i class="fa-solid fa-plus" aria-hidden="true"></i> Ajouter à mon historique</a>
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

						<div class="occupancy" id="occupancyBox" hidden>
							<div class="occupancy__head">
								<h3>Affluence estimée aujourd'hui</h3>
								<p id="occupancyHint"></p>
							</div>
							<div class="occupancy__chart"><canvas id="occupancyChart" role="img" aria-label="Taux d'occupation estimé heure par heure"></canvas></div>
						</div>

						<ul class="extra-facts" id="extraFacts" hidden></ul>

						<div class="open-in">
							<span>Ouvrir dans</span>
							<a class="btn btn--ghost btn--sm" id="googleNavLink" href="#" target="_blank" rel="noopener"><i class="fa-brands fa-google" aria-hidden="true"></i> Google Maps</a>
							<a class="btn btn--ghost btn--sm" id="wazeNavLink" href="#" target="_blank" rel="noopener"><i class="fa-brands fa-waze" aria-hidden="true"></i> Waze</a>
							<a class="btn btn--ghost btn--sm" id="appleNavLink" href="#" target="_blank" rel="noopener"><i class="fa-brands fa-apple" aria-hidden="true"></i> Plans</a>
							<a class="btn btn--ghost btn--sm" id="externalNavLink" href="#" target="_blank" rel="noopener"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> OSM</a>
						</div>

						<div id="routeBox" hidden>
							<h3>Itinéraire</h3>
							<div class="route-summary" id="routeSummary"></div>
							<div class="route-options">
								<button type="button" class="chip" id="avoidTolls" aria-pressed="false"><i class="fa-solid fa-ban" aria-hidden="true"></i> Éviter les péages</button>
							</div>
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

		<script nonce="<?= csp_nonce() ?>">window.addEventListener('load', initializeForms);</script>
	</body>
</html>
