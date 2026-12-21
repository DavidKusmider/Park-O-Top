/*
	Home page: the map (Google Maps), the parking search
	and the side panel (results, favourites and parking details).
	Parkings come from OpenStreetMap (PHP/overpass.php). Routes come from the Google Routes API,
	or from the public OSRM server when it can't be used.
*/

// Colors of the 2 routes proposed (also used in the panel)
const ROUTE_COLORS = ['#1f6feb', '#e10a0a'];
const OSRM_URL = 'https://router.project-osrm.org/route/v1/driving/';

const GEOLOCATION_OPTIONS = {
	enableHighAccuracy: false, // the network position is enough to find a parking, and much faster than GPS
	timeout: 10000,            // without a timeout the browser can wait forever
	maximumAge: 60000          // reuse a position less than one minute old
};

let map = null;
let mapLibs = null;       // Google Maps libraries, once loaded
let locateControl = null;
let userLocation = { lat: null, lng: null };
let userMarker = null;
let addressMarker = null;

let parkings = [];       // last search results (+ favourites opened from the list)
let markers = [];        // one marker per parking (same index)
let selectedIndex = -1;  // parking shown in the details
let searchCenter = null; // point of the last search
let routeLines = [];
let routeResult = null;  // { routes: [{ duration, distance, summary, path, steps }] }
let favorites = [];      // favourite parkings of the user (PHP/favorites.php)

// Search parameters (filters)
let searchRadius = 1;
let nbMaxResults = 10;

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
		map.panTo(parking.pos);
		if (map.getZoom() < 16) map.setZoom(16);
	}

	document.getElementById('titleParkSelected').textContent = parkingName(parking);
	document.getElementById('paymentSelectedParking').innerHTML = paymentBadges(parking);
	document.getElementById('capacitySelectedParking').textContent = parking.capacity > 0 ? parking.capacity + ' places' : 'Inconnue';
	const dist = displayedDistance(parking);
	document.getElementById('distanceSelectedParking').textContent = dist.meters >= 0 ? formatDistance(dist.meters) + ' ' + dist.from : '—';
	document.getElementById('openingHoursSelectedParking').textContent = formatOpeningHours(parking.openingHours);
	document.getElementById('externalNavLink').href = 'https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=' + parking.pos.lat + ',' + parking.pos.lng;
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

/* ===================== Routes ===================== */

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

/* Routes from Google (Routes API), in the shape used by the panel */
async function googleRoutes(from, to) {
	const { Route } = await google.maps.importLibrary('routes');
	const { routes } = await Route.computeRoutes({
		origin: from,
		destination: to,
		travelMode: 'DRIVING',
		computeAlternativeRoutes: true,
		language: 'fr',
		fields: ['path', 'legs', 'distanceMeters', 'durationMillis', 'description']
	});
	if (!routes || !routes.length) throw new Error('aucun trajet trouvé');
	return routes.map((route) => ({
		duration: (route.durationMillis || 0) / 1000,
		distance: route.distanceMeters || 0,
		summary: route.description || '',
		path: (route.path || []).map((p) => ({ lat: p.lat, lng: p.lng })),
		steps: ((route.legs[0] && route.legs[0].steps) || []).map((step) => ({ text: step.instructions || '', distance: step.distanceMeters || 0 }))
	}));
}

