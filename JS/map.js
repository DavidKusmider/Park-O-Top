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

// Search parameters (filters)
let searchRadius = 1;
let nbMaxResults = 10;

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
	Show a message over the map. type: "loading", "error", "info" (or true for an error);
	an empty text hides it. Info messages hide by themselves.
*/
let messageTimer = null;
function setSearchMessage(text, type = 'info') {
	const box = document.getElementById('searchMsgBox');
	if (!box) {
		return;
	}
	if (type === true) type = 'error';
	if (type === false) type = 'info';
	clearTimeout(messageTimer);
	box.textContent = text;
	box.classList.toggle('is-error', type === 'error');
	box.classList.toggle('is-loading', type === 'loading');
	box.hidden = (text === '');
	if (text !== '' && type !== 'loading') {
		messageTimer = setTimeout(() => { box.hidden = true; }, type === 'error' ? 7000 : 3500);
	}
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

async function refreshUserLocation() {
	if (!navigator.geolocation) {
		setSearchMessage("La géolocalisation n'est pas disponible dans ce navigateur", 'error');
		return;
	}
	try {
		const pos = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, GEOLOCATION_OPTIONS));
		userLocation.lat = pos.coords.latitude;
		userLocation.lng = pos.coords.longitude;
		placeUserMarker();
	} catch (error) {
		const reasons = {
			1: "vous avez refusé l'accès à votre position.",
			2: 'votre navigateur ne trouve pas votre position.',
			3: "votre navigateur n'a pas trouvé votre position à temps (fréquent avec Firefox sur Linux)."
		};
		setSearchMessage('Position indisponible : ' + (reasons[error.code] || error.message) + ' Tapez plutôt une adresse.', 'error');
		const input = document.getElementById('search-address-text');
		if (input) input.focus();
	}
}

function hasUserLocation() {
	return userLocation.lat != null && userLocation.lng != null;
}

/* ===================== Searches ===================== */

/*
	Run a parking search and show the results
*/
async function runParkingSearch(center, areaName) {
	searchCenter = center;
	setSearchMessage('Recherche des parkings…', 'loading');
	try {
		const data = await getParkingsData(center, userLocation, areaName, searchRadius, nbMaxResults);
		showResults(data);
	} catch (err) {
		setSearchMessage('Les parkings n\'ont pas pu être récupérés : ' + err.message, 'error');
	}
}

/*
	Parkings around the user's position
*/
async function searchNearUser() {
	setSearchMessage('Récupération de votre position…', 'loading');
	await refreshUserLocation();
	if (!hasUserLocation()) {
		return; // the reason is already shown
	}
	removeAddressMarker();
	await runParkingSearch({ lat: userLocation.lat, lng: userLocation.lng }, '');
}

/*
	Apply the filters (radius, maximum, area) and search again
*/
async function getSearchFilters() {
	readFilters();
	const areaName = document.getElementById('selectSearchParams').value;
	if (areaName === 'null' || areaName === '') {
		// No area: search again around the last point (or around the user)
		if (searchCenter && !hasUserLocationAt(searchCenter)) {
			await runParkingSearch(searchCenter, '');
		} else {
			await searchNearUser();
		}
		return;
	}
	// The user's position is only used for the distances: don't wait for it
	refreshUserLocation();
	removeAddressMarker();
	// ["ref:INSEE"] keeps only French administrative areas (there are other "Paris" in the world)
	await runParkingSearch({ lat: null, lng: null }, areaName);
}

function hasUserLocationAt(pos) {
	return hasUserLocation() && pos.lat === userLocation.lat && pos.lng === userLocation.lng;
}

function readFilters() {
	const max = Number(document.getElementById('nbMaxSlider').value);
	const radius = Number(document.getElementById('distanceSlider').value);
	if (Number.isFinite(max) && max >= 1) nbMaxResults = max;
	if (Number.isFinite(radius) && radius >= 0.5) searchRadius = radius;
}

