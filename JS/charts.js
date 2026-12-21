/*
	Shared look of the Chart.js charts (userGraphs.php and predictExpenses.php).
	Colors come from the theme variables (theme.css), so the charts follow the light and dark themes.
*/

const SHORT_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

const euroFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const euroShortFormat = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });

function formatEuro(value) {
	return euroFormat.format(value || 0);
}

/* Color with transparency, from a "#rrggbb" color */
function withAlpha(color, alpha) {
	const hex = color.replace('#', '');
	if (hex.length !== 6) {
		return color;
	}
	const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/* Vertical gradient under a line (strong at the top, transparent at the bottom) */
function areaGradient(context, color) {
	const { ctx, chartArea } = context.chart;
	if (!chartArea) {
		return withAlpha(color, 0.15); // first draw: the chart size isn't known yet
	}
	const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
	gradient.addColorStop(0, withAlpha(color, 0.35));
	gradient.addColorStop(1, withAlpha(color, 0));
	return gradient;
}

/* Bar gradient (full color at the top) */
function barGradient(context, color) {
	const { ctx, chartArea } = context.chart;
	if (!chartArea) {
		return color;
	}
	const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
	gradient.addColorStop(0, color);
	gradient.addColorStop(1, withAlpha(color, 0.55));
	return gradient;
}

/* Common options: fonts, axes, tooltip. `money` formats the values in euros. */
function baseChartOptions(money) {
	const text = themeColor('--chart-text');
	const grid = themeColor('--chart-grid');
	const dark = document.documentElement.dataset.theme === 'dark';
	return {
		responsive: true,
		maintainAspectRatio: false,
		interaction: { mode: 'index', intersect: false },
		animation: { duration: 700, easing: 'easeOutQuart' },
		layout: { padding: { top: 8 } },
		plugins: {
			legend: { display: false },
			title: { display: false },
			tooltip: {
				backgroundColor: dark ? '#f2f4f7' : '#14171d',
				titleColor: dark ? '#14171d' : '#ffffff',
				bodyColor: dark ? '#14171d' : '#ffffff',
				titleFont: { family: 'Barlow', weight: '700', size: 13 },
				bodyFont: { family: 'Barlow', size: 13 },
				padding: 10,
				cornerRadius: 10,
				boxPadding: 4,
				usePointStyle: true,
				callbacks: money ? {
					label: (item) => ' ' + (item.dataset.label ? item.dataset.label + ' : ' : '') + formatEuro(item.parsed.y)
				} : {}
			}
		},
		scales: {
			x: {
				grid: { display: false },
				border: { display: false },
				ticks: { color: text, font: { family: 'Barlow', size: 12 }, maxRotation: 0, autoSkip: true, autoSkipPadding: 8 }
			},
			y: {
				beginAtZero: true,
				grace: '10%',
				border: { display: false, dash: [4, 4] },
				grid: { color: grid, tickLength: 0 },
				ticks: {
					color: text,
					font: { family: 'Barlow', size: 12 },
					padding: 8,
					maxTicksLimit: 6,
					precision: money ? undefined : 0,
					callback: money ? (value) => euroShortFormat.format(value) : undefined
				}
			}
		}
	};
}
