/*
	Home page: the map, the parking search and the side panel (results list and parking details).
	The search and the list also work without the Google map (no key): only the markers and
	the routes need it.
*/

// Colors of the 2 routes proposed (also used in the panel)
const ROUTE_COLORS = ['#1f6feb', '#e10a0a'];

const GEOLOCATION_OPTIONS = {
	enableHighAccuracy: false, // the network position is enough to find a parking, and much faster than GPS
	timeout: 10000,            // without a timeout the browser can wait forever
	maximumAge: 60000          // reuse a position less than one minute old
};

let map = null;
let directionsService = null;
let userLocation = { lat: null, lng: null };
let userMarker = null;
let addressMarker = null;

let parkings = [];       // last search results
let markers = [];        // one marker per parking (same index)
let selectedIndex = -1;  // parking shown in the details
let searchCenter = null; // point of the last search
let routeRenderers = [];
let routeResult = null;

// Search parameters (filters)
let searchRadius = 1;
let nbMaxResults = 10;

window.initMap = initMap;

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
		console.error(error);
		const reasons = { 1: "vous avez refusé l'accès à votre position", 2: 'position introuvable', 3: 'délai dépassé' };
		setSearchMessage('Position indisponible : ' + (reasons[error.code] || error.message), 'error');
	}
}

function hasUserLocation() {
	return userLocation.lat != null && userLocation.lng != null;
}

/* ===================== Searches ===================== */

/*
	Run a parking search and show the results
*/
async function runParkingSearch(center, areaParams) {
	searchCenter = center;
	setSearchMessage('Recherche des parkings…', 'loading');
	try {
		const data = await getParkingsData(center, userLocation, areaParams, searchRadius, nbMaxResults);
		showResults(data);
	} catch (err) {
		console.error(err);
		setSearchMessage('Les parkings n\'ont pas pu être récupérés (' + err.message + '). Le service OpenStreetMap est peut-être surchargé : réessayez dans un instant.', 'error');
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
	await runParkingSearch({ lat: null, lng: null }, 'area[name="' + areaName.replace(/"/g, '') + '"]["ref:INSEE"];');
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
	Coordinates of an address (OpenStreetMap Nominatim, France only)
*/
async function getCoordFromAddress(address) {
	const url = 'https://nominatim.openstreetmap.org/search?countrycodes=fr&limit=1&format=json&q=' + encodeURIComponent(address);
	const response = await fetch(url);
	const out = await response.json();
	if (out.length == 0) {
		throw new Error('Adresse non trouvée');
	}
	return { lat: parseFloat(out[0].lat), lng: parseFloat(out[0].lon), label: out[0].display_name };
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
		setSearchMessage('Adresse introuvable en France : « ' + address + ' »', 'error');
		if (input) input.classList.add('is-invalid');
		return;
	}
	placeAddressMarker(coord, address);
	await runParkingSearch({ lat: coord.lat, lng: coord.lng }, '');
}

/* Search form of the panel */
function searchAddressFromPanel() {
	getParkingsNearAddress(document.getElementById('search-address-text').value);
}

/* ===================== Results ===================== */

function showResults(data) {
	clearRoutes();
	parkings = data;
	selectedIndex = -1;
	parkings.forEach((parking, i) => { parking.rank = i + 1; });

	if (data.length === 0) {
		setSearchMessage('Aucun parking public trouvé ici. Essayez une distance plus grande dans les filtres.', 'error');
	} else {
		setSearchMessage(data.length + (data.length > 1 ? ' parkings trouvés' : ' parking trouvé'));
	}
	renderResults();
	placeParkingMarkers();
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

	empty.hidden = parkings.length > 0;
	block.hidden = parkings.length === 0;
	if (parkings.length === 0) {
		empty.querySelector('strong').textContent = searchCenter ? 'Aucun parking trouvé' : 'Trouvez un parking';
		return;
	}
	document.getElementById('resultsCount').textContent = parkings.length + (parkings.length > 1 ? ' parkings' : ' parking');

	const sort = document.getElementById('resultsSort').value;
	const order = parkings.map((parking, i) => i);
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
		list.appendChild(li);
	}
}

function showView(view) {
	document.getElementById('resultsView').hidden = (view !== 'results');
	document.getElementById('searchDetailsSideBar').hidden = (view !== 'details');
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
		if (map.getZoom() < 15) map.setZoom(16);
	}

	document.getElementById('titleParkSelected').textContent = parkingName(parking);
	document.getElementById('paymentSelectedParking').innerHTML = paymentBadges(parking);
	document.getElementById('capacitySelectedParking').textContent = parking.capacity + ' places';
	const dist = displayedDistance(parking);
	document.getElementById('distanceSelectedParking').textContent = dist.meters >= 0 ? formatDistance(dist.meters) + ' ' + dist.from : '—';
	document.getElementById('openingHoursSelectedParking').textContent = formatOpeningHours(parking.openingHours);
	document.getElementById('externalNavLink').href = 'https://www.google.com/maps/dir/?api=1&destination=' + parking.pos.lat + ',' + parking.pos.lng;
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
			console.error('Address could not be fetched', err);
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
		if (free < 0) {
			slots.textContent = '? / ' + parking.capacity;
			gauge.hidden = true;
			return;
		}
		const ratio = parking.capacity > 0 ? free / parking.capacity : 0;
		slots.textContent = free + ' / ' + parking.capacity;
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
		console.error('Data could not be fetched or parsed from Overpass API', err);
		parking.nbFreeSlots = -2;
	}).finally(draw);
}