/* Routes from the public OSRM server, in the same shape */
async function osrmRoutes(from, to) {
	const url = OSRM_URL + from.lng + ',' + from.lat + ';' + to.lng + ',' + to.lat + '?overview=full&geometries=geojson&steps=true&alternatives=true';
	const response = await fetch(url);
	const result = await response.json();
	if (!response.ok || result.code !== 'Ok' || !result.routes.length) {
		throw new Error(result.message || 'aucun trajet trouvé');
	}
	return result.routes.map((route) => ({
		duration: route.duration,
		distance: route.distance,
		summary: (route.legs[0] && route.legs[0].summary) || '',
		path: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
		steps: route.legs[0].steps.map((step) => ({ text: stepText(step), distance: step.distance }))
	}));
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
	const from = { lat: userLocation.lat, lng: userLocation.lng };
	let routes = null;
	try {
		if (!mapLibs) throw new Error('Google Maps non chargé');
		routes = await googleRoutes(from, parking.pos);
	} catch (e) {
		// Routes API not enabled for the key, quota reached…: the free OSRM server takes over
		try {
			routes = await osrmRoutes(from, parking.pos);
		} catch (e2) {
			setSearchMessage('L\'itinéraire n\'a pas pu être calculé (' + e2.message + '). Essayez « Ouvrir dans Maps ».', 'error');
			return;
		}
	}
	routeResult = { routes: routes.slice(0, ROUTE_COLORS.length) };
	if (map) {
		for (let i = routeResult.routes.length - 1; i >= 0; i--) {
			routeLines[i] = new google.maps.Polyline({
				path: routeResult.routes[i].path,
				strokeColor: ROUTE_COLORS[i],
				strokeWeight: 6,
				strokeOpacity: 0.9,
				map: map
			});
		}
	}
	renderRouteChoices();
	selectRoute(0);
	if (map && routeResult.routes[0].path.length) {
		const bounds = new google.maps.LatLngBounds();
		routeResult.routes[0].path.forEach((p) => bounds.extend(p));
		map.fitBounds(bounds, fitPadding());
	}
	setSearchMessage('');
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
		button.querySelector('span:last-child').textContent = formatDistance(route.distance) + (route.summary ? ' · par ' + route.summary : '');
		button.addEventListener('click', () => selectRoute(i));
		list.appendChild(button);
	});
	document.getElementById('routeBox').hidden = false;
}

/* Keep the chosen route in front and list its steps */
function selectRoute(index) {
	routeLines.forEach((line, i) => {
		if (line) line.setOptions({ strokeWeight: i === index ? 7 : 5, strokeOpacity: i === index ? 0.95 : 0.4, zIndex: i === index ? 2 : 1 });
	});
	document.querySelectorAll('#routesList .route').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

	const steps = document.getElementById('stepsList');
	steps.replaceChildren();
	for (const step of routeResult.routes[index].steps) {
		const li = document.createElement('li');
		const text = document.createElement('span');
		text.textContent = step.text;
		const distance = document.createElement('span');
		distance.textContent = step.distance > 0 ? formatDistance(step.distance) : '';
		li.append(text, distance);
		steps.appendChild(li);
	}
}

function clearRoutes() {
	routeLines.forEach((line) => { if (line) line.setMap(null); });
	routeLines = [];
	routeResult = null;
	const box = document.getElementById('routeBox');
	if (box) {
		box.hidden = true;
		document.getElementById('routesList').replaceChildren();
		document.getElementById('stepsList').replaceChildren();
	}
}

/* ===================== Map and markers (Google Maps) ===================== */

/* Parking pin: a rounded "road sign" with the result number (red when selected), same look as the list */
function pinElement(rank, selected) {
	const element = document.createElement('div');
	element.className = 'pin gpin' + (selected ? ' is-selected' : '');
	element.innerHTML = '<span class="pin__body"></span>';
	element.firstChild.textContent = String(rank);
	return element;
}

function addParkingMarker(index) {
	if (!map) return;
	const parking = parkings[index];
	const marker = new mapLibs.AdvancedMarkerElement({
		map: map,
		position: parking.pos,
		content: pinElement(parking.rank, index === selectedIndex),
		title: parkingName(parking),
		gmpClickable: true
	});
	marker.addEventListener('gmp-click', () => selectParking(index));
	markers[index] = marker;
}

function placeParkingMarkers(fit) {
	markers.forEach((marker) => { if (marker) marker.map = null; });
	markers = [];
	if (!map) return;
	parkings.forEach((parking, i) => addParkingMarker(i));
	if (fit && parkings.length > 0) {
		const bounds = new google.maps.LatLngBounds();
		parkings.forEach((parking) => bounds.extend(parking.pos));
		if (searchCenter && searchCenter.lat != null) bounds.extend(searchCenter);
		map.fitBounds(bounds, fitPadding());
		// One parking only: don't zoom in too much
		google.maps.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 17) map.setZoom(17); });
	}
}

/* Keep the markers out from under the panel */
function fitPadding() {
	const mobile = window.matchMedia('(max-width: 820px)').matches;
	const panel = document.getElementById('sideBarContent');
	return mobile
		? { top: 60, left: 30, right: 30, bottom: (panel ? panel.offsetHeight : 0) + 30 }
		: { top: 70, left: (panel ? panel.offsetWidth : 0) + 60, right: 60, bottom: 60 };
}

