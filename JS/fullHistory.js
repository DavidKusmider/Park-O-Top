let isFullMode = null;

// Columns of each table: [JSON key, header]
const COLUMNS_FULL = [["dateVisited", "Date de visite"], ["expenses", "Montant dépensé"]];
const COLUMNS_BY_PARKING = [["nbVisits", "Nombre de visites"], ["expenses", "Montant dépensé"]];
const COLUMNS_ADDRESS = [["name", "Nom"], ["houseNumber", "N° de rue"], ["street", "Rue"], ["city", "Ville"], ["country", "Pays"], ["postalCode", "Code postal"]];

async function getListOfVisits(fullMode) {
	const url = "./PHP/queryMysqliReadOnly.php?data=" + (fullMode ? "allVisitsFull" : "allVisits");
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(response.statusText);
	}
	return response.json();
}

function addToRow(row, value, isTh) {
	const element = document.createElement(isTh ? "th" : "td");
	element.textContent = (value + "").substring(0, 100);
	row.appendChild(element);
}

/*
	Add a row, in the same order as the header (the JSON key order is not used)
*/
function addElementToHistory(table, parking, columns) {
	const newRow = document.createElement("tr");
	for (const [key] of columns) {
		const value = parking[key];
		if (value == null || value === "") {
			addToRow(newRow, "inconnu", false);
		} else if (key === "expenses") {
			addToRow(newRow, Number(value).toFixed(2) + " €", false);
		} else if (key === "dateVisited") {
			addToRow(newRow, new Date(value + "T00:00:00").toLocaleDateString("fr-FR"), false);
		} else {
			addToRow(newRow, value, false);
		}
	}
	table.appendChild(newRow);
}

function addHeader(table, columns) {
	const newRow = document.createElement("tr");
	newRow.id = "headerTable";
	for (const [, title] of columns) {
		addToRow(newRow, title, true);
	}
	table.appendChild(newRow);
}

async function createTable(fullMode) {
	const table = document.getElementById('tableFullHistory');
	table.replaceChildren();
	const columns = (fullMode ? COLUMNS_FULL : COLUMNS_BY_PARKING).concat(COLUMNS_ADDRESS);
	try {
		const listOfVisits = await getListOfVisits(fullMode);
		if (listOfVisits.length === 0) {
			const row = document.createElement("tr");
			addToRow(row, "Aucun stationnement dans votre historique pour le moment.", false);
			table.appendChild(row);
			return;
		}
		addHeader(table, columns);
		for (const visit of listOfVisits) {
			addElementToHistory(table, visit, columns);
		}
	} catch (err) {
		console.error(err);
	}
}

async function createFullTable() {
	if (isFullMode !== true) {
		isFullMode = true;
		await createTable(true);
	}
}

async function createTableByParking() {
	if (isFullMode !== false) {
		isFullMode = false;
		await createTable(false);
	}
}
