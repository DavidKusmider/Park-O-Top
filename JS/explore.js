/*
	Home page helpers that don't depend on the map library (shared by the Leaflet and Google Maps versions):
	notifications, filters, opening hours, affluence chart, photos, extra details, links to other apps.
*/

/* ===================== Notifications ===================== */

/* One notification per subject: a new message replaces the previous one (spinner while loading) */
function notify(id, text, type = 'info', options = {}) {
	if (typeof showToast !== 'function') return null;
	return showToast(text, type, Object.assign({ id }, options));
}

function formatClock(date) {
	return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function plural(count, word) {
	return count + ' ' + word + (count > 1 ? 's' : '');
}

/* ===================== Opening hours ===================== */

const OSM_DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/* "Mo-Fr,Su" -> [1,2,3,4,5,0] (null if the text isn't a list of days) */
function parseDays(text) {
	const days = new Set();
	for (const part of text.split(',')) {
		const [from, to] = part.split('-').map((day) => OSM_DAYS.indexOf(day.trim()));
		if (from < 0 || (to !== undefined && to < 0)) return null;
		if (to === undefined) {
			days.add(from);
		} else {
			for (let d = from; ; d = (d + 1) % 7) {
				days.add(d);
				if (d === to) break;
			}
		}
	}
	return days;
}

const minutesOf = (time) => {
	const [h, m] = time.split(':').map(Number);
	return h * 60 + m;
};

/*
	Is the parking open at this date? true, false, or null when the opening hours are unknown
	or too complex (public holidays, months, weeks…). Later rules replace earlier ones, as in OpenStreetMap.
*/
function openingState(text, date = new Date()) {
	if (!text || text === 'non spécifié') return null;
	text = text.trim();
	if (text === '24/7') return true;
	const today = date.getDay();
	const now = date.getHours() * 60 + date.getMinutes();
	let state = null;
	let anyRule = false;
	for (let rule of text.split(';')) {
		rule = rule.trim();
		if (rule === '' || /^(PH|SH)\b/.test(rule)) continue;
		const match = rule.match(/^((?:Mo|Tu|We|Th|Fr|Sa|Su)(?:\s*[-,]\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))*)?\s*(.*)$/);
		if (!match) return null;
		const days = match[1] ? parseDays(match[1].replace(/\s/g, '')) : new Set([0, 1, 2, 3, 4, 5, 6]);
		const times = match[2].trim();
		if (!days) return null;
		anyRule = true;
		if (!days.has(today)) continue;
		if (/^(off|closed)$/.test(times)) { state = false; continue; }
		if (times === '' || times === '24/7' || times === '00:00-24:00') { state = true; continue; }
		const ranges = times.split(',').map((range) => range.trim().match(/^(\d{1,2}:\d{2})-(\d{1,2}:\d{2})\+?$/));
		if (ranges.some((range) => !range)) return null;
		state = ranges.some(([, from, to]) => {
			const start = minutesOf(from);
			const end = minutesOf(to);
			return end > start ? now >= start && now < end : now >= start || now < end;
		});
	}
	if (state === null && anyRule) return false; // rules exist but none for today
	return state;
}

/* ===================== Filters ===================== */

const DEFAULT_FILTERS = { radius: 1, max: 10, price: 'all', payment: [], type: [], size: 0, open: false, disabled: false, charging: false };
const FILTERS_KEY = 'parkotop-filters';
let filters = loadFilters();

function loadFilters() {
	try {
		return Object.assign({}, DEFAULT_FILTERS, JSON.parse(localStorage.getItem(FILTERS_KEY) || '{}'));
	} catch (err) {
		return Object.assign({}, DEFAULT_FILTERS);
	}
}

function saveFilters() {
	try {
		localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
	} catch (err) { /* private browsing: the filters are kept for this page only */ }
}

const TYPE_GROUPS = {
	underground: ['underground'],
	'multi-storey': ['multi-storey', 'rooftop'],
	surface: ['surface', 'street_side', 'lane', 'layby']
};

/* Does a parking pass the filters that don't need a new search? */
function passesFilters(parking) {
	const extra = parking.extra || {};
	if (filters.price === 'free' && parking.fee != 0) return false;
	if (filters.price === 'paid' && parking.fee != 1) return false;
	if (filters.payment.includes('card') && !(parking.paymentMethod && parking.paymentMethod.card == 1)) return false;
	if (filters.payment.includes('cash') && !(parking.paymentMethod && parking.paymentMethod.cash == 1)) return false;
	if (filters.type.length && !filters.type.some((group) => TYPE_GROUPS[group].includes(extra.type))) return false;
	if (filters.size && !(parking.capacity >= filters.size)) return false;
	if (filters.open && openingState(parking.openingHours) === false) return false; // unknown hours are kept
	if (filters.disabled && !(extra.disabled > 0 || extra.wheelchair === 'yes')) return false;
	if (filters.charging && !(extra.charging > 0)) return false;
	return true;
}

