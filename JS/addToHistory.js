/*
	Add the selected parking visit to the history of the logged in user.
	The server creates the address and the parking if needed (PHP/addVisit.php).
*/

/*
	Show an error message (or clear it with an empty text)
*/
function showInfo(text, isError = true) {
	const infoBox = document.getElementById('infoBox');
	infoBox.className = text === "" ? "" : (isError ? "alert alert--error" : "alert alert--success");
	infoBox.textContent = text;
}

/*
	Read the position of the selected parking from the session
*/
async function getCurrentParkingFromSession() {
	const response = await fetch("./PHP/getCurrentParkingSession.php");
	if (!response.ok) {
		throw new Error("Aucun parking sélectionné, choisissez d'abord un parking sur la carte");
	}
	return response.json();
}

/*
	Send the form to the server
*/
async function addToHistory() {
	const button = document.getElementById('btnAddToHistory');
	showInfo("");

	const expenses = document.getElementById('expenses').value;
	if (expenses === "" || Number(expenses) < 0) {
		showInfo("Le montant dépensé doit être un nombre positif");
		return;
	}

	button.disabled = true;
	try {
		const parking = await getCurrentParkingFromSession();
		const body = new FormData(document.getElementById('addToHistoryForm'));
		body.append('lat', parking.pos.lat);
		body.append('lng', parking.pos.lng);

		const response = await fetch("./PHP/addVisit.php", { method: "POST", body: body });
		const result = await response.json();

		if (response.status === 401) {
			window.location.href = "registerLogin.php?message=" + encodeURIComponent("Veuillez vous connecter");
			return;
		}
		if (!response.ok) {
			// One message per invalid field, or a general error
			const messages = result.errors ? Object.values(result.errors) : [result.error || "Une erreur est survenue"];
			showInfo(messages.join(" · "));
			return;
		}

		const popup = document.getElementById("popupAddToHistory");
		popup.classList.add("open-popupAddToHistory");
		const closeButton = document.getElementById("btnClosePopup");
		closeButton.onclick = () => {
			popup.classList.remove("open-popupAddToHistory");
		};
		closeButton.focus();
	} catch (err) {
		console.error(err);
		showInfo(err.message || "Une erreur est survenue, l'opération n'a pas été enregistrée");
	} finally {
		button.disabled = false;
	}
}

document.addEventListener("DOMContentLoaded", () => {
	const form = document.getElementById("addToHistoryForm");
	if (form) form.addEventListener("submit", (event) => { event.preventDefault(); addToHistory(); });
});
