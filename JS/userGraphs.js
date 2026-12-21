/*
	Statistics page (userGraphs.php): key figures and charts for the chosen year,
	compared with the year before: expenses and visits per month, cumulative expenses
	against the budget, weekdays, most expensive parkings, free or paid. The chart look is shared in JS/charts.js.
*/

const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
let year = new Date().getFullYear();

let visitsGraph = null;
let expensesGraph = null;
let detailGraphs = [];
let yearData = null; // { expenses, visits, prevExpenses, prevVisits, details } of the year shown
const WEEKDAYS = ['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'];
const WEEKDAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
let initialized = false;

/* Redraw the charts with the colors of the new theme (called by theme.js) */
function switchUserGraphsTheme() {
	if (yearData) {
		drawCharts();
	}
}

function initialize() {
	if (initialized) {
		return;
	}
	initialized = true;
	const input = document.getElementById('yearGraph');
	input.value = year;
	document.getElementById('prevYear').addEventListener('click', () => changeYear(year - 1));
	document.getElementById('nextYear').addEventListener('click', () => changeYear(year + 1));
	document.getElementById('yearForm').addEventListener('submit', (event) => {
		event.preventDefault();
		refreshDate();
	});
	loadGraphs();
}

/* Monthly values of a year: array of 12 numbers */
async function monthlyValues(data, y) {
	const result = new Array(12).fill(0);
	const response = await fetch('./PHP/queryMysqliReadOnly.php?data=' + data + '&y=' + y);
	if (!response.ok) {
		throw new Error(response.statusText);
	}
	for (const value of await response.json()) {
		if (value.month >= 1 && value.month <= 12) {
			result[value.month - 1] = Number(value.value) || 0;
		}
	}
	return result;
}

const sum = (values) => values.reduce((a, b) => a + b, 0);

/* "+12 % vs 2025" under a key figure */
function setDelta(id, current, previous) {
	const element = document.getElementById(id);
	if (!previous) {
		element.textContent = current ? 'Première année avec des données' : '';
		element.className = 'stat__delta';
		return;
	}
	const change = Math.round(((current - previous) / previous) * 100);
	const arrow = change > 0 ? '▲' : change < 0 ? '▼' : '■';
	element.textContent = `${arrow} ${change > 0 ? '+' : ''}${change} % par rapport à ${year - 1}`;
	element.className = 'stat__delta ' + (change > 0 ? 'is-up' : change < 0 ? 'is-down' : '');
}

function showFigures() {
	const { expenses, visits, prevExpenses, prevVisits } = yearData;
	const total = sum(expenses);
	const count = sum(visits);
	document.getElementById('statTotal').textContent = formatEuro(total);
	document.getElementById('statVisits').textContent = count;
	document.getElementById('statAverage').textContent = count ? formatEuro(total / count) : '–';
	const top = expenses.indexOf(Math.max(...expenses));
	document.getElementById('statTopMonth').textContent = total > 0 ? MONTH_NAMES[top] : '–';
	setDelta('statTotalDelta', total, sum(prevExpenses));
	setDelta('statVisitsDelta', count, sum(prevVisits));
	document.getElementById('legendYear').textContent = String(year);
	document.getElementById('legendPrevYear').textContent = sum(prevExpenses) > 0 ? String(year - 1) : '';
	document.getElementById('compareHint').textContent = sum(prevExpenses) > 0 ? `La ligne pointillée montre ${year - 1}.` : '';
}

function drawCharts() {
	const { expenses, visits, prevExpenses } = yearData;
	const blue = themeColor('--chart-1');
	const red = themeColor('--chart-2');
	const muted = themeColor('--chart-text');

	if (expensesGraph) expensesGraph.destroy();
	const datasets = [{
		label: String(year),
		data: expenses,
		borderColor: blue,
		backgroundColor: (context) => areaGradient(context, blue),
		fill: true,
		borderWidth: 3,
		cubicInterpolationMode: 'monotone',
		pointRadius: 0,
		pointHoverRadius: 6,
		pointHitRadius: 20,
		pointBackgroundColor: blue,
		pointBorderColor: themeColor('--surface'),
		pointBorderWidth: 2
	}];
	if (sum(prevExpenses) > 0) {
		datasets.push({
			label: String(year - 1),
			data: prevExpenses,
			borderColor: withAlpha(muted.startsWith('#') ? muted : '#8a909c', 0.6),
			borderDash: [6, 6],
			borderWidth: 2,
			cubicInterpolationMode: 'monotone',
			pointRadius: 0,
			pointHoverRadius: 4,
			fill: false
		});
	}
	expensesGraph = new Chart('expenses', {
		type: 'line',
		data: { labels: SHORT_MONTHS, datasets },
		options: baseChartOptions(true)
	});

	if (visitsGraph) visitsGraph.destroy();
	visitsGraph = new Chart('visits', {
		type: 'bar',
		data: {
			labels: SHORT_MONTHS,
			datasets: [{
				label: 'Stationnements',
				data: visits,
				backgroundColor: (context) => barGradient(context, red),
				hoverBackgroundColor: red,
				borderRadius: 8,
				borderSkipped: false,
				maxBarThickness: 34
			}]
		},
		options: baseChartOptions(false)
	});

	document.getElementById('expensesEmpty').hidden = sum(expenses) > 0;
	document.getElementById('visitsEmpty').hidden = sum(visits) > 0;
	drawDetails();
}