function refreshMarkerIcons() {
	markers.forEach((marker, i) => {
		if (!marker) return;
		marker.content = pinElement(parkings[i].rank, i === selectedIndex);
		marker.zIndex = i === selectedIndex ? 1000 : null;
	});
}

/* Highlight the marker of the result under the mouse (-1: none) */
function bounceMarker(index) {
	markers.forEach((marker, i) => {
		if (marker && marker.content) marker.content.classList.toggle('is-hover', i === index);
	});
}

function placeUserMarker() {
	if (!map || !hasUserLocation()) return;
	if (userMarker) userMarker.map = null;
	const element = document.createElement('div');
	element.className = 'user-dot gdot';
	element.innerHTML = '<span></span>';
	userMarker = new mapLibs.AdvancedMarkerElement({ map: map, position: { lat: userLocation.lat, lng: userLocation.lng }, content: element, title: 'Ma position', zIndex: 2000 });
}

function placeAddressMarker(coord, address) {
	removeAddressMarker();
	if (!map) return;
	const element = document.createElement('div');
	element.className = 'place-pin';
	element.innerHTML = '<i class="fa-solid fa-location-dot"></i>';
	addressMarker = new mapLibs.AdvancedMarkerElement({ map: map, position: { lat: Number(coord.lat), lng: Number(coord.lng) }, content: element, title: address, zIndex: 1500 });
}

function removeAddressMarker() {
	if (addressMarker) addressMarker.map = null;
	addressMarker = null;
}

/* Button on the map: center the map on the user */
async function addLocationToMap() {
	await refreshUserLocation();
	if (map && hasUserLocation()) {
		map.panTo({ lat: userLocation.lat, lng: userLocation.lng });
		map.setZoom(15);
	}
}

/* Button "center on me" in the map corner */
function createLocateControl() {
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'btn btn--solid btn--icon map-control';
	button.title = 'Centrer la carte sur ma position';
	button.setAttribute('aria-label', button.title);
	button.innerHTML = '<i class="fa-solid fa-location-crosshairs" aria-hidden="true"></i>';
	button.addEventListener('click', addLocationToMap);
	return button;
}

/*
	Create the map. The color scheme of Google Maps can only be chosen when the map is created,
	so a theme change creates the map again (same place, same markers and routes).
*/
function buildMap(theme) {
	const element = document.getElementById('map');
	const view = map ? { center: map.getCenter(), zoom: map.getZoom() } : { center: { lat: 46.6, lng: 2.4 }, zoom: 6 }; // France
	map = new mapLibs.Map(element, {
		center: view.center,
		zoom: view.zoom,
		mapId: (window.PARKOTOP && window.PARKOTOP.googleMapId) || 'DEMO_MAP_ID',
		colorScheme: theme === 'dark' ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT,
		disableDefaultUI: true,
		zoomControl: true,
		zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
		fullscreenControl: false,
		clickableIcons: false,
		gestureHandling: 'greedy'
	});
	locateControl = createLocateControl();
	map.controls[google.maps.ControlPosition.RIGHT_BOTTOM].push(locateControl);
	// Put back what was on the previous map
	markers.forEach((marker) => { if (marker) marker.map = map; });
	routeLines.forEach((line) => { if (line) line.setMap(map); });
	if (userMarker) userMarker.map = map;
	if (addressMarker) addressMarker.map = map;
}

/* Map colors follow the site theme (called by theme.js) */
function switchMapTheme(theme) {
	if (mapLibs) buildMap(theme);
}

async function initMap() {
	if (!window.google || !google.maps || !google.maps.importLibrary) {
		return; // no key in .env: the list works without the map
	}
	try {
		const [{ Map }, { AdvancedMarkerElement }] = await Promise.all([
			google.maps.importLibrary('maps'),
			google.maps.importLibrary('marker')
		]);
		mapLibs = { Map, AdvancedMarkerElement };
		buildMap(typeof currentTheme === 'function' ? currentTheme() : 'light');
		// Results found before the map was ready
		if (parkings.length) placeParkingMarkers(true);
		placeUserMarker();
	} catch (err) {
		document.getElementById('mapConfigError').hidden = false;
	}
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
