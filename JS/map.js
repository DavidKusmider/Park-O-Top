/*
	Home page: the map (Leaflet + OpenStreetMap, no key needed), the parking search
	and the side panel (results, favourites and parking details).
	Routes come from the public OSRM server (router.project-osrm.org).
*/

// Colors of the 2 routes proposed (also used in the panel)
const ROUTE_COLORS = ['#1f6feb', '#e10a0a'];

// Map background: CARTO basemaps, drawn from OpenStreetMap data
const TILES = {
	light: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
	dark: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
};
const TILES_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving/';

const GEOLOCATION_OPTIONS = {
	enableHighAccuracy: false, // the network position is enough to find a parking, and much faster than GPS
	timeout: 10000,            // without a timeout the browser can wait forever
	maximumAge: 60000          // reuse a position less than one minute old
};

let map = null;
let tileLayer = null;
let userLocation = { lat: null, lng: null };
let userMarker = null;
let addressMarker = null;

let parkings = [];       // last search results (+ favourites opened from the list)
let markers = [];        // one marker per parking (same index)
let selectedIndex = -1;  // parking shown in the details
let searchCenter = null; // point of the last search
let routeLines = [];
let routeResult = null;
let favorites = [];      // favourite parkings of the user (PHP/favorites.php)

// Search parameters: see the filters in JS/explore.js

/* Tile URL with the CARTO key (.env CARTO_API_KEY), if one is set */
function tileUrl(theme) {
	const key = window.PARKOTOP && window.PARKOTOP.cartoKey;
	const url = theme === 'dark' ? TILES.dark : TILES.light;
	return key ? url + '?key=' + encodeURIComponent(key) : url;
}

function isLoggedIn() {
	return Boolean(window.PARKOTOP && window.PARKOTOP.loggedIn);
}

/* ===================== Messages ===================== */

/*
	Progress of the current search, as a notification. type: "loading", "error", "success", "warning"
	or "info" (true/false are accepted for error/info); an empty text closes it.
*/
let searchToast = null;
function setSearchMessage(text, type = 'info', options = {}) {
	if (type === true) type = 'error';
	if (type === false) type = 'info';
	if (text === '') {
		if (searchToast) searchToast.close();
		searchToast = null;
		return;
	}
	searchToast = notify('search', text, type, options);
}

/* ===================== Formatting ===================== */

function formatDistance(meters) {
	if (meters == null || meters < 0 || !Number.isFinite(meters)) return '';
	return meters < 1000 ? Math.round(meters / 10) * 10 + ' m' : (meters / 1000).toFixed(1).replace('.', ',') + ' km';
}

function formatOpeningHours(text) {
	if (!text || text === 'non spécifié') return 'Non renseignés';
	if (text === '24/7') return '24 h/24, 7 j/7';
	return text;
}

function parkingName(parking) {
	return parking.name ? parking.name : 'Parking sans nom';
}

/* Badges: price and payment methods (from OpenStreetMap, can be unknown) */
function paymentBadges(parking, short = false) {
	const badges = [];
	if (parking.fee == 0) badges.push(['badge--green', 'fa-circle-check', 'Gratuit']);
	else if (parking.fee == 1) badges.push(['badge--amber', 'fa-euro-sign', 'Payant']);
	else if (!short) badges.push(['', 'fa-circle-question', 'Tarif inconnu']);
	if (!short && parking.fee != 0) {
		const methods = [['card', 'fa-credit-card', 'Carte'], ['cash', 'fa-coins', 'Espèces']];
		for (const [key, icon, label] of methods) {
			const value = parking.paymentMethod ? parking.paymentMethod[key] : -1;
			if (value == 1) badges.push(['badge--blue', icon, label + ' acceptée' + (key === 'cash' ? 's' : '')]);
			else if (value == 0) badges.push(['badge--red', icon, label + ' refusée' + (key === 'cash' ? 's' : '')]);
		}
	}
	return badges.map(([cls, icon, label]) => '<span class="badge ' + cls + '"><i class="fa-solid ' + icon + '" aria-hidden="true"></i>' + escapeHtml(label) + '</span>').join('');
}

/* ===================== Position ===================== */

async function refreshUserLocation(quiet = false) {
	if (!navigator.geolocation) {
		if (!quiet) notify('location', "La géolocalisation n'est pas disponible dans ce navigateur", 'error');
		return;
	}
	const toast = quiet ? null : notify('location', 'Localisation en cours…', 'loading');
	try {
		const pos = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, GEOLOCATION_OPTIONS));
		userLocation.lat = pos.coords.latitude;
		userLocation.lng = pos.coords.longitude;
		placeUserMarker();
		if (toast) toast.update('Position trouvée', 'success', { detail: 'Précision : environ ' + formatDistance(pos.coords.accuracy), duration: 2500 });
	} catch (error) {
		const reasons = {
			1: "vous avez refusé l'accès à votre position.",
			2: 'votre navigateur ne trouve pas votre position.',
			3: "votre navigateur n'a pas trouvé votre position à temps (fréquent avec Firefox sur Linux)."
		};
		if (!quiet) {
			notify('location', 'Position indisponible', 'error', { detail: (reasons[error.code] || error.message) + ' Tapez plutôt une adresse.' });
			const input = document.getElementById('search-address-text');
			if (input) input.focus();
		}
	}
}

function hasUserLocation() {
	return userLocation.lat != null && userLocation.lng != null;
}

/* ===================== Searches ===================== */

/*
	The last search: "near" (around the user), "address" (around a typed address),
	"map" (around the middle of the map) or "area" (a whole town). Distances and the sort
	use the searched address for "address" searches, and the user's position otherwise.
*/
let lastSearch = null;

const SOURCE_LABELS = {
	local: 'Données locales (instantané)',
	overpass: 'OpenStreetMap',
	nominatim: 'Mode secours : serveurs OpenStreetMap chargés, moins de résultats'
};