/* Running total; months after the current one are left empty for the current year */
function cumulative(values, y) {
	const today = new Date();
	const last = y === today.getFullYear() ? today.getMonth() : (y > today.getFullYear() ? -1 : 11);
	let total = 0;
	return values.map((value, i) => {
		total += value;
		return i <= last ? Math.round(total * 100) / 100 : null;
	});
}

/* Short label for a parking name on an axis */
function shortName(name) {
	return name.length > 24 ? name.slice(0, 23) + '…' : name;
}

function drawDetails() {
	detailGraphs.forEach((graph) => graph.destroy());
	detailGraphs = [];
	const { expenses, prevExpenses, details } = yearData;
	const blue = themeColor('--chart-1');
	const red = themeColor('--chart-2');
	const green = themeColor('--clr-green');
	const amber = themeColor('--clr-amber');
	const muted = themeColor('--chart-text');
	const total = sum(expenses);
	const visits = details.weekdays.reduce((n, day) => n + day.visits, 0);

	// 1. Cumulative expenses, the year before and the budget pace
	const datasets = [{
		label: String(year),
		data: cumulative(expenses, year),
		borderColor: blue,
		backgroundColor: (context) => areaGradient(context, blue),
		fill: true,
		borderWidth: 3,
		cubicInterpolationMode: 'monotone',
		pointRadius: 0,
		pointHoverRadius: 6,
		pointHitRadius: 20,
		pointBackgroundColor: blue
	}];
	const prevTotal = sum(prevExpenses);
	if (prevTotal > 0) {
		datasets.push({
			label: String(year - 1),
			data: cumulative(prevExpenses, year - 1),
			borderColor: withAlpha(muted.startsWith('#') ? muted : '#8a909c', 0.6),
			borderDash: [6, 6],
			borderWidth: 2,
			cubicInterpolationMode: 'monotone',
			pointRadius: 0,
			pointHoverRadius: 4,
			fill: false
		});
	}
	if (details.budget) {
		datasets.push({
			label: 'Budget',
			data: SHORT_MONTHS.map((_, i) => details.budget * (i + 1)),
			borderColor: amber,
			borderDash: [3, 5],
			borderWidth: 2,
			pointRadius: 0,
			pointHoverRadius: 4,
			fill: false
		});
	}
	detailGraphs.push(new Chart('cumulative', {
		type: 'line',
		data: { labels: SHORT_MONTHS, datasets },
		options: baseChartOptions(true)
	}));
	document.getElementById('legendCumulative').textContent = String(year);
	document.getElementById('legendCumulativePrev').textContent = prevTotal > 0 ? String(year - 1) : '';
	document.getElementById('legendBudget').textContent = details.budget ? `Budget (${formatEuro(details.budget)} / mois)` : '';
	document.getElementById('cumulativeEmpty').hidden = total > 0;
	const hint = document.getElementById('cumulativeHint');
	if (details.budget && total > 0) {
		const months = cumulative(expenses, year).filter((value) => value !== null).length;
		const allowed = details.budget * months;
		const spent = sum(expenses.slice(0, months));
		hint.textContent = spent > allowed
			? `${formatEuro(spent - allowed)} au-dessus du budget`
			: `${formatEuro(allowed - spent)} sous le budget`;
	} else {
		hint.textContent = 'Total depuis le 1er janvier';
	}

	// 2. Visits per weekday; the busiest day stands out
	const counts = details.weekdays.map((day) => day.visits);
	const busiest = counts.indexOf(Math.max(...counts));
	const weekdayOptions = baseChartOptions(false);
	weekdayOptions.plugins.tooltip.callbacks = {
		label: (item) => {
			const day = details.weekdays[item.dataIndex];
			return ` ${day.visits} stationnement${day.visits > 1 ? 's' : ''} · ${formatEuro(day.expenses)}`;
		}
	};
	detailGraphs.push(new Chart('weekdays', {
		type: 'bar',
		data: {
			labels: WEEKDAYS,
			datasets: [{
				label: 'Stationnements',
				data: counts,
				backgroundColor: (context) => context.dataIndex === busiest
					? barGradient(context, blue)
					: withAlpha(blue, 0.35),
				hoverBackgroundColor: blue,
				borderRadius: 8,
				borderSkipped: false,
				maxBarThickness: 40
			}]
		},
		options: weekdayOptions
	}));
	document.getElementById('weekdaysEmpty').hidden = visits > 0;
	document.getElementById('weekdaysHint').textContent = visits > 0
		? `Surtout le ${WEEKDAY_NAMES[busiest]}`
		: 'Quand vous vous garez';

	// 3. Most expensive parkings (horizontal bars)
	const parkingOptions = baseChartOptions(true);
	parkingOptions.indexAxis = 'y';
	parkingOptions.interaction = { mode: 'nearest', axis: 'y', intersect: false };
	const { x, y } = parkingOptions.scales;
	parkingOptions.scales = {
		x: { ...y, grace: '5%' },
		y: { ...x, ticks: { ...x.ticks, autoSkip: false } }
	};
	parkingOptions.plugins.tooltip.callbacks = {
		title: (items) => details.parkings[items[0].dataIndex].name,
		label: (item) => {
			const parking = details.parkings[item.dataIndex];
			return ` ${formatEuro(parking.expenses)} · ${parking.visits} stationnement${parking.visits > 1 ? 's' : ''}`;
		}
	};
	detailGraphs.push(new Chart('parkings', {
		type: 'bar',
		data: {
			labels: details.parkings.map((parking) => shortName(parking.name)),
			datasets: [{
				label: 'Dépenses',
				data: details.parkings.map((parking) => parking.expenses),
				backgroundColor: details.parkings.map((_, i) => withAlpha(red, 1 - i * 0.15)),
				hoverBackgroundColor: red,
				borderRadius: 8,
				borderSkipped: false,
				maxBarThickness: 28
			}]
		},
		options: parkingOptions
	}));
	document.getElementById('parkingsEmpty').hidden = details.parkings.length > 0;

	// 4. Free or paid (doughnut, share of paid visits in the middle)
	const feeOptions = baseChartOptions(false);
	delete feeOptions.scales;
	feeOptions.cutout = '72%';
	feeOptions.interaction = { mode: 'nearest', intersect: true };
	feeOptions.plugins.tooltip.callbacks = {
		label: (item) => ` ${item.label} : ${item.parsed} stationnement${item.parsed > 1 ? 's' : ''}`
	};
	detailGraphs.push(new Chart('feeShare', {
		type: 'doughnut',
		data: {
			labels: ['Gratuit', 'Payant'],
			datasets: [{
				data: [details.free, details.paid],
				backgroundColor: [green, red],
				hoverOffset: 6,
				borderColor: themeColor('--surface'),
				// No gap when one part is empty
				borderWidth: details.free && details.paid ? 4 : 0,
				borderRadius: details.free && details.paid ? 6 : 0
			}]
		},
		options: feeOptions
	}));
	const shared = details.free + details.paid;
	const label = document.getElementById('feeShareLabel');
	label.replaceChildren();
	if (shared > 0) {
		const strong = document.createElement('strong');
		strong.textContent = Math.round((details.paid / shared) * 100) + ' %';
		const span = document.createElement('span');
		span.textContent = 'payants';
		label.append(strong, span);
	}
	document.getElementById('feeShareEmpty').hidden = shared > 0;
}