/*
	Coordinates of an address (OpenStreetMap Nominatim through PHP/overpass.php, France only)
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
	readFilters();
	// The user's position is only used for the distances and the routes: don't wait for it
	refreshUserLocation().then(() => { if (parkings.length) renderResults(); });

	setSearchMessage('Recherche de l\'adresse…', 'loading');
	let coord;
	try {
		coord = await getCoordFromAddress(address);
	} catch (err) {
		if (err.message === 'Adresse non trouvée') {
			setSearchMessage('Adresse introuvable en France : « ' + address + ' »', 'error');
			if (input) input.classList.add('is-invalid');
		} else {
			setSearchMessage(err.message, 'error');
		}
		return;
	}
	placeAddressMarker(coord, address);
	await runParkingSearch({ lat: coord.lat, lng: coord.lng }, '');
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

function showResults(data) {
	clearRoutes();
	parkings = data.filter((parking) => !parking.fromFavorites);
	selectedIndex = -1;
	parkings.forEach((parking, i) => { parking.rank = i + 1; });

	if (data.length === 0) {
		setSearchMessage('Aucun parking public trouvé ici. Essayez une distance plus grande dans les filtres.', 'error');
	} else {
		setSearchMessage(data.length + (data.length > 1 ? ' parkings trouvés' : ' parking trouvé'));
	}
	renderResults();
	placeParkingMarkers(true);
	showView('results');
	setSheet('');
}

/* Distance shown for a parking: from the user if known, else from the searched point */
function displayedDistance(parking) {
	if (hasUserLocation()) return { meters: distMeters(parking.pos, userLocation), from: 'de vous' };
	if (searchCenter && searchCenter.lat != null) return { meters: distMeters(parking.pos, searchCenter), from: 'du lieu' };
	return { meters: -1, from: '' };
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
	document.getElementById('resultsCount').textContent = found + (found > 1 ? ' parkings' : ' parking');

	const sort = document.getElementById('resultsSort').value;
	const order = parkings.map((parking, i) => i).filter((i) => !parkings[i].fromFavorites);
	if (sort === 'capacity') order.sort((a, b) => parkings[b].capacity - parkings[a].capacity);
	else if (sort === 'free') order.sort((a, b) => (parkings[a].fee == 0 ? 0 : 1) - (parkings[b].fee == 0 ? 0 : 1) || a - b);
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
			+ '<span class="result__meta"><span class="badge"><i class="fa-solid fa-car" aria-hidden="true"></i>' + parking.capacity + ' places</span>' + paymentBadges(parking, true) + '</span></span>'
			+ '<span class="result__dist">' + escapeHtml(formatDistance(dist.meters)) + '<small>' + dist.from + '</small></span>'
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
		map.setView(parking.pos, Math.max(map.getZoom(), 16), { animate: true });
	}

	document.getElementById('titleParkSelected').textContent = parkingName(parking);
	document.getElementById('paymentSelectedParking').innerHTML = paymentBadges(parking);
	document.getElementById('capacitySelectedParking').textContent = parking.capacity > 0 ? parking.capacity + ' places' : 'Inconnue';
	const dist = displayedDistance(parking);
	document.getElementById('distanceSelectedParking').textContent = dist.meters >= 0 ? formatDistance(dist.meters) + ' ' + dist.from : '—';
	document.getElementById('openingHoursSelectedParking').textContent = formatOpeningHours(parking.openingHours);
	document.getElementById('externalNavLink').href = 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=%3B' + parking.pos.lat + '%2C' + parking.pos.lng;
	updateFavoriteButton();
	showView('details');
	setSheet('');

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
		if (selectedIndex === index) addressBox.textContent = parking.address.formatted;
	}
	// Remember the parking for the "add to my history" page
	setCurrentParkingInSession(parking);

	showAvailability(parking, index);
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

async function showRoutes() {
	const parking = parkings[selectedIndex];
	if (!parking) return;
	if (!hasUserLocation()) {
		setSearchMessage('Récupération de votre position…', 'loading');
		await refreshUserLocation();
		if (!hasUserLocation()) return;
	}
	setSearchMessage('Calcul de l\'itinéraire…', 'loading');
	clearRoutes();
	try {
		const url = OSRM_URL + userLocation.lng + ',' + userLocation.lat + ';' + parking.pos.lng + ',' + parking.pos.lat
			+ '?overview=full&geometries=geojson&steps=true&alternatives=true';
		const response = await fetch(url);
		const result = await response.json();
		if (!response.ok || result.code !== 'Ok' || !result.routes.length) {
			throw new Error(result.message || 'aucun trajet trouvé');
		}
		routeResult = result;
		const count = Math.min(result.routes.length, ROUTE_COLORS.length);
		for (let i = count - 1; i >= 0; i--) { // the first route is drawn last, on top
			const latlngs = result.routes[i].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
			routeLines[i] = map ? L.polyline(latlngs, { color: ROUTE_COLORS[i], weight: 6, opacity: 0.9 }).addTo(map) : null;
		}
		renderRouteChoices();
		selectRoute(0);
		if (map && routeLines[0]) map.fitBounds(routeLines[0].getBounds(), fitOptions());
		setSearchMessage('');
	} catch (e) {
		setSearchMessage('L\'itinéraire n\'a pas pu être calculé (' + e.message + '). Essayez « Ouvrir dans OSM ».', 'error');
	}
}