/* Labels of the active "refine" filters, with the change that removes each one */
function activeFilterLabels() {
	const labels = [];
	if (filters.price !== 'all') labels.push([filters.price === 'free' ? 'Gratuits' : 'Payants', () => { filters.price = 'all'; }]);
	for (const method of filters.payment) labels.push([method === 'card' ? 'Carte' : 'Espèces', () => { filters.payment = filters.payment.filter((m) => m !== method); }]);
	const typeNames = { underground: 'Souterrain', 'multi-storey': 'Silo', surface: 'En surface' };
	for (const type of filters.type) labels.push([typeNames[type], () => { filters.type = filters.type.filter((t) => t !== type); }]);
	if (filters.size) labels.push([filters.size + '+ places', () => { filters.size = 0; }]);
	if (filters.open) labels.push(['Ouvert maintenant', () => { filters.open = false; }]);
	if (filters.disabled) labels.push(['Places PMR', () => { filters.disabled = false; }]);
	if (filters.charging) labels.push(['Recharge électrique', () => { filters.charging = false; }]);
	return labels;
}

/*
	Wire the filter controls. onSearchChange: radius or maximum changed (new search needed);
	onRefineChange: a filter applied to the current results changed.
*/
function initFilters(onSearchChange, onRefineChange) {
	const box = document.getElementById('filtersForm');
	if (!box) return;
	const changed = (key) => {
		saveFilters();
		syncFilterControls();
		if (key === 'radius' || key === 'max') onSearchChange();
		else onRefineChange();
	};
	box.querySelectorAll('[data-filter]').forEach((control) => {
		const key = control.dataset.filter;
		if (control.type === 'checkbox') {
			control.addEventListener('change', () => { filters[key] = control.checked; changed(key); });
			return;
		}
		control.querySelectorAll('button[data-value]').forEach((button) => {
			button.addEventListener('click', () => {
				const value = button.dataset.value;
				if (control.dataset.multiple !== undefined) {
					filters[key] = filters[key].includes(value) ? filters[key].filter((v) => v !== value) : filters[key].concat(value);
				} else {
					filters[key] = ['radius', 'max', 'size'].includes(key) ? Number(value) : value;
				}
				changed(key);
			});
		});
	});
	document.getElementById('filtersReset').addEventListener('click', () => {
		const searchChanged = filters.radius !== DEFAULT_FILTERS.radius || filters.max !== DEFAULT_FILTERS.max;
		filters = Object.assign({}, DEFAULT_FILTERS, { payment: [], type: [] });
		saveFilters();
		syncFilterControls();
		notify('filters', 'Filtres réinitialisés', 'info', { duration: 2500 });
		if (searchChanged) onSearchChange();
		else onRefineChange();
	});
	syncFilterControls();
}

/* Show the filter values in the controls, the summary and the counter */
function syncFilterControls() {
	const box = document.getElementById('filtersForm');
	if (!box) return;
	box.querySelectorAll('[data-filter]').forEach((control) => {
		const value = filters[control.dataset.filter];
		if (control.type === 'checkbox') {
			control.checked = Boolean(value);
			return;
		}
		control.querySelectorAll('button[data-value]').forEach((button) => {
			const pressed = Array.isArray(value) ? value.includes(button.dataset.value) : String(value) === button.dataset.value;
			button.setAttribute('aria-pressed', String(pressed));
		});
	});
	const radius = filters.radius < 1 ? filters.radius * 1000 + ' m' : String(filters.radius).replace('.', ',') + ' km';
	const count = activeFilterLabels().length;
	document.getElementById('filtersSummary').textContent = radius + ' · ' + filters.max + ' résultats · '
		+ (count ? count + (count > 1 ? ' filtres actifs' : ' filtre actif') : 'prix, type, horaires…');
	const badge = document.getElementById('filtersCount');
	badge.textContent = String(count);
	badge.hidden = count === 0;
	document.getElementById('filtersReset').disabled = count === 0 && filters.radius === DEFAULT_FILTERS.radius && filters.max === DEFAULT_FILTERS.max;
}

/* Removable chips above the results ("Gratuits ✕") */
function renderActiveFilters(onRefineChange) {
	const row = document.getElementById('activeFilters');
	if (!row) return;
	row.replaceChildren();
	for (const [label, remove] of activeFilterLabels()) {
		const chip = document.createElement('button');
		chip.type = 'button';
		chip.className = 'chip chip--active';
		chip.innerHTML = '<span></span><i class="fa-solid fa-xmark" aria-hidden="true"></i>';
		chip.firstChild.textContent = label;
		chip.setAttribute('aria-label', 'Retirer le filtre ' + label);
		chip.addEventListener('click', () => {
			remove();
			saveFilters();
			syncFilterControls();
			onRefineChange();
		});
		row.appendChild(chip);
	}
	row.hidden = row.childElementCount === 0;
}

