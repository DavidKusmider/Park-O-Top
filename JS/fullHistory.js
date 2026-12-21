let isFullMode = null;
let visits = [];        // rows of the current table (same order)
let editedVisit = null; // visit open in the edit dialog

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
function addElementToHistory(table, parking, columns, fullMode) {
	const newRow = document.createElement("tr");
	newRow.dataset.id = parking.idVisite || '';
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
	if (fullMode) {
		const cell = document.createElement("td");
		cell.className = "row-actions";
		const place = placeLabel(parking);
		cell.innerHTML =
			'<button type="button" class="icon-btn" data-edit aria-label="Modifier la visite"><i class="fa-solid fa-pen"></i></button>'
			+ '<button type="button" class="icon-btn icon-btn--danger" data-delete aria-label="Supprimer la visite"><i class="fa-solid fa-trash"></i></button>';
		cell.querySelector('[data-edit]').title = 'Modifier';
		cell.querySelector('[data-delete]').title = 'Supprimer';
		cell.querySelector('[data-edit]').addEventListener("click", () => openEditVisit(parking, place));
		cell.querySelector('[data-delete]').addEventListener("click", () => deleteVisit(parking, place, newRow));
		newRow.appendChild(cell);
	}
	table.appendChild(newRow);
}

function addHeader(table, columns, fullMode) {
	const newRow = document.createElement("tr");
	newRow.id = "headerTable";
	for (const [, title] of columns) {
		addToRow(newRow, title, true);
	}
	if (fullMode) {
		addToRow(newRow, "Actions", true);
	}
	table.appendChild(newRow);
}

async function createTable(fullMode) {
	const table = document.getElementById('tableFullHistory');
	table.replaceChildren();
	const columns = (fullMode ? COLUMNS_FULL : COLUMNS_BY_PARKING).concat(COLUMNS_ADDRESS);
	try {
		const listOfVisits = await getListOfVisits(fullMode);
		document.getElementById("tableEmpty").hidden = listOfVisits.length > 0;
		if (listOfVisits.length === 0) {
			updateCount(0, 0);
			return;
		}
		visits = listOfVisits;
		addHeader(table, columns, fullMode);
		for (const visit of listOfVisits) {
			addElementToHistory(table, visit, columns, fullMode);
		}
		filterTable();
	} catch (err) {
		console.error(err);
	}
}

function setViewButtons(fullMode) {
	document.getElementById("viewFull").setAttribute("aria-pressed", String(fullMode));
	document.getElementById("viewByParking").setAttribute("aria-pressed", String(!fullMode));
}

/*
	Keep only the rows that contain the text typed in the filter
*/
function filterTable() {
	const text = document.getElementById("tableFilter").value.trim().toLowerCase();
	const rows = document.querySelectorAll("#tableFullHistory tr:not(#headerTable)");
	let shown = 0;
	rows.forEach((row) => {
		const match = text === "" || row.textContent.toLowerCase().includes(text);
		row.hidden = !match;
		if (match) shown++;
	});
	updateCount(shown, rows.length);
}

function updateCount(shown, total) {
	const label = (n) => n + (n > 1 ? " lignes" : " ligne");
	document.getElementById("tableCount").textContent = shown === total ? label(total) : shown + " / " + label(total);
}

async function createFullTable() {
	setViewButtons(true);
	if (isFullMode !== true) {
		isFullMode = true;
		await createTable(true);
	}
}

async function createTableByParking() {
	setViewButtons(false);
	if (isFullMode !== false) {
		isFullMode = false;
		await createTable(false);
	}
}

/* ===================== Edit and delete a visit ===================== */

function placeLabel(visit) {
	const address = [visit.houseNumber, visit.street, visit.city].filter(Boolean).join(" ");
	return visit.name || address || "Parking inconnu";
}

async function postVisit(body) {
	const response = await fetch("./PHP/visit.php", { method: "POST", body: new URLSearchParams(body) });
	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		throw new Error(data.error || Object.values(data.errors || {}).join(", ") || response.statusText);
	}
	return data;
}

function openEditVisit(visit, place) {
	editedVisit = visit;
	document.getElementById("editVisitPlace").textContent = place;
	document.getElementById("editVisitDate").value = visit.dateVisited;
	document.getElementById("editVisitDate").max = new Date().toISOString().slice(0, 10);
	document.getElementById("editVisitExpenses").value = Number(visit.expenses).toFixed(2);
	document.getElementById("editVisitError").textContent = "";
	document.getElementById("editVisitDialog").showModal();
}

async function saveEditedVisit(event) {
	event.preventDefault();
	const error = document.getElementById("editVisitError");
	error.textContent = "";
	try {
		await postVisit({
			action: "update",
			id: editedVisit.idVisite,
			date: document.getElementById("editVisitDate").value,
			expenses: document.getElementById("editVisitExpenses").value
		});
		document.getElementById("editVisitDialog").close();
		showToast("Visite modifiée.", "success");
		isFullMode = null;
		await createFullTable();
	} catch (err) {
		error.textContent = err.message;
	}
}

async function deleteVisit(visit, place, row) {
	const date = new Date(visit.dateVisited + "T00:00:00").toLocaleDateString("fr-FR");
	if (!confirm("Supprimer la visite du " + date + " (" + place + ") ?")) {
		return;
	}
	try {
		await postVisit({ action: "delete", id: visit.idVisite });
		row.remove();
		visits = visits.filter((v) => v !== visit);
		document.getElementById("tableEmpty").hidden = visits.length > 0;
		if (visits.length === 0) document.getElementById("tableFullHistory").replaceChildren();
		filterTable();
		showToast("Visite supprimée.", "success");
	} catch (err) {
		showToast("Suppression impossible : " + err.message, "error");
	}
}

window.addEventListener("DOMContentLoaded", () => {
	document.getElementById("viewFull").addEventListener("click", createFullTable);
	document.getElementById("viewByParking").addEventListener("click", createTableByParking);
	document.getElementById("tableFilter").addEventListener("input", filterTable);
	const form = document.getElementById("editVisitForm");
	if (!form) return;
	form.addEventListener("submit", saveEditedVisit);
});