function backToResults() {
	selectedIndex = -1;
	clearRoutes();
	refreshMarkerIcons();
	renderResults();
	showView('results');
}

/* ===================== Routes ===================== */

async function showRoutes() {
	const parking = parkings[selectedIndex];
	if (!parking) return;
	if (!map) {
		setSearchMessage('Carte indisponible : utilisez « Ouvrir dans Maps » pour l\'itinéraire.', 'error');
		return;
	}
	if (!hasUserLocation()) {
		setSearchMessage('Récupération de votre position…', 'loading');
		await refreshUserLocation();
		if (!hasUserLocation()) return;
	}
	setSearchMessage('Calcul de l\'itinéraire…', 'loading');
	clearRoutes();
	try {
		const result = await directionsService.route({
			origin: userLocation,
			destination: parking.pos,
			travelMode: google.maps.TravelMode.DRIVING,
			provideRouteAlternatives: true,
			language: 'fr-FR'
		});
		routeResult = result;
		const count = Math.min(result.routes.length, ROUTE_COLORS.length);
		for (let i = 0; i < count; i++) {
			const renderer = new google.maps.DirectionsRenderer({
				map: map,
				directions: result,
				routeIndex: i,
				suppressMarkers: true,
				preserveViewport: i > 0,
				polylineOptions: { strokeColor: ROUTE_COLORS[i], strokeWeight: i === 0 ? 7 : 5, strokeOpacity: i === 0 ? 0.95 : 0.6 }
			});
			routeRenderers.push(renderer);
		}
		renderRouteChoices();
		selectRoute(0);
		setSearchMessage('');
	} catch (e) {
		setSearchMessage('L\'itinéraire n\'a pas pu être calculé (' + e.message + ')', 'error');
	}
}

function renderRouteChoices() {
	const list = document.getElementById('routesList');
	list.replaceChildren();
	routeRenderers.forEach((renderer, i) => {
		const leg = routeResult.routes[i].legs[0];
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'route';
		button.style.setProperty('--route-clr', ROUTE_COLORS[i]);
		button.setAttribute('aria-pressed', 'false');
		button.innerHTML = '<span class="route__dot" aria-hidden="true"></span><strong></strong><span></span>';
		button.querySelector('strong').textContent = leg.duration.text;
		button.querySelector('span:last-child').textContent = leg.distance.text + (routeResult.routes[i].summary ? ' · par ' + routeResult.routes[i].summary : '');
		button.addEventListener('click', () => selectRoute(i));
		list.appendChild(button);
	});
	document.getElementById('routeBox').hidden = false;
}