/* ===================== Parking details ===================== */

const PARKING_TYPES = {
	underground: 'Souterrain', 'multi-storey': 'Silo (étages)', rooftop: 'Sur le toit', surface: 'En surface',
	street_side: 'Le long de la rue', lane: 'Sur la chaussée', layby: 'Aire de stationnement', carports: 'Abris'
};

/* Extra facts (type, height, PMR, charging…) shown only when OpenStreetMap knows them */
function renderExtraFacts(parking) {
	const list = document.getElementById('extraFacts');
	if (!list) return;
	const extra = parking.extra || {};
	const rows = [];
	if (extra.type) rows.push(['fa-layer-group', 'Type', PARKING_TYPES[extra.type] || extra.type]);
	if (extra.maxheight) rows.push(['fa-arrows-up-down', 'Hauteur max.', extra.maxheight.replace(/^(\d+(?:\.\d+)?)$/, '$1 m')]);
	if (extra.disabled != null) rows.push(['fa-wheelchair', 'Places PMR', String(extra.disabled)]);
	else if (extra.wheelchair === 'yes') rows.push(['fa-wheelchair', 'Accès PMR', 'Oui']);
	if (extra.charging != null) rows.push(['fa-charging-station', 'Bornes de recharge', String(extra.charging)]);
	if (extra.maxstay) rows.push(['fa-hourglass-half', 'Durée max.', extra.maxstay]);
	if (extra.operator) rows.push(['fa-building', 'Exploitant', extra.operator]);
	if (extra.supervised) rows.push(['fa-shield-halved', 'Surveillance', 'Oui']);
	list.replaceChildren();
	for (const [icon, label, value] of rows) {
		const li = document.createElement('li');
		li.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i><span></span><strong></strong>';
		li.querySelector('span').textContent = label;
		li.querySelector('strong').textContent = value;
		list.appendChild(li);
	}
	if (extra.website) {
		const li = document.createElement('li');
		li.innerHTML = '<i class="fa-solid fa-globe" aria-hidden="true"></i><span>Site web</span><a target="_blank" rel="noopener noreferrer"></a>';
		const link = li.querySelector('a');
		link.href = extra.website;
		link.textContent = new URL(extra.website).hostname.replace(/^www\./, '');
		list.appendChild(li);
	}
	list.hidden = list.childElementCount === 0;
}

/* Open / closed badge from the opening hours */
function openingBadge(parking) {
	const state = openingState(parking.openingHours);
	if (state === true) return '<span class="badge badge--green"><i class="fa-solid fa-door-open" aria-hidden="true"></i>Ouvert</span>';
	if (state === false) return '<span class="badge badge--red"><i class="fa-solid fa-door-closed" aria-hidden="true"></i>Fermé</span>';
	return '';
}

/* Links that open the parking in other navigation apps */
function setExternalLinks(parking) {
	const { lat, lng } = parking.pos;
	const links = {
		externalNavLink: 'https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=%3B' + lat + '%2C' + lng,
		googleNavLink: 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lng + '&travelmode=driving',
		wazeNavLink: 'https://waze.com/ul?ll=' + lat + ',' + lng + '&navigate=yes',
		appleNavLink: 'https://maps.apple.com/?daddr=' + lat + ',' + lng + '&dirflg=d'
	};
	for (const [id, href] of Object.entries(links)) {
		const link = document.getElementById(id);
		if (link) link.href = href;
	}
}

/* Share the parking (system share sheet on phones, else the link is copied) */
async function shareParking(parking) {
	const url = 'https://www.google.com/maps/search/?api=1&query=' + parking.pos.lat + ',' + parking.pos.lng;
	const title = parking.name || 'Parking';
	try {
		if (navigator.share) {
			await navigator.share({ title, text: title + (parking.address ? ' – ' + parking.address.formatted : ''), url });
			return;
		}
		await navigator.clipboard.writeText(url);
		notify('share', 'Lien du parking copié', 'success', { detail: 'Collez-le dans un message pour le partager.' });
	} catch (err) {
		if (err.name !== 'AbortError') notify('share', 'Le lien n\'a pas pu être copié', 'error', { detail: url });
	}
}

/* ===================== Photo ===================== */

const photoCache = new Map();