async function yearDetails(y) {
	const response = await fetch('./PHP/queryMysqliReadOnly.php?data=yearDetails&y=' + y);
	if (!response.ok) {
		throw new Error(response.statusText);
	}
	return response.json();
}

async function loadGraphs() {
	try {
		const [expenses, visits, prevExpenses, prevVisits, details] = await Promise.all([
			monthlyValues('expenses', year),
			monthlyValues('visits', year),
			monthlyValues('expenses', year - 1),
			monthlyValues('visits', year - 1),
			yearDetails(year)
		]);
		yearData = { expenses, visits, prevExpenses, prevVisits, details };
	} catch (err) {
		showToast('Les statistiques n\'ont pas pu être chargées.', 'error');
		return;
	}
	showFigures();
	drawCharts();
}

function changeYear(newYear) {
	if (newYear < 2000 || newYear > 2100) {
		return;
	}
	year = newYear;
	document.getElementById('yearGraph').value = year;
	document.getElementById('nextYear').disabled = year >= new Date().getFullYear() + 1;
	loadGraphs();
}

/* Year typed in the field */
function refreshDate() {
	const value = Number(document.getElementById('yearGraph').value);
	if (Number.isInteger(value) && value >= 2000 && value <= 2100) {
		changeYear(value);
	} else {
		showToast('Entrez une année entre 2000 et 2100.', 'error');
	}
}