/*
	Run a parking search and show the results
*/
async function runParkingSearch(center, areaName, search) {
	lastSearch = search;
	searchCenter = center;
	hideSearchHere();
	const where = search.mode === 'address' ? ' autour de « ' + search.label + ' »' : search.mode === 'area' ? ' dans ' + areaName : search.mode === 'map' ? ' dans cette zone' : ' autour de vous';
	setSearchMessage('Recherche des parkings' + where + '…', 'loading', { detail: 'Rayon ' + formatDistance(filters.radius * 1000) + ' · ' + filters.max + ' résultats au plus' });
	const started = performance.now();
	try {
		const data = await getParkingsData(center, userLocation, areaName, filters.radius, filters.max);
		const seconds = ((performance.now() - started) / 1000).toFixed(1).replace('.', ',');
		showResults(data, seconds);
	} catch (err) {
		setSearchMessage('Les parkings n\'ont pas pu être récupérés', 'error', {
			detail: err.message,
			action: { label: 'Réessayer', onClick: () => repeatLastSearch() }
		});
	}
}

/* Search again with the same place (after a filter change) */
async function repeatLastSearch() {
	if (!lastSearch) return;
	if (lastSearch.mode === 'near') await searchNearUser();
	else if (lastSearch.mode === 'area') await runParkingSearch({ lat: null, lng: null }, lastSearch.area, lastSearch);
	else await runParkingSearch(searchCenter, '', lastSearch);
}

/*
	Parkings around the user's position
*/
async function searchNearUser() {
	await refreshUserLocation();
	if (!hasUserLocation()) {
		return; // the reason is already shown
	}
	removeAddressMarker();
	await runParkingSearch({ lat: userLocation.lat, lng: userLocation.lng }, '', { mode: 'near' });
}

/* "Zone" list: a whole town, or back to the searched place */
async function onAreaChange() {
	const areaName = document.getElementById('selectSearchParams').value;
	if (areaName === 'null' || areaName === '') {
		await repeatLastSearch();
		return;
	}
	// The user's position is only used for the distances: don't wait for it
	refreshUserLocation(true);
	removeAddressMarker();
	await runParkingSearch({ lat: null, lng: null }, areaName, { mode: 'area', area: areaName });
}

/* Radius or number of results changed: search again if something was searched */
function onSearchFiltersChange() {
	if (lastSearch) {
		repeatLastSearch();
	} else {
		notify('filters', 'Filtres enregistrés', 'info', { detail: 'Ils seront utilisés pour la prochaine recherche.', duration: 2500 });
	}
}

/* A refine filter changed: filter the current results again (no new request) */
function onRefineFiltersChange() {
	if (!parkings.length) return;
	renderResults();
	placeParkingMarkers(false);
	const shown = visibleParkings().length;
	const total = parkings.filter((p) => !p.fromFavorites).length;
	notify('filters', shown === total ? 'Tous les parkings sont affichés' : plural(shown, 'parking') + ' sur ' + total + ' correspondent', shown ? 'info' : 'warning', { duration: 2500 });
}

/*
	Coordinates of an address (OpenStreetMap Nominatim through PHP/overpass.php)
*/
async function getCoordFromAddress(address) {
	// Through the server: shared cache, and Nominatim is called at its pace
	const response = await fetch('./PHP/overpass.php?type=address&q=' + encodeURIComponent(address));
	const out = await response.json().catch(() => ({}));
	if (out.notFound) {
		throw new Error('Adresse non trouvée');
	}
	if (!response.ok || !Number.isFinite(out.lat)) {
		throw new Error(out.error || 'La recherche d\'adresse ne répond pas');
	}
	return { lat: out.lat, lng: out.lng, label: out.label };
}

/*
	Parkings around an address typed by the user
*/
async function getParkingsNearAddress(address) {
	address = (address || '').trim();
	if (address === '') {
		return;
	}
	const input = document.getElementById('search-address-text');
	if (input) input.classList.remove('is-invalid');
	// The user's position is only used for the routes: don't wait for it
	refreshUserLocation(true).then(() => { if (parkings.length) renderResults(); });

	setSearchMessage('Recherche de l\'adresse « ' + address + ' »…', 'loading');
	let coord;
	try {
		coord = await getCoordFromAddress(address);
	} catch (err) {
		if (err.message === 'Adresse non trouvée') {
			setSearchMessage('Adresse introuvable : « ' + address + ' »', 'error', { detail: 'Vérifiez l\'orthographe ou ajoutez la ville.' });
			if (input) input.classList.add('is-invalid');
		} else {
			setSearchMessage(err.message, 'error');
		}
		return;
	}
	placeAddressMarker(coord, address);
	await runParkingSearch({ lat: coord.lat, lng: coord.lng }, '', { mode: 'address', label: address, place: coord.label });
}

/* Search form of the panel */
function searchAddressFromPanel() {
	const value = document.getElementById('search-address-text').value;
	// A few words are not addresses (see JS/easter.js)
	if (typeof easterSearch === 'function' && easterSearch(value)) {
		return;
	}
	getParkingsNearAddress(value);
}

/* ===================== Results ===================== */

function showResults(data, seconds) {
	clearRoutes();
	parkings = data.filter((parking) => !parking.fromFavorites);
	selectedIndex = -1;
	parkings.forEach((parking, i) => { parking.rank = i + 1; });

	const shown = visibleParkings().length;
	if (data.length === 0) {
		setSearchMessage('Aucun parking public trouvé ici', 'warning', {
			detail: filters.radius < 10 ? 'Essayez un rayon plus grand.' : 'Essayez un autre lieu.',
			action: filters.radius < 10 ? { label: 'Chercher dans ' + formatDistance(nextRadius() * 1000), onClick: widenSearch } : null
		});
	} else {
		const hidden = data.length - shown;
		setSearchMessage(plural(data.length, 'parking') + ' trouvé' + (data.length > 1 ? 's' : '') + ' en ' + seconds + ' s', hidden === data.length ? 'warning' : 'success', {
			detail: (SOURCE_LABELS[data.source] || '') + (hidden ? ' · ' + hidden + ' masqué' + (hidden > 1 ? 's' : '') + ' par vos filtres' : ''),
			duration: data.source === 'nominatim' ? 7000 : 4000
		});
	}
	document.getElementById('sideBarContent').classList.toggle('has-results', parkings.length > 0);
	renderResults();
	placeParkingMarkers(true);
	showView('results');
	setSheet('');
}

const RADIUS_STEPS = [0.5, 1, 2, 5, 10];
function nextRadius() {
	return RADIUS_STEPS.find((r) => r > filters.radius) || 10;
}
function widenSearch() {
	filters.radius = nextRadius();
	saveFilters();
	syncFilterControls();
	repeatLastSearch();
}