async function showParkingPhoto(parking, isStillSelected) {
	const figure = document.getElementById('parkingPhoto');
	if (!figure) return;
	const image = figure.querySelector('img');
	const credit = figure.querySelector('figcaption');
	figure.hidden = true;
	figure.classList.add('is-loading');
	const extra = parking.extra || {};
	const key = parking.pos.lat + ',' + parking.pos.lng;
	if (!photoCache.has(key)) {
		const params = new URLSearchParams({ type: 'photo', lat: parking.pos.lat, lng: parking.pos.lng, commons: extra.commons || '', wikidata: extra.wikidata || '', image: extra.image || '' });
		photoCache.set(key, fetch('./PHP/overpass.php?' + params).then((r) => (r.ok ? r.json() : { url: null })).catch(() => ({ url: null })));
	}
	const photo = await photoCache.get(key);
	if (!isStillSelected()) return;
	credit.replaceChildren();
	if (!photo.url && !photo.link) return;
	if (photo.link) {
		const link = document.createElement('a');
		link.href = photo.link;
		link.target = '_blank';
		link.rel = 'noopener noreferrer';
		link.textContent = photo.url ? 'Photo : ' + photo.credit : 'Voir une photo (' + photo.credit + ')';
		credit.appendChild(link);
	}
	if (photo.url) {
		image.hidden = false;
		image.alt = 'Photo de ' + (parking.name || 'ce parking');
		image.onload = () => figure.classList.remove('is-loading');
		image.onerror = () => {
			// Photo server unreachable: keep only a link to the photo page, if any
			image.hidden = true;
			figure.classList.remove('is-loading');
			const link = credit.querySelector('a');
			if (link) link.textContent = 'Voir une photo (' + photo.credit + ')';
			else figure.hidden = true;
		};
		image.src = photo.url;
	} else {
		image.hidden = true;
		figure.classList.remove('is-loading');
	}
	figure.hidden = false;
}

/* ===================== Affluence (free places during the day) ===================== */

let occupancyChart = null;

async function showOccupancyChart(parking, isStillSelected) {
	const box = document.getElementById('occupancyBox');
	const canvas = document.getElementById('occupancyChart');
	if (!box || !canvas || typeof Chart === 'undefined' || !(parking.capacity > 0)) {
		if (box) box.hidden = true;
		return;
	}
	let profile;
	try {
		profile = await occupancyProfile(parking);
	} catch (err) {
		box.hidden = true;
		return;
	}
	if (!isStillSelected()) return;
	box.hidden = false;
	const nowHour = new Date().getHours();
	const values = profile.map((p) => Math.round(p.occupancy * 100));
	const colorOf = (value) => themeColor(value >= 80 ? '--danger' : value >= 55 ? '--warning' : '--success');
	const calm = profile.reduce((a, b) => (b.occupancy < a.occupancy ? b : a));
	const busy = profile.reduce((a, b) => (b.occupancy > a.occupancy ? b : a));
	document.getElementById('occupancyHint').textContent = 'Plus calme vers ' + calm.hour + ' h · plus chargé vers ' + busy.hour + ' h';

	if (occupancyChart) occupancyChart.destroy();
	const options = baseChartOptions(false);
	options.animation = { duration: 500 };
	options.layout = { padding: { top: 4 } };
	options.scales.y.max = 100;
	options.scales.y.ticks.callback = (value) => value + ' %';
	options.scales.y.ticks.maxTicksLimit = 3;
	options.scales.x.ticks.callback = function (value, index) {
		const hour = profile[index].hour;
		return hour % 3 === 0 ? hour + 'h' : '';
	};
	options.scales.x.ticks.autoSkip = false;
	options.plugins.tooltip.callbacks = {
		title: (items) => profile[items[0].dataIndex].hour + ' h' + (profile[items[0].dataIndex].hour === nowHour ? ' (maintenant)' : ''),
		label: (item) => {
			const free = Math.round((1 - profile[item.dataIndex].occupancy) * parking.capacity);
			return ' ' + item.parsed.y + ' % occupé · ≈ ' + free + ' places libres';
		}
	};
	occupancyChart = new Chart(canvas, {
		type: 'bar',
		data: {
			labels: profile.map((p) => p.hour + ' h'),
			datasets: [{
				data: values,
				backgroundColor: values.map((value, i) => profile[i].hour === nowHour ? colorOf(value) : withAlpha(colorOf(value), 0.35)),
				hoverBackgroundColor: values.map(colorOf),
				borderRadius: 4,
				borderSkipped: false,
				categoryPercentage: 0.9,
				barPercentage: 0.9
			}]
		},
		options
	});
}

/* Redraw with the colors of the new theme */
function refreshOccupancyTheme(parking) {
	if (occupancyChart && parking) showOccupancyChart(parking, () => true);
}
