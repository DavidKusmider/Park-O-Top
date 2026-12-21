const months=["null","janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
let graph = null;
let predictPromise = null; // the graph is created only once, even if predict() is called twice

let chartData = null; // { labels, values, knownLength } once computed

// Redraw the chart with the colors of the new theme (called by theme.js)
function switchPredictGraphTheme() {
	if (chartData) {
		drawPrediction();
	}
}

// Get data about a specific user (profile)

async function getDataProfile(startDate, endDate, dataProfile) {
	let url = "./PHP/queryMysqliReadOnly.php?data="+encodeURIComponent(dataProfile);
	if (startDate != null && endDate != null) {
		url += "&start="+encodeURIComponent(startDate)+"&end="+encodeURIComponent(endDate);
	}
    return fetch(url).then(function(response) {
		if(response.status >= 200 && response.status < 300) {
			return response.text();
        }
        throw new Error(response.statusText);
    });
}

// Get an array of months in a string format from a start date and an end date

function getMonthsArrayFromDateRanges(start, end){
	return applyFunctionOnDateRange(start, end, function(month, year, data) {return months[month]+" "+year});
}

// Apply the given function to a date range and use the given data if any

function applyFunctionOnDateRange(start, end, f, data) {
	let result = [];
	if(start.year != end.year){
		for(let month = start.month; month<=12; month++){
			result.push(f(month,start.year, data));
		}
		for(let year = start.year+1; year < end.year; year++){
			for(let month = 1; month<=12; month++){ // (December used to be skipped)
				result.push(f(month,year,data));
			}
		}
		for(let month = 1; month<=end.month; month++){
			result.push(f(month,end.year,data));
		}
	} else {
		for(let month = start.month; month<=end.month; month++){
			result.push(f(month,start.year,data));
		}
	}
	return result;
}

// Get expenses at the given date from an array of objects containing those data

function getExpensesFromJSONObject(month, year, data) {
	for(let i = 0; i<data.length; i++) {
		if(data[i].month == month && data[i].year == year) {
			return data[i].value;
		}
	}
	return 0;
}

// Adjust the given date (month and year) so that it becomes valid

function fixDate(date) {
	while(date.month>12) {
		date.year++;
		date.month -= 12;
	}
	while(date.month<=0) {
		date.year--;
		date.month += 12;
	}
}

// Convert a date to ther string format YYYY-MM-DD

function dateToString(year, month, day) {
	let m = month;
	let d = day;

	if(month<10) {
		m = "0"+month;
	}
	if(day<10) {
		d = "0"+day;
	}
	return year+"-"+m+"-"+d;
}

function getAverageOfArray(array) {
	let avg = 0;
	for(let i=0; i<array.length; i++) {
		avg += array[i];
	}
	return avg / array.length;
}

// Last day of the given month (month from 1 to 12)

function lastDayOfMonth(year, month) {
	return new Date(year, month, 0).getDate();
}

// Predict the next expenses and create a graph to show it (only once)

function predict() {
	if (predictPromise == null) {
		predictPromise = createPrediction();
	}
	return predictPromise;
}

async function createPrediction() {
	// Last months fetched
	let currentDate = new Date();

	let knownLength = 5;
	let predictionLength = 5;

	// Date ranges used for the prediction
	let endKnown = {month:currentDate.getMonth()+1, year:currentDate.getFullYear()}; // +1 because months are indexed from 0
	let startKnown = {month:endKnown.month-knownLength, year:endKnown.year};
	fixDate(startKnown);

	let startKnownStr = dateToString(startKnown.year, startKnown.month,1);
	let endKnownStr = dateToString(endKnown.year, endKnown.month, lastDayOfMonth(endKnown.year, endKnown.month)); // (the 31st is not a valid date for every month)

	// Date ranges where is done the prediction
	let startPredicted = {month:endKnown.month+1, year:endKnown.year};
	fixDate(startPredicted);
	let endPredicted = {month:endKnown.month + predictionLength, year:endKnown.year};
	fixDate(endPredicted);

	let xAxis = getMonthsArrayFromDateRanges(startKnown, endPredicted);

	
	// Average expenses of each month of the year: {"1": ..., "12": ...}
	let meanMonths = JSON.parse(await getDataProfile(null, null, 'allExpensesByMonthMean'));
	let lastMonths = JSON.parse(await getDataProfile(startKnownStr, endKnownStr, 'allExpensesByMonthInRange'));
	// Last months are used to get if it increased or decreased recently
	
	let avg = 0;
	let compare = 0;
	let yAxisKnown = [];
	
	if(lastMonths != null){
		yAxisKnown = applyFunctionOnDateRange(startKnown, endKnown, getExpensesFromJSONObject, lastMonths);
		avg = getAverageOfArray(yAxisKnown);
		
		// Used to estimate the slope
		if(yAxisKnown[yAxisKnown.length-1] > avg){
			compare = 1;
		} else if(yAxisKnown[yAxisKnown.length-1] == avg){
			compare = 0;
		} else {
			compare = -1;
		}
	}
	
	compare *= 0.1; // slope of the trend (was a statement without effect)
	avg += compare; // to count the iteration with i=0
	let predictionResult = new Array();
	
	for(let i=0; i<predictionLength; i++){
		predictionResult[i] = compare * i + avg;
	}
	// Average by month to see if there are some habits (for instance during week-end or holidays those values might change)
	let month = startPredicted.month; // from 1 to 12, like the keys of meanMonths
	for(let i=0; i<predictionLength; i++){
		if(month > 12){
			month = 1;
		}
		predictionResult[i] += meanMonths[month] || 0;
		// avg of the 2 predicted value
		predictionResult[i] /= 2;
		predictionResult[i] = Math.max(0, Math.round(predictionResult[i] * 100) / 100);
		month++;
	}

	const labels = applyFunctionOnDateRange(startKnown, endPredicted, (m, y) => SHORT_MONTHS[m - 1] + (m === 1 || y !== currentDate.getFullYear() ? ' ' + y : ''));
	chartData = { labels, fullLabels: xAxis, values: yAxisKnown.concat(predictionResult), knownLength: yAxisKnown.length };
	showPredictionFigures(yAxisKnown, predictionResult);
	drawPrediction();
}

function showPredictionFigures(known, predicted) {
	const sumOf = (values) => values.reduce((a, b) => a + b, 0);
	const knownAverage = known.length ? sumOf(known) / known.length : 0;
	const predictedAverage = predicted.length ? sumOf(predicted) / predicted.length : 0;
	document.getElementById('statPredicted').textContent = formatEuro(sumOf(predicted));
	document.getElementById('statKnownAverage').textContent = formatEuro(knownAverage) + ' / mois';
	let trend = 'Stable';
	let icon = 'fa-arrow-right';
	if (predictedAverage > knownAverage * 1.05) {
		trend = 'En hausse';
		icon = 'fa-arrow-trend-up';
	} else if (predictedAverage < knownAverage * 0.95) {
		trend = 'En baisse';
		icon = 'fa-arrow-trend-down';
	}
	document.getElementById('statTrend').textContent = trend;
	document.getElementById('statTrendIcon').className = 'fa-solid ' + icon;
}

/* Shaded "prediction" zone and "Aujourd'hui" line, drawn behind the curve */
const predictionZone = {
	id: 'predictionZone',
	beforeDatasetsDraw(chart) {
		const { ctx, chartArea, scales } = chart;
		const known = chartData.knownLength;
		if (!chartArea || known < 1) {
			return;
		}
		const x = scales.x.getPixelForValue(known - 1);
		ctx.save();
		ctx.fillStyle = withAlpha(themeColor('--chart-2'), 0.06);
		ctx.fillRect(x, chartArea.top, chartArea.right - x, chartArea.bottom - chartArea.top);
		ctx.strokeStyle = themeColor('--chart-text');
		ctx.globalAlpha = 0.5;
		ctx.setLineDash([4, 4]);
		ctx.beginPath();
		ctx.moveTo(x, chartArea.top);
		ctx.lineTo(x, chartArea.bottom);
		ctx.stroke();
		ctx.globalAlpha = 1;
		ctx.fillStyle = themeColor('--chart-text');
		ctx.font = '600 12px Barlow';
		ctx.textAlign = 'left';
		ctx.fillText('Prévision →', x + 8, chartArea.top + 14);
		ctx.textAlign = 'right';
		ctx.fillText('Aujourd\'hui', x - 8, chartArea.top + 14);
		ctx.restore();
	}
};

function drawPrediction() {
	const { labels, fullLabels, values, knownLength } = chartData;
	const blue = themeColor('--chart-1');
	const red = themeColor('--chart-2');
	const isPredicted = (index) => index >= knownLength;
	if (graph) {
		graph.destroy();
	}
	const options = baseChartOptions(true);
	options.plugins.tooltip.callbacks.title = (items) => fullLabels[items[0].dataIndex];
	options.plugins.tooltip.callbacks.label = (item) => ' ' + (isPredicted(item.dataIndex) ? 'Prévu : ' : 'Réel : ') + formatEuro(item.parsed.y);
	graph = new Chart('expensesPredict', {
		type: 'line',
		data: {
			labels: labels,
			datasets: [{
				label: 'Montant',
				data: values,
				borderWidth: 3,
				cubicInterpolationMode: 'monotone',
				fill: true,
				backgroundColor: (context) => areaGradient(context, blue),
				pointRadius: (context) => isPredicted(context.dataIndex) ? 4 : 3,
				pointHoverRadius: 7,
				pointBackgroundColor: (context) => isPredicted(context.dataIndex) ? themeColor('--surface') : blue,
				pointBorderColor: (context) => isPredicted(context.dataIndex) ? red : blue,
				pointBorderWidth: 2,
				segment: {
					borderColor: (context) => isPredicted(context.p1DataIndex) ? red : blue,
					borderDash: (context) => isPredicted(context.p1DataIndex) ? [7, 6] : undefined,
					backgroundColor: (context) => isPredicted(context.p1DataIndex) ? withAlpha(red, 0.08) : undefined
				}
			}]
		},
		options: options,
		plugins: [predictionZone]
	});
}