/* Results that pass the refine filters (indexes in `parkings`) */
function visibleParkings() {
	return parkings.map((parking, i) => i).filter((i) => !parkings[i].fromFavorites && passesFilters(parkings[i]));
}

/* Point the distances are measured from: the searched address, else the user, else the searched point */
function distanceOrigin() {
	if (lastSearch && lastSearch.mode === 'address' && searchCenter && searchCenter.lat != null) return { point: searchCenter, from: 'de l\'adresse' };
	if (hasUserLocation()) return { point: userLocation, from: 'de vous' };
	if (searchCenter && searchCenter.lat != null) return { point: searchCenter, from: 'du lieu' };
	return null;
}

function displayedDistance(parking) {
	const origin = distanceOrigin();
	return origin ? { meters: distMeters(parking.pos, origin.point), from: origin.from } : { meters: -1, from: '' };
}

function renderResults() {
	const block = document.getElementById('resultsBlock');
	const empty = document.getElementById('resultsEmpty');
	const list = document.getElementById('resultsList');
	if (!list) return;

	const found = parkings.filter((parking) => !parking.fromFavorites).length;
	empty.hidden = found > 0;
	block.hidden = found === 0;
	if (found === 0) {
		empty.querySelector('strong').textContent = searchCenter ? 'Aucun parking trouvé' : 'Trouvez un parking';
		return;
	}
	const order = visibleParkings();
	document.getElementById('resultsCount').textContent = plural(order.length, 'parking');
	const origin = distanceOrigin();
	const hidden = found - order.length;
	document.getElementById('resultsSub').textContent =
		(origin ? 'Distances ' + origin.from + (lastSearch && lastSearch.mode === 'address' ? ' « ' + lastSearch.label + ' »' : '') : '')
		+ (hidden ? (origin ? ' · ' : '') + hidden + ' masqué' + (hidden > 1 ? 's' : '') : '');
	renderActiveFilters(onRefineFiltersChange);
	document.getElementById('resultsFiltered').hidden = order.length > 0;

	const sort = document.getElementById('resultsSort').value;
	if (sort === 'capacity') order.sort((a, b) => parkings[b].capacity - parkings[a].capacity);
	else if (sort === 'free') order.sort((a, b) => (parkings[a].fee == 0 ? 0 : 1) - (parkings[b].fee == 0 ? 0 : 1) || displayedDistance(parkings[a]).meters - displayedDistance(parkings[b]).meters);
	else order.sort((a, b) => displayedDistance(parkings[a]).meters - displayedDistance(parkings[b]).meters);

	list.replaceChildren();
	for (const i of order) {
		const parking = parkings[i];
		const dist = displayedDistance(parking);
		const li = document.createElement('li');
		li.innerHTML =
			'<button type="button" class="result' + (i === selectedIndex ? ' is-selected' : '') + '" data-index="' + i + '">'
			+ '<span class="result__pin" aria-hidden="true">' + parking.rank + '</span>'
			+ '<span class="result__main"><span class="result__name">' + escapeHtml(parkingName(parking)) + '</span>'
			+ '<span class="result__meta"><span class="badge"><i class="fa-solid fa-car" aria-hidden="true"></i>' + parking.capacity + ' places</span>' + paymentBadges(parking, true) + openingBadge(parking) + '</span></span>'
			+ '<span class="result__dist">' + escapeHtml(formatDistance(dist.meters)) + '<small>' + escapeHtml(dist.from) + '</small></span>'
			+ '</button>';
		li.firstChild.addEventListener('click', () => selectParking(i));
		li.firstChild.addEventListener('mouseenter', () => bounceMarker(i));
		li.firstChild.addEventListener('mouseleave', () => bounceMarker(-1));
		list.appendChild(li);
	}
}

/* Panel views: "results", "favorites" or "details" (the tabs stay on the last list shown) */
let lastListView = 'results';
function showView(view) {
	if (view !== 'details') lastListView = view;
	document.getElementById('resultsView').hidden = (view !== 'results');
	document.getElementById('favoritesView').hidden = (view !== 'favorites');
	document.getElementById('searchDetailsSideBar').hidden = (view !== 'details');
	document.getElementById('panelTabs').hidden = (view === 'details');
	document.querySelectorAll('#panelTabs [data-tab]').forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.tab === lastListView)));
	document.getElementById('panelBody').scrollTop = 0;
}

/* ===================== Selected parking ===================== */

async function selectParking(index) {
	const parking = parkings[index];
	if (!parking) return;
	selectedIndex = index;
	clearRoutes();
	refreshMarkerIcons();
	if (map) {
		showOnMap(parking.pos, Math.max(map.getZoom(), 16));
	}
	const stillSelected = () => selectedIndex === index;

	document.getElementById('titleParkSelected').textContent = parkingName(parking);
	document.getElementById('paymentSelectedParking').innerHTML = openingBadge(parking) + paymentBadges(parking);
	document.getElementById('capacitySelectedParking').textContent = parking.capacity > 0 ? parking.capacity + ' places' : 'Inconnue';
	document.getElementById('distanceSelectedParking').textContent = distanceText(parking);
	document.getElementById('openingHoursSelectedParking').textContent = formatOpeningHours(parking.openingHours);
	setExternalLinks(parking);
	renderExtraFacts(parking);
	document.getElementById('occupancyBox').hidden = true;
	updateFavoriteButton();
	showView('details');
	setSheet('');
	showParkingPhoto(parking, stillSelected);

	// Address (server side geocoding, fetched once per parking)
	const addressBox = document.getElementById('addressSelectedParking');
	if (parking.address) {
		addressBox.textContent = parking.address.formatted;
	} else {
		addressBox.innerHTML = '<span class="skeleton">Adresse en cours…</span>';
		try {
			parking.address = await getAddressFromPos(parking.pos);
		} catch (err) {
			parking.address = { formatted: 'Adresse inconnue' };
		}
		if (stillSelected()) addressBox.textContent = parking.address.formatted;
	}
	// Remember the parking for the "add to my history" page
	setCurrentParkingInSession(parking);

	showAvailability(parking, index);
	showOccupancyChart(parking, stillSelected);
}

/* "120 m de l'adresse · 3,4 km de vous" */
function distanceText(parking) {
	const parts = [];
	const dist = displayedDistance(parking);
	if (dist.meters >= 0) parts.push(formatDistance(dist.meters) + ' ' + dist.from);
	if (lastSearch && lastSearch.mode === 'address' && hasUserLocation()) parts.push(formatDistance(distMeters(parking.pos, userLocation)) + ' de vous');
	return parts.length ? parts.join(' · ') : '—';
}