/* Keep the chosen route in front and list its steps */
function selectRoute(index) {
	routeRenderers.forEach((renderer, i) => {
		renderer.setOptions({ polylineOptions: { strokeColor: ROUTE_COLORS[i], strokeWeight: i === index ? 7 : 5, strokeOpacity: i === index ? 0.95 : 0.35, zIndex: i === index ? 2 : 1 } });
		renderer.setDirections(routeResult); // redraw with the new options
	});
	document.querySelectorAll('#routesList .route').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

	const steps = document.getElementById('stepsList');
	steps.replaceChildren();
	for (const step of routeResult.routes[index].legs[0].steps) {
		const li = document.createElement('li');
		const text = document.createElement('span');
		text.innerHTML = step.instructions; // HTML written by the Google Directions API
		const distance = document.createElement('span');
		distance.textContent = step.distance.text;
		li.append(text, distance);
		steps.appendChild(li);
	}
}

function clearRoutes() {
	routeRenderers.forEach((renderer) => renderer.setMap(null));
	routeRenderers = [];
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
	const fill = selected ? '#e10a0a' : '#101217';
	const size = selected ? 44 : 34;
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42">'
		+ '<path d="M7 1h20a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6h-6l-4 7-4-7H7a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6z" fill="' + fill + '" stroke="#fff" stroke-width="2"/>'
		+ '<rect x="7" y="27" width="20" height="2.5" rx="1" fill="' + (selected ? '#fff' : '#e10a0a') + '"/>'
		+ '<text x="17" y="22" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="15" fill="#fff">' + rank + '</text></svg>';
	return {
		url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
		scaledSize: new google.maps.Size(size, size * 42 / 34),
		anchor: new google.maps.Point(size / 2, size * 42 / 34)
	};
}

function placeParkingMarkers() {
	markers.forEach((marker) => marker.setMap(null));
	markers = [];
	if (!map) return;
	const bounds = new google.maps.LatLngBounds();
	parkings.forEach((parking, i) => {
		const marker = new google.maps.Marker({
			position: parking.pos,
			map: map,
			title: parkingName(parking),
			icon: pinIcon(parking.rank, false),
			zIndex: 10
		});
		marker.addListener('click', () => selectParking(i));
		markers.push(marker);
		bounds.extend(parking.pos);
	});
	if (searchCenter && searchCenter.lat != null) bounds.extend(searchCenter);
	if (parkings.length > 0) {
		map.fitBounds(bounds, panelPadding());
		google.maps.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 17) map.setZoom(17); });
	}
}

/* Keep the markers out from under the panel */
function panelPadding() {
	const mobile = window.matchMedia('(max-width: 820px)').matches;
	const panel = document.getElementById('sideBarContent');
	return mobile
		? { top: 60, left: 40, right: 40, bottom: (panel ? panel.offsetHeight : 0) + 30 }
		: { top: 70, right: 60, bottom: 60, left: (panel ? panel.offsetWidth : 0) + 60 };
}

function refreshMarkerIcons() {
	markers.forEach((marker, i) => {
		marker.setIcon(pinIcon(parkings[i].rank, i === selectedIndex));
		marker.setZIndex(i === selectedIndex ? 100 : 10);
	});
}

function bounceMarker(index) {
	const marker = markers[index];
	if (!marker) return;
	marker.setAnimation(google.maps.Animation.BOUNCE);
	setTimeout(() => marker.setAnimation(null), 700);
}

function placeUserMarker() {
	if (!map || !hasUserLocation()) return;
	if (userMarker) userMarker.setMap(null);
	userMarker = new google.maps.Marker({
		position: userLocation,
		map: map,
		title: 'Ma position',
		zIndex: 200,
		icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#1f6feb', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3 }
	});
}