function renderRouteChoices() {
	const list = document.getElementById('routesList');
	list.replaceChildren();
	routeResult.routes.slice(0, ROUTE_COLORS.length).forEach((route, i) => {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'route';
		button.style.setProperty('--route-clr', ROUTE_COLORS[i]);
		button.setAttribute('aria-pressed', 'false');
		button.innerHTML = '<span class="route__dot" aria-hidden="true"></span><strong></strong><span></span>';
		button.querySelector('strong').textContent = formatDuration(route.duration);
		const summary = route.legs[0] && route.legs[0].summary;
		button.querySelector('span:last-child').textContent = formatDistance(route.distance) + (summary ? ' · par ' + summary : '');
		button.addEventListener('click', () => selectRoute(i));
		list.appendChild(button);
	});
	document.getElementById('routeBox').hidden = false;
}

/* Keep the chosen route in front and list its steps */
function selectRoute(index) {
	routeLines.forEach((line, i) => {
		if (!line) return;
		line.setStyle({ weight: i === index ? 7 : 5, opacity: i === index ? 0.95 : 0.4 });
		if (i === index) line.bringToFront();
	});
	document.querySelectorAll('#routesList .route').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

	const steps = document.getElementById('stepsList');
	steps.replaceChildren();
	for (const step of routeResult.routes[index].legs[0].steps) {
		const li = document.createElement('li');
		const text = document.createElement('span');
		text.textContent = stepText(step);
		const distance = document.createElement('span');
		distance.textContent = step.distance > 0 ? formatDistance(step.distance) : '';
		li.append(text, distance);
		steps.appendChild(li);
	}
}

function clearRoutes() {
	routeLines.forEach((line) => { if (line) line.remove(); });
	routeLines = [];
	routeResult = null;
	const box = document.getElementById('routeBox');
	if (box) {
		box.hidden = true;
		document.getElementById('routesList').replaceChildren();
		document.getElementById('stepsList').replaceChildren();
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
	parkings.forEach((parking, i) => addParkingMarker(i));
	if (fit && parkings.length > 0) {
		const points = parkings.map((parking) => parking.pos);
		if (searchCenter && searchCenter.lat != null) points.push(searchCenter);
		map.fitBounds(L.latLngBounds(points), Object.assign({ maxZoom: 17 }, fitOptions()));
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

/* ===================== Page setup ===================== */

window.addEventListener('DOMContentLoaded', () => {
	// Panel controls (no inline handlers: the Content-Security-Policy blocks them)
	document.querySelector('.panel__handle').addEventListener('click', toggleMenuVisibility);
	document.querySelector('.panel__search').addEventListener('submit', (event) => { event.preventDefault(); searchAddressFromPanel(); });
	document.getElementById('nearMeButton').addEventListener('click', searchNearUser);
	document.getElementById('filtersForm').addEventListener('submit', (event) => { event.preventDefault(); getSearchFilters(); });
	for (const id of ['distanceSlider', 'nbMaxSlider']) {
		const slider = document.getElementById(id);
		slider.addEventListener('input', () => { slider.previousElementSibling.querySelector('output').value = slider.value; });
	}
	const sort = document.getElementById('resultsSort');
	if (!sort) return;
	initMap();
	sort.addEventListener('change', renderResults);
	document.getElementById('backToResults').addEventListener('click', backToResults);
	document.getElementById('routeButton').addEventListener('click', showRoutes);
	document.getElementById('favoriteButton').addEventListener('click', toggleFavorite);
	document.getElementById('timerButton').addEventListener('click', () => {
		const parking = parkings[selectedIndex];
		if (typeof openTimerDialog === 'function') openTimerDialog(parking ? parkingName(parking) : '');
	});
	document.querySelectorAll('#panelTabs [data-tab]').forEach((tab) => {
		tab.addEventListener('click', () => showView(tab.dataset.tab));
	});

	// Filters summary ("1 km · 10 max")
	const radius = document.getElementById('distanceSlider');
	const max = document.getElementById('nbMaxSlider');
	const summary = () => {
		document.getElementById('filtersSummary').textContent = String(radius.value).replace('.', ',') + ' km · ' + max.value + ' max';
	};
	radius.addEventListener('input', summary);
	max.addEventListener('input', summary);
	summary();

	loadFavorites();
	startPendingSearch();
});
