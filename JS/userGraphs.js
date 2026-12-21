/*
	Statistics page (userGraphs.php): key figures and 2 charts for the chosen year,
	compared with the year before. The chart look is shared in JS/charts.js.
*/

const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
let year = new Date().getFullYear();

let visitsGraph = null;
let expensesGraph = null;
let yearData = null; // { expenses, visits, prevExpenses, prevVisits } of the year shown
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
}

async function loadGraphs() {
	try {
		const [expenses, visits, prevExpenses, prevVisits] = await Promise.all([
			monthlyValues('expenses', year),
			monthlyValues('visits', year),
			monthlyValues('expenses', year - 1),
			monthlyValues('visits', year - 1)
		]);
		yearData = { expenses, visits, prevExpenses, prevVisits };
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