function showAvailability(parking, index) {
	const slots = document.getElementById('nbSlotsSelectedParking');
	const gauge = document.getElementById('slotsGauge');
	const draw = () => {
		if (selectedIndex !== index) return;
		const free = parking.nbFreeSlots;
		if (free < 0 || !(parking.capacity > 0)) {
			slots.textContent = '? / ' + (parking.capacity > 0 ? parking.capacity : '?');
			gauge.hidden = true;
			return;
		}
		const ratio = free / parking.capacity;
		slots.textContent = (parking.approximate ? '≈ ' : '') + free + ' / ' + parking.capacity;
		slots.title = parking.approximate ? 'Estimation approximative : les données du quartier ne sont pas disponibles pour le moment.' : '';
		gauge.hidden = false;
		gauge.classList.toggle('is-mid', ratio < 0.5 && ratio >= 0.2);
		gauge.classList.toggle('is-low', ratio < 0.2);
		requestAnimationFrame(() => { gauge.firstElementChild.style.width = Math.round(ratio * 100) + '%'; });
	};
	if (parking.nbFreeSlots !== -1) {
		draw();
		return;
	}
	slots.innerHTML = '<span class="skeleton">Calcul…</span>';
	gauge.hidden = true;
	gauge.firstElementChild.style.width = '0';
	getNbOfAvailableSlots(parking).then((free) => {
		parking.nbFreeSlots = free;
	}).catch((err) => {
		parking.nbFreeSlots = -2;
	}).finally(draw);
}

function backToResults() {
	selectedIndex = -1;
	clearRoutes();
	refreshMarkerIcons();
	renderResults();
	showView(lastListView);
}

/* ===================== Favourites ===================== */

function samePlace(a, b) {
	return Math.abs(a.lat - b.lat) < 1e-7 && Math.abs(a.lng - b.lng) < 1e-7;
}

function favoriteOf(parking) {
	return favorites.find((fav) => samePlace({ lat: Number(fav.lat), lng: Number(fav.lng) }, parking.pos));
}

async function loadFavorites() {
	if (!isLoggedIn()) {
		renderFavorites();
		return;
	}
	try {
		const response = await fetch('./PHP/favorites.php');
		if (response.ok) favorites = await response.json();
	} catch (err) {
		console.error(err);
	}
	renderFavorites();
}

async function postFavorite(body) {
	const response = await fetch('./PHP/favorites.php', { method: 'POST', body: new URLSearchParams(body) });
	const data = await response.json();
	if (!response.ok) throw new Error(data.error || response.statusText);
	favorites = data;
	renderFavorites();
	updateFavoriteButton();
}

async function toggleFavorite() {
	const parking = parkings[selectedIndex];
	if (!parking) return;
	if (!isLoggedIn()) {
		showToast('Connectez-vous pour garder vos parkings favoris.', 'info');
		return;
	}
	const fav = favoriteOf(parking);
	try {
		if (fav) {
			await postFavorite({ action: 'remove', id: fav.idFavorite });
			showToast('Retiré de vos favoris.', 'info');
		} else {
			await postFavorite({
				action: 'add',
				name: parking.name || '',
				address: parking.address ? parking.address.formatted : '',
				lat: parking.pos.lat,
				lng: parking.pos.lng,
				capacity: parking.capacity || 0,
				fee: parking.fee,
				card: parking.paymentMethod ? parking.paymentMethod.card : -1,
				cash: parking.paymentMethod ? parking.paymentMethod.cash : -1,
				openingHours: parking.openingHours || ''
			});
			showToast('Ajouté à vos favoris.', 'success');
		}
	} catch (err) {
		showToast('Favori non enregistré : ' + err.message, 'error');
	}
}

function updateFavoriteButton() {
	const button = document.getElementById('favoriteButton');
	const parking = parkings[selectedIndex];
	if (!button || !parking) return;
	const on = Boolean(favoriteOf(parking));
	button.setAttribute('aria-pressed', String(on));
	button.setAttribute('aria-label', on ? 'Retirer des favoris' : 'Ajouter aux favoris');
	button.title = button.getAttribute('aria-label');
	button.innerHTML = '<i class="fa-' + (on ? 'solid' : 'regular') + ' fa-star"></i>';
}

function renderFavorites() {
	const count = document.getElementById('favoritesCount');
	const list = document.getElementById('favoritesList');
	const empty = document.getElementById('favoritesEmpty');
	if (!list) return;
	count.textContent = favorites.length ? String(favorites.length) : '';
	list.replaceChildren();
	empty.hidden = favorites.length > 0;
	if (!isLoggedIn()) {
		empty.querySelector('strong').textContent = 'Vos favoris';
		empty.querySelector('p').innerHTML = '<a href="registerLogin.php">Connectez-vous</a> pour garder vos parkings préférés à portée de main.';
	}
	for (const fav of favorites) {
		const li = document.createElement('li');
		li.innerHTML =
			'<button type="button" class="result">'
			+ '<span class="result__pin result__pin--fav" aria-hidden="true"><i class="fa-solid fa-star"></i></span>'
			+ '<span class="result__main"><span class="result__name"></span><span class="result__meta"><span class="badge result__address"></span></span></span>'
			+ '<span class="result__dist"></span>'
			+ '</button>';
		li.querySelector('.result__name').textContent = fav.name || 'Parking sans nom';
		li.querySelector('.result__address').textContent = fav.address || 'Adresse inconnue';
		if (hasUserLocation()) {
			li.querySelector('.result__dist').innerHTML = escapeHtml(formatDistance(distMeters({ lat: Number(fav.lat), lng: Number(fav.lng) }, userLocation))) + '<small>de vous</small>';
		}
		li.firstChild.addEventListener('click', () => openFavorite(fav));
		list.appendChild(li);
	}
}