function placeAddressMarker(coord, address) {
	removeAddressMarker();
	if (!map) return;
	addressMarker = new google.maps.Marker({
		position: { lat: coord.lat, lng: coord.lng },
		map: map,
		title: address,
		zIndex: 150,
		icon: { path: 'M12 0C7 0 3 4 3 9c0 6.6 9 15 9 15s9-8.4 9-15c0-5-4-9-9-9zm0 12.5A3.5 3.5 0 1 1 12 5.5a3.5 3.5 0 0 1 0 7z', fillColor: '#6e4ce0', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 1.5, scale: 1.6, anchor: new google.maps.Point(12, 24) }
	});
}

function removeAddressMarker() {
	if (addressMarker) addressMarker.setMap(null);
	addressMarker = null;
}

/* Button on the map: center the map on the user */
async function addLocationToMap() {
	await refreshUserLocation();
	if (map && hasUserLocation()) {
		map.panTo(userLocation);
		map.setZoom(15);
	}
}

function createMapButton(action, text, title, icon, iconOnly = false) {
	const button = document.createElement('button');
	button.className = 'btn btn--solid map-control';
	button.type = 'button';
	button.title = title;
	button.setAttribute('aria-label', title);
	button.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i>';
	if (!iconOnly) button.append(' ' + text);
	button.addEventListener('click', action);
	return button;
}

/* Dark map when the site is dark (called by theme.js) */
const DARK_MAP_STYLE = [
	{ elementType: 'geometry', stylers: [{ color: '#1b1e24' }] },
	{ elementType: 'labels.text.fill', stylers: [{ color: '#a3a9b5' }] },
	{ elementType: 'labels.text.stroke', stylers: [{ color: '#111317' }] },
	{ featureType: 'poi', stylers: [{ visibility: 'off' }] },
	{ featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2c313b' }] },
	{ featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3a414d' }] },
	{ featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0c1622' }] },
	{ featureType: 'transit', stylers: [{ visibility: 'off' }] }
];
const LIGHT_MAP_STYLE = [
	{ featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] },
	{ featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
];
function switchMapTheme(theme) {
	if (map) map.setOptions({ styles: theme === 'dark' ? DARK_MAP_STYLE : LIGHT_MAP_STYLE });
}

/*
	Called by the Google Maps script once it is loaded
*/
function initMap() {
	map = new google.maps.Map(document.getElementById('map'), {
		center: { lat: 46.6, lng: 2.4 }, // France
		zoom: 6,
		clickableIcons: false,
		streetViewControl: false,
		mapTypeControl: false,
		fullscreenControl: false,
		zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_BOTTOM },
		styles: (typeof currentTheme === 'function' && currentTheme() === 'dark') ? DARK_MAP_STYLE : LIGHT_MAP_STYLE
	});
	directionsService = new google.maps.DirectionsService();

	const locate = document.createElement('div');
	locate.appendChild(createMapButton(addLocationToMap, '', 'Centrer la carte sur ma position', 'fa-location-crosshairs', true));
	map.controls[google.maps.ControlPosition.RIGHT_BOTTOM].push(locate);

	// Results found before the map was ready
	if (parkings.length) placeParkingMarkers();
	startPendingSearch();
}

/* Address typed in the header search bar of another page (index.php?q=...) */
let pendingSearchDone = false;
function startPendingSearch() {
	if (pendingSearchDone) return;
	pendingSearchDone = true;
	if (window.pendingAddressSearch) {
		getParkingsNearAddress(window.pendingAddressSearch);
	}
}

/* ===================== Page setup ===================== */

window.addEventListener('DOMContentLoaded', () => {
	const sort = document.getElementById('resultsSort');
	if (!sort) return;
	sort.addEventListener('change', renderResults);
	document.getElementById('backToResults').addEventListener('click', backToResults);
	document.getElementById('routeButton').addEventListener('click', showRoutes);

	// Filters summary ("1 km · 10 parkings")
	const radius = document.getElementById('distanceSlider');
	const max = document.getElementById('nbMaxSlider');
	const summary = () => {
		document.getElementById('filtersSummary').textContent = String(radius.value).replace('.', ',') + ' km · ' + max.value + ' max';
	};
	radius.addEventListener('input', summary);
	max.addEventListener('input', summary);
	summary();

	// No map key: the search still works (list only)
	if (!window.mapsExpected) startPendingSearch();
});
