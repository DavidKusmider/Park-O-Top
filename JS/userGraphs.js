const months = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
let year = String(new Date().getFullYear());
const regex = new RegExp('^([0-9]{4})$'); // used to check if the given date (year) is correct

let visitsGraph = null;
let expensesGraph = null;
let currentTheme = "light";
let initialized = false;

// Colors of each graph for the light and the dark theme
const COLORS = {
    visits: { light: { border: "black", bg: "blue" }, dark: { border: "white", bg: "#CD1818" } },
    expenses: { light: { border: "blue", bg: "black" }, dark: { border: "#CD1818", bg: "white" } }
};

/*
    Change the colors of the given graph (Chart.js 4)
*/

function applyGraphTheme(graph, colors, theme) {
    if (graph == null)
        return;
    const text = theme == "dark" ? "white" : "black";
    const grid = theme == "dark" ? "rgba(255,255,255,0.3)" : "lightgrey";

    graph.options.plugins.title.color = text;
    for (const axis of ["x", "y"]) {
        graph.options.scales[axis].ticks.color = text;
        graph.options.scales[axis].grid.color = grid;
    }
    graph.data.datasets[0].borderColor = colors[theme].border;
    graph.data.datasets[0].backgroundColor = colors[theme].bg;
    graph.update();
}

/*
    Change the theme of all the graphs (called by footer.js)
*/

function switchUserGraphsTheme(theme) {
    currentTheme = theme;
    applyGraphTheme(visitsGraph, COLORS.visits, theme);
    applyGraphTheme(expensesGraph, COLORS.expenses, theme);
}

/*
    Initialize the page userGraphs.php (only once)
*/

function initialize() {
    if (initialized)
        return;
    initialized = true;
    document.getElementById('yearGraph').value = year;
    document.getElementById('refreshDate').addEventListener("click", function (event) {
        event.preventDefault();
        refreshDate();
    });
    loadGraphs();
}

/*
    Create a graph with Chart.js
*/

function createGraph(idCanvas, type, yValues, colors, title) {
    const graph = new Chart(idCanvas, {
        type: type,
        data: {
            labels: months,
            datasets: [{
                data: yValues,
                borderColor: colors.light.border,
                backgroundColor: colors.light.bg,
                fill: false
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                title: { display: true, text: title, color: "black" }
            },
            scales: {
                y: { beginAtZero: true, ticks: { color: "black" }, grid: { color: "lightgrey" } },
                x: { ticks: { color: "black" }, grid: { color: "lightgrey" } }
            }
        }
    });
    applyGraphTheme(graph, colors, currentTheme);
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
    expensesGraph = createGraph("expenses", "line", expenses, COLORS.expenses, "Dépenses par mois en " + year + " (€)");

    if (visitsGraph != null)
        visitsGraph.destroy();
    visitsGraph = createGraph("visits", "bar", visits, COLORS.visits, "Nombre de stationnements par mois en " + year);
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