/* Show a favourite in the details (added to the map if it is not in the results) */
function openFavorite(fav) {
	const pos = { lat: Number(fav.lat), lng: Number(fav.lng) };
	let index = parkings.findIndex((parking) => samePlace(parking.pos, pos));
	if (index === -1) {
		parkings.push({
			name: fav.name || '',
			pos: pos,
			capacity: Number(fav.capacity) || 0,
			fee: Number(fav.fee),
			paymentMethod: { card: Number(fav.card), cash: Number(fav.cash) },
			openingHours: fav.openingHours || 'non spécifié',
			address: fav.address ? { formatted: fav.address } : null,
			nbFreeSlots: -1,
			distance: -1,
			rank: '★',
			fromFavorites: true
		});
		index = parkings.length - 1;
		addParkingMarker(index);
	}
	selectParking(index);
}

/* ===================== Routes (OSRM) ===================== */

// Walking route from the parking to the searched address (FOSSGIS servers, no key)
const WALK_URL = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/';
const WALK_SPEED = 1.3; // m/s, about 4.7 km/h

let walkLine = null;
let walkLeg = null;
let stepMarker = null;
let avoidTolls = false;

function formatDuration(seconds) {
	const minutes = Math.max(1, Math.round(seconds / 60));
	if (minutes < 60) return minutes + ' min';
	return Math.floor(minutes / 60) + ' h ' + String(minutes % 60).padStart(2, '0');
}

/* French text of an OSRM step */
function stepText(step) {
	const m = step.maneuver || {};
	const road = step.name ? ' sur ' + step.name : '';
	const directions = {
		'left': 'à gauche', 'slight left': 'légèrement à gauche', 'sharp left': 'franchement à gauche',
		'right': 'à droite', 'slight right': 'légèrement à droite', 'sharp right': 'franchement à droite',
		'straight': 'tout droit', 'uturn': 'demi-tour'
	};
	const dir = directions[m.modifier] || '';
	switch (m.type) {
		case 'depart': return 'Partez' + (step.name ? ' par ' + step.name : '');
		case 'arrive': return 'Vous êtes arrivé au parking';
		case 'roundabout':
		case 'rotary': return 'Au rond-point, prenez la ' + (m.exit ? (m.exit === 1 ? '1re' : m.exit + 'e') + ' sortie' : 'sortie') + road;
		case 'exit roundabout':
		case 'exit rotary': return 'Sortez du rond-point' + road;
		case 'merge': return 'Insérez-vous' + (dir ? ' ' + dir : '') + road;
		case 'on ramp': return 'Prenez la bretelle' + (dir ? ' ' + dir : '') + road;
		case 'off ramp': return 'Prenez la sortie' + (dir ? ' ' + dir : '') + road;
		case 'fork': return 'À l\'embranchement, restez ' + (dir || 'tout droit') + road;
		case 'end of road': return 'Au bout de la route, tournez ' + (dir || 'tout droit') + road;
		default:
			if (m.modifier === 'uturn') return 'Faites demi-tour' + road;
			if (!dir || m.modifier === 'straight' || m.type === 'new name' || m.type === 'continue') return 'Continuez ' + (dir && m.modifier !== 'straight' ? dir : 'tout droit') + road;
			return 'Tournez ' + dir + road;
	}
}

/* Icon of a maneuver (Font Awesome name and an optional rotation class) */
function stepIcon(step) {
	const m = step.maneuver || {};
	if (m.type === 'depart') return 'fa-car-side';
	if (m.type === 'arrive') return 'fa-square-parking';
	if (m.type === 'roundabout' || m.type === 'rotary' || m.type === 'exit roundabout' || m.type === 'exit rotary') return 'fa-rotate-right';
	if (m.type === 'merge') return 'fa-code-merge';
	if (m.type === 'fork') return 'fa-code-fork';
	if (m.type === 'on ramp' || m.type === 'off ramp') return 'fa-road';
	const icons = {
		'left': 'fa-arrow-left', 'sharp left': 'fa-arrow-left', 'slight left': 'fa-arrow-up step-icon--left',
		'right': 'fa-arrow-right', 'sharp right': 'fa-arrow-right', 'slight right': 'fa-arrow-up step-icon--right',
		'uturn': 'fa-arrow-rotate-left', 'straight': 'fa-arrow-up'
	};
	return icons[m.modifier] || 'fa-arrow-up';
}

async function fetchCarRoutes(parking) {
	const url = OSRM_URL + userLocation.lng + ',' + userLocation.lat + ';' + parking.pos.lng + ',' + parking.pos.lat
		+ '?overview=full&geometries=geojson&steps=true&alternatives=true' + (avoidTolls ? '&exclude=toll' : '');
	const response = await fetch(url);
	const result = await response.json();
	if (!response.ok || result.code !== 'Ok' || !result.routes.length) {
		throw new Error(result.message || 'aucun trajet trouvé');
	}
	return result;
}

/* Walk from the parking to the searched address: a real walking route if possible, else a straight line */
async function fetchWalkLeg(parking) {
	if (!lastSearch || lastSearch.mode !== 'address' || !searchCenter) return null;
	const straight = distMeters(parking.pos, searchCenter);
	if (straight < 30) return null; // the parking is at the address
	try {
		const response = await fetch(WALK_URL + parking.pos.lng + ',' + parking.pos.lat + ';' + searchCenter.lng + ',' + searchCenter.lat + '?overview=full&geometries=geojson');
		const result = await response.json();
		if (response.ok && result.code === 'Ok' && result.routes.length) {
			const route = result.routes[0];
			return { distance: route.distance, duration: route.distance / WALK_SPEED, points: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]) };
		}
	} catch (err) { /* the straight line below is good enough */ }
	const distance = straight * 1.25; // streets are rarely straight
	return { distance, duration: distance / WALK_SPEED, points: [[parking.pos.lat, parking.pos.lng], [searchCenter.lat, searchCenter.lng]], estimated: true };
}

