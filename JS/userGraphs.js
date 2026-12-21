const months = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
let year = String(new Date().getFullYear());
const regex = new RegExp('^([0-9]{4})$'); // used to check if the given date (year) is correct

let visitsGraph = null;
let expensesGraph = null;
let initialized = false;

/*
    Colors of the graphs, read from the theme variables (theme.css)
*/

function applyGraphTheme(graph, colorVar) {
    if (graph == null)
        return;
    const text = themeColor('--chart-text');
    const grid = themeColor('--chart-grid');
    graph.options.plugins.title.color = text;
    for (const axis of ["x", "y"]) {
        graph.options.scales[axis].ticks.color = text;
        graph.options.scales[axis].grid.color = grid;
    }
    const color = themeColor(colorVar);
    graph.data.datasets[0].borderColor = color;
    graph.data.datasets[0].backgroundColor = graph.config.type == "bar" ? color : color + "33";
    graph.data.datasets[0].pointBackgroundColor = color;
    graph.update();
}

/*
    Change the theme of all the graphs (called by theme.js)
*/

function switchUserGraphsTheme() {
    applyGraphTheme(visitsGraph, '--chart-2');
    applyGraphTheme(expensesGraph, '--chart-1');
}

/*
    Initialize the page userGraphs.php (only once)
*/

function initialize() {
    if (initialized)
        return;
    initialized = true;
    document.getElementById('yearGraph').value = year;
    loadGraphs();
}

/*
    Create a graph with Chart.js
*/

function createGraph(idCanvas, type, yValues, colorVar, title) {
    const graph = new Chart(idCanvas, {
        type: type,
        data: {
            labels: months,
            datasets: [{
                data: yValues,
                borderWidth: 3,
                borderRadius: 4,
                tension: 0.35,
                fill: type == "line",
                pointRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            font: { family: "Barlow" },
            plugins: {
                legend: { display: false },
                title: { display: true, text: title, font: { family: "Barlow Condensed", size: 18, weight: "700" } }
            },
            scales: {
                y: { beginAtZero: true, ticks: {}, grid: {} },
                x: { ticks: {}, grid: { display: false } }
            }
        }
    });
    applyGraphTheme(graph, colorVar);
    return graph;
}

/*
    Fetch the monthly values for the given url and return an array of 12 numbers
*/

async function sendQueryGraph(url) {
    const result = new Array(12).fill(0);
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(response.statusText);
        }
        const values = await response.json();
        for (const value of values) {
            if (value.month >= 1 && value.month <= 12) // -1 because here 0 is for January
                result[value.month - 1] = value.value;
        }
    } catch (err) {
        console.error(err);
    }
    return result;
}

/*
    Load (or reload) the 2 graphs for the selected year
*/

async function loadGraphs() {
    const [expenses, visits] = await Promise.all([
        sendQueryGraph('./PHP/queryMysqliReadOnly.php?data=expenses&y=' + year),
        sendQueryGraph('./PHP/queryMysqliReadOnly.php?data=visits&y=' + year)
    ]);

    if (expensesGraph != null)
        expensesGraph.destroy();
    expensesGraph = createGraph("expenses", "line", expenses, '--chart-1', "Dépenses par mois en " + year + " (€)");

    if (visitsGraph != null)
        visitsGraph.destroy();
    visitsGraph = createGraph("visits", "bar", visits, '--chart-2', "Nombre de stationnements par mois en " + year);
}

/*
    Change the year of the data displayed in the 2 graphs
*/

function refreshDate() {
    const tempYear = document.getElementById('yearGraph').value;
    if (regex.test(tempYear) && parseInt(tempYear) >= 2000) {
        year = tempYear;
        loadGraphs();
    } else {
        alert("Mauvais format de date");
    }
}