async function showRoutes() {
	const parking = parkings[selectedIndex];
	if (!parking) return;
	const index = selectedIndex;
	if (!hasUserLocation()) {
		await refreshUserLocation();
		if (!hasUserLocation()) return;
	}
	const toast = notify('route', 'Calcul de l\'itinéraire…', 'loading', { detail: 'Vers ' + parkingName(parking) });
	clearRoutes();
	try {
		let result;
		try {
			result = await fetchCarRoutes(parking);
		} catch (err) {
			if (!avoidTolls) throw err;
			avoidTolls = false; // some servers can't avoid tolls: route without the option
			document.getElementById('avoidTolls').setAttribute('aria-pressed', 'false');
			notify('tolls', 'Impossible d\'éviter les péages ici : itinéraire normal', 'warning');
			result = await fetchCarRoutes(parking);
		}
		walkLeg = await fetchWalkLeg(parking);
		if (selectedIndex !== index) return;
		routeResult = result;
		const count = Math.min(result.routes.length, ROUTE_COLORS.length);
		for (let i = count - 1; i >= 0; i--) { // the first route is drawn last, on top
			const latlngs = result.routes[i].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
			routeLines[i] = map ? L.polyline(latlngs, { color: ROUTE_COLORS[i], weight: 6, opacity: 0.9 }).addTo(map) : null;
		}
		if (map && walkLeg) {
			walkLine = L.polyline(walkLeg.points, { color: themeColor('--success') || '#0f8a55', weight: 4, opacity: 0.9, dashArray: '2 9', lineCap: 'round' }).addTo(map);
		}
		renderRouteChoices();
		selectRoute(0);
		if (map && routeLines[0]) {
			const bounds = routeLines[0].getBounds();
			if (walkLine) bounds.extend(walkLine.getBounds());
			quietMove(() => map.fitBounds(bounds, fitOptions()));
		}
		const route = result.routes[0];
		const total = route.duration + (walkLeg ? walkLeg.duration : 0);
		toast.update('Itinéraire prêt : ' + formatDuration(route.duration) + ' en voiture', 'success', {
			detail: (walkLeg ? '+ ' + formatDuration(walkLeg.duration) + ' à pied · ' : '') + 'arrivée vers ' + formatClock(new Date(Date.now() + total * 1000)),
			duration: 5000
		});
		document.getElementById('routeBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	} catch (e) {
		toast.update('L\'itinéraire n\'a pas pu être calculé', 'error', {
			detail: e.message + '. Essayez Google Maps ou Waze ci-dessus.',
			action: { label: 'Réessayer', onClick: showRoutes }
		});
	}
}

function renderRouteChoices() {
	const list = document.getElementById('routesList');
	list.replaceChildren();
	const walk = walkLeg ? walkLeg.duration : 0;
	routeResult.routes.slice(0, ROUTE_COLORS.length).forEach((route, i) => {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'route';
		button.style.setProperty('--route-clr', ROUTE_COLORS[i]);
		button.setAttribute('aria-pressed', 'false');
		button.innerHTML = '<span class="route__dot" aria-hidden="true"></span><strong></strong><span></span><em></em>';
		button.querySelector('strong').textContent = formatDuration(route.duration);
		const summary = route.legs[0] && route.legs[0].summary;
		button.querySelector('span:not(.route__dot)').textContent = formatDistance(route.distance) + (summary ? ' · par ' + summary : '');
		button.querySelector('em').textContent = formatClock(new Date(Date.now() + (route.duration + walk) * 1000));
		button.querySelector('em').title = 'Heure d\'arrivée' + (walk ? ' à l\'adresse' : '');
		button.addEventListener('click', () => selectRoute(i));
		list.appendChild(button);
	});
	document.getElementById('routeBox').hidden = false;
}

/* Summary of the chosen route: car, then walk to the address */
function renderRouteSummary(route) {
	const box = document.getElementById('routeSummary');
	const now = Date.now();
	const parkAt = new Date(now + route.duration * 1000);
	const legs = [
		['fa-car-side', formatDuration(route.duration), formatDistance(route.distance) + ' en voiture'],
	];
	if (walkLeg) {
		legs.push(['fa-person-walking', formatDuration(walkLeg.duration), formatDistance(walkLeg.distance) + ' à pied' + (walkLeg.estimated ? ' (environ)' : '')]);
	}
	const arrival = new Date(parkAt.getTime() + (walkLeg ? walkLeg.duration * 1000 : 0));
	box.innerHTML = legs.map(([icon, time, text]) =>
		'<div class="route-leg"><i class="fa-solid ' + icon + '" aria-hidden="true"></i><strong>' + escapeHtml(time) + '</strong><span>' + escapeHtml(text) + '</span></div>'
	).join('<i class="fa-solid fa-chevron-right route-leg__sep" aria-hidden="true"></i>')
		+ '<p class="route-arrival"><i class="fa-regular fa-clock" aria-hidden="true"></i> Départ maintenant · garé à ' + formatClock(parkAt)
		+ (walkLeg ? ' · à l\'adresse vers <strong>' + formatClock(arrival) + '</strong>' : ' · arrivée vers <strong>' + formatClock(arrival) + '</strong>') + '</p>';
}

/* Keep the chosen route in front and list its steps */
function selectRoute(index) {
	routeLines.forEach((line, i) => {
		if (!line) return;
		line.setStyle({ weight: i === index ? 7 : 5, opacity: i === index ? 0.95 : 0.4 });
		if (i === index) line.bringToFront();
	});
	document.querySelectorAll('#routesList .route').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
	const route = routeResult.routes[index];
	renderRouteSummary(route);

	const steps = document.getElementById('stepsList');
	steps.replaceChildren();
	const addStep = (icon, text, distance, location, walking = false) => {
		const li = document.createElement('li');
		if (walking) li.className = 'is-walk';
		const button = document.createElement('button');
		button.type = 'button';
		button.innerHTML = '<i class="fa-solid ' + icon + ' step-icon" aria-hidden="true"></i><span></span><span class="step-distance"></span>';
		button.children[1].textContent = text;
		button.children[2].textContent = distance > 0 ? formatDistance(distance) : '';
		button.addEventListener('click', () => focusStep(li, location));
		li.appendChild(button);
		steps.appendChild(li);
	};
	for (const step of route.legs[0].steps) {
		addStep(stepIcon(step), stepText(step), step.distance, step.maneuver && step.maneuver.location);
	}
	if (walkLeg) {
		addStep('fa-person-walking', 'Continuez à pied jusqu\'à « ' + lastSearch.label + ' »', walkLeg.distance, [searchCenter.lng, searchCenter.lat], true);
	}
}

/* Show a step on the map */
function focusStep(li, location) {
	document.querySelectorAll('#stepsList li').forEach((item) => item.classList.toggle('is-current', item === li));
	if (!map || !location) return;
	const point = [location[1], location[0]];
	if (stepMarker) stepMarker.remove();
	stepMarker = L.circleMarker(point, { radius: 9, color: '#fff', weight: 3, fillColor: themeColor('--brand') || '#e10a0a', fillOpacity: 1 }).addTo(map);
	showOnMap(point, Math.max(map.getZoom(), 17));
}

function toggleAvoidTolls() {
	avoidTolls = !avoidTolls;
	document.getElementById('avoidTolls').setAttribute('aria-pressed', String(avoidTolls));
	if (routeResult) showRoutes();
}

function clearRoutes() {
	routeLines.forEach((line) => { if (line) line.remove(); });
	routeLines = [];
	routeResult = null;
	if (walkLine) walkLine.remove();
	walkLine = null;
	walkLeg = null;
	if (stepMarker) stepMarker.remove();
	stepMarker = null;
	const box = document.getElementById('routeBox');
	if (box) {
		box.hidden = true;
		document.getElementById('routesList').replaceChildren();
		document.getElementById('stepsList').replaceChildren();
		document.getElementById('routeSummary').replaceChildren();
	}
}

/* ===================== Map and markers ===================== */

/* Parking pin: a rounded "road sign" with the result number (red when selected) */
function pinIcon(rank, selected) {
	return L.divIcon({
		className: 'pin' + (selected ? ' is-selected' : ''),
		html: '<span class="pin__body">' + escapeHtml(String(rank)) + '</span>',
		iconSize: selected ? [40, 50] : [32, 40],
		iconAnchor: selected ? [20, 50] : [16, 40]
	});
}

function addParkingMarker(index) {
	if (!map) return;
	const parking = parkings[index];
	const marker = L.marker(parking.pos, { icon: pinIcon(parking.rank, false), title: parkingName(parking), riseOnHover: true, keyboard: true })
		.on('click', () => selectParking(index))
		.addTo(map);
	markers[index] = marker;
}

function placeParkingMarkers(fit) {
	markers.forEach((marker) => marker && marker.remove());
	markers = [];
	if (!map) return;
	const shown = parkings.map((parking, i) => i).filter((i) => parkings[i].fromFavorites || passesFilters(parkings[i]));
	shown.forEach((i) => addParkingMarker(i));
	if (fit && shown.length > 0) {
		const points = shown.map((i) => parkings[i].pos);
		if (searchCenter && searchCenter.lat != null) points.push(searchCenter);
		quietMove(() => map.fitBounds(L.latLngBounds(points), Object.assign({ maxZoom: 17 }, fitOptions())));
	}
}

/* Keep the markers out from under the panel */
function fitOptions() {
	const mobile = window.matchMedia('(max-width: 820px)').matches;
	const panel = document.getElementById('sideBarContent');
	return mobile
		? { paddingTopLeft: [30, 60], paddingBottomRight: [30, (panel ? panel.offsetHeight : 0) + 30] }
		: { paddingTopLeft: [(panel ? panel.offsetWidth : 0) + 60, 70], paddingBottomRight: [60, 60] };
}

/* Center a point in the part of the map the panel does not cover */
function showOnMap(latlng, zoom) {
	const mobile = window.matchMedia('(max-width: 820px)').matches;
	const panel = document.getElementById('sideBarContent');
	const shift = !panel ? L.point(0, 0)
		: mobile ? L.point(0, panel.offsetHeight / 2)
		: L.point(-panel.offsetWidth / 2, 0);
	const target = map.unproject(map.project(latlng, zoom).add(shift), zoom);
	quietMove(() => map.setView(target, zoom, { animate: true }));
}

/* Map moves made by the site, not by the user: they don't offer "Rechercher dans cette zone" */
function quietMove(move) {
	programmaticMove = true;
	move();
	clearTimeout(quietMove.timer);
	quietMove.timer = setTimeout(() => { programmaticMove = false; }, 800);
}

function refreshMarkerIcons() {
	markers.forEach((marker, i) => {
		if (!marker) return;
		marker.setIcon(pinIcon(parkings[i].rank, i === selectedIndex));
		marker.setZIndexOffset(i === selectedIndex ? 1000 : 0);
	});
}

/* Highlight the marker of the result under the mouse (-1: none) */
function bounceMarker(index) {
	markers.forEach((marker, i) => {
		const element = marker && marker.getElement();
		if (element) element.classList.toggle('is-hover', i === index);
	});
}

function placeUserMarker() {
	if (!map || !hasUserLocation()) return;
	if (userMarker) userMarker.remove();
	userMarker = L.marker(userLocation, {
		icon: L.divIcon({ className: 'user-dot', html: '<span></span>', iconSize: [22, 22], iconAnchor: [11, 11] }),
		title: 'Ma position',
		zIndexOffset: 2000,
		keyboard: false
	}).addTo(map);
}

function placeAddressMarker(coord, address) {
	removeAddressMarker();
	if (!map) return;
	addressMarker = L.marker([coord.lat, coord.lng], {
		icon: L.divIcon({ className: 'place-pin', html: '<i class="fa-solid fa-location-dot"></i>', iconSize: [30, 36], iconAnchor: [15, 34] }),
		title: address,
		zIndexOffset: 1500
	}).addTo(map);
}

function removeAddressMarker() {
	if (addressMarker) addressMarker.remove();
	addressMarker = null;
}

/* Button on the map: center the map on the user */
async function addLocationToMap() {
	await refreshUserLocation();
	if (map && hasUserLocation()) {
		map.setView(userLocation, 15);
	}
}

/* Map background follows the site theme (called by theme.js) */
function switchMapTheme(theme) {
	if (tileLayer) tileLayer.setUrl(tileUrl(theme));
	if (selectedIndex >= 0) refreshOccupancyTheme(parkings[selectedIndex]);
}

function initMap() {
	const element = document.getElementById('map');
	if (!element || typeof L === 'undefined') return;
	map = L.map(element, { zoomControl: false, attributionControl: true }).setView([46.6, 2.4], 6); // France
	const dark = typeof currentTheme === 'function' && currentTheme() === 'dark';
	tileLayer = L.tileLayer(tileUrl(dark ? 'dark' : 'light'), {
		attribution: TILES_ATTRIBUTION,
		subdomains: 'abcd',
		maxZoom: 19,
		detectRetina: true
	}).addTo(map);
	map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
	L.control.zoom({ position: 'bottomright', zoomInTitle: 'Zoomer', zoomOutTitle: 'Dézoomer' }).addTo(map);

	// "Locate me" button on the map
	const Locate = L.Control.extend({
		options: { position: 'bottomright' },
		onAdd() {
			const button = L.DomUtil.create('button', 'btn btn--solid btn--icon map-control');
			button.type = 'button';
			button.title = 'Centrer la carte sur ma position';
			button.setAttribute('aria-label', button.title);
			button.innerHTML = '<i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i>';
			L.DomEvent.disableClickPropagation(button);
			L.DomEvent.on(button, 'click', addLocationToMap);
			return button;
		}
	});
	new Locate().addTo(map);
}

/* Address typed in the header search bar of another page (index.php?q=...) */
function startPendingSearch() {
	if (window.pendingAddressSearch) {
		getParkingsNearAddress(window.pendingAddressSearch);
	}
}

/* ===================== "Search this area" and covered regions ===================== */

let searchHereButton = null;
let programmaticMove = false;

function hideSearchHere() {
	if (searchHereButton) searchHereButton.hidden = true;
}

/* Shown when the user moves the map: search around the middle of what is visible */
function initSearchHere() {
	if (!map) return;
	searchHereButton = document.createElement('button');
	searchHereButton.type = 'button';
	searchHereButton.className = 'btn btn--solid btn--pill btn--sm search-here';
	searchHereButton.style.setProperty('--clr', 'var(--clr-neutral)');
	searchHereButton.innerHTML = '<i class="fa-solid fa-magnifying-glass-location" aria-hidden="true"></i> Rechercher dans cette zone';
	searchHereButton.hidden = true;
	document.querySelector('.explore__map').appendChild(searchHereButton);
	searchHereButton.addEventListener('click', () => {
		const center = map.getCenter();
		const bounds = map.getBounds();
		// Radius: the visible area, between 500 m and 10 km
		const half = distMeters({ lat: center.lat, lng: center.lng }, { lat: bounds.getNorth(), lng: center.lng }) / 1000;
		filters.radius = RADIUS_STEPS.find((r) => r >= half) || 10;
		saveFilters();
		syncFilterControls();
		removeAddressMarker();
		runParkingSearch({ lat: center.lat, lng: center.lng }, '', { mode: 'map' });
	});
	map.on('movestart', () => { if (!programmaticMove) hideSearchHere(); });
	map.on('dragend zoomend', (event) => {
		if (event.type === 'zoomend' && programmaticMove) return;
		if (map.getZoom() >= 12) searchHereButton.hidden = false;
	});
}

/* "Europe/france/ile-de-france" -> "Ile de France" */
function regionLabel(name) {
	const last = String(name).split('/').pop().replace(/\.osm\.pbf$/, '');
	const small = ['de', 'du', 'des', 'la', 'le', 'et', 'sur', 'and', 'of'];
	return last.split(/[-_ ]+/).map((word, i) => (i > 0 && small.includes(word) ? word : word.charAt(0).toUpperCase() + word.slice(1))).join(' ');
}

/* Regions imported in the database: listed on the start screen, a click shows them on the map */
async function loadCoverage() {
	const box = document.getElementById('coverageBox');
	if (!box) return;
	let areas = [];
	try {
		const response = await fetch('./PHP/overpass.php?type=coverage');
		if (response.ok) areas = (await response.json()).areas || [];
	} catch (err) { /* optional */ }
	const list = document.getElementById('coverageList');
	list.replaceChildren();
	for (const area of areas) {
		const chip = document.createElement('button');
		chip.type = 'button';
		chip.className = 'chip';
		chip.innerHTML = '<i class="fa-solid fa-location-dot" aria-hidden="true"></i><span></span>';
		chip.querySelector('span').textContent = regionLabel(area.name);
		chip.title = area.features.toLocaleString('fr-FR') + ' lieux importés le ' + new Date(area.importedAt.replace(' ', 'T')).toLocaleDateString('fr-FR');
		chip.addEventListener('click', () => {
			if (map) {
				programmaticMove = true;
				map.fitBounds([[area.box[0], area.box[1]], [area.box[2], area.box[3]]], fitOptions());
				map.once('moveend', () => { programmaticMove = false; if (searchHereButton) searchHereButton.hidden = false; });
			}
			notify('coverage', regionLabel(area.name), 'info', { detail: 'Zoomez sur un quartier puis « Rechercher dans cette zone », ou tapez une adresse.' });
		});
		list.appendChild(chip);
	}
	box.hidden = areas.length === 0;
}

/* ===================== Page setup ===================== */

window.addEventListener('DOMContentLoaded', () => {
	// Panel controls (no inline handlers: the Content-Security-Policy blocks them)
	document.querySelector('.panel__handle').addEventListener('click', toggleMenuVisibility);
	document.querySelector('.panel__search').addEventListener('submit', (event) => { event.preventDefault(); searchAddressFromPanel(); });
	document.getElementById('nearMeButton').addEventListener('click', searchNearUser);
	initFilters(onSearchFiltersChange, onRefineFiltersChange);
	document.getElementById('selectSearchParams').addEventListener('change', onAreaChange);
	const sort = document.getElementById('resultsSort');
	if (!sort) return;
	initMap();
	initSearchHere();
	sort.addEventListener('change', () => {
		renderResults();
		notify('sort', 'Tri : ' + sort.options[sort.selectedIndex].text.toLowerCase(), 'info', { duration: 1800 });
	});
	document.getElementById('clearRefineFilters').addEventListener('click', () => document.getElementById('filtersReset').click());
	document.getElementById('backToResults').addEventListener('click', backToResults);
	document.getElementById('routeButton').addEventListener('click', showRoutes);
	document.getElementById('avoidTolls').addEventListener('click', toggleAvoidTolls);
	document.getElementById('favoriteButton').addEventListener('click', toggleFavorite);
	document.getElementById('shareButton').addEventListener('click', () => { if (parkings[selectedIndex]) shareParking(parkings[selectedIndex]); });
	document.getElementById('timerButton').addEventListener('click', () => {
		const parking = parkings[selectedIndex];
		if (typeof openTimerDialog === 'function') openTimerDialog(parking ? parkingName(parking) : '');
	});
	document.querySelectorAll('#panelTabs [data-tab]').forEach((tab) => {
		tab.addEventListener('click', () => showView(tab.dataset.tab));
	});

	// Footer link "Mes favoris"
	if (location.hash === '#favoris') showView('favorites');
	loadFavorites();
	loadCoverage();
	startPendingSearch();
});
