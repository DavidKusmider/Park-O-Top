async function getDataProfile(startDate, endDate, dataProfile) {
    let url = "./PHP/queryMysqliReadOnly.php?start="+encodeURIComponent(startDate)+"&end="+encodeURIComponent(endDate)+"&data="+encodeURIComponent(dataProfile);
    return fetch(url).then(function(response) {
        if(response.status >= 200 && response.status < 300) {
            return response.text();
        }
        throw new Error(response.statusText);
    })
    .then(function(response) {
        if(response == ""){
            
        } else {
            return response;
        }
    }).catch((err)=>{
        console.error(err);
    });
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

function searchData(startDate, endDate) {
    let expenses = document.getElementById('expensesProfileTable');
    let favorite = document.getElementById('favoriteParkingProfileTable');
    let visited = document.getElementById('visitedProfileTable');   
    
    getDataProfile(startDate, endDate, 'expensesProfile').then((response)=> {
        expenses.textContent = (response ? Number(response).toFixed(2) : "0.00") + " €";
    }).catch((err)=>{
        console.error(err);
    });
    getDataProfile(startDate, endDate, 'visitedProfile').then((response)=> {
        visited.textContent = response ? response : "0";
    }).catch((err)=>{
        console.error(err);
    });
    getDataProfile(startDate, endDate, 'favoriteProfile').then((response)=> {
        favorite.textContent = response ? response : "Aucun parking favori";
    }).catch((err)=>{
        console.error(err);
    });
}

/*
    Default period: from the first allowed date to today, so the totals show on page load
*/
function initDates() {
    const start = document.getElementById("Start_date");
    const end = document.getElementById("End_date");
    const today = new Date();
    if (start.value === "") {
        start.value = "2010-01-01";
    }
    if (end.value === "") {
        end.value = dateToString(today.getFullYear(), today.getMonth() + 1, today.getDate());
    }
    end.max = dateToString(today.getFullYear() + 1, 12, 31);
    refreshDate();
}

function refreshDate() {
    const Start_input_Date = document.getElementById("Start_date");
    const End_input_Date = document.getElementById("End_date");
    const selected_Start_Date = new Date(Start_input_Date.value);
    const selected_End_Date = new Date(End_input_Date.value);
    const errorMessage = document.getElementById('date_error_message');
    
    if(isNaN(selected_Start_Date) || isNaN(selected_End_Date)) {
        return;
    }

    let startDate = dateToString(selected_Start_Date.getFullYear(), selected_Start_Date.getMonth()+1, selected_Start_Date.getDate());
    let endDate = dateToString(selected_End_Date.getFullYear(), selected_End_Date.getMonth()+1, selected_End_Date.getDate());

    const date_Limit = new Date(2010, 0, 1);

    if (selected_End_Date < selected_Start_Date) {
        errorMessage.style.display = 'block';
        return;
    } else if (selected_Start_Date < date_Limit) {
        errorMessage.style.display = 'block';
        return;
    } else {
        errorMessage.style.display = 'none';
    }

    // It's valid
    searchData(startDate, endDate);
    updatePeriodChips();
}

/*
    Quick periods: last 30 days, this year, everything
*/
function setPeriod(period) {
    const today = new Date();
    const end = dateToString(today.getFullYear(), today.getMonth() + 1, today.getDate());
    let start = "2010-01-01";
    if (period === "month") {
        const d = new Date(today.getTime() - 30 * 24 * 3600 * 1000);
        start = dateToString(d.getFullYear(), d.getMonth() + 1, d.getDate());
    } else if (period === "year") {
        start = dateToString(today.getFullYear(), 1, 1);
    }
    document.getElementById("Start_date").value = start;
    document.getElementById("End_date").value = end;
    refreshDate();
}

/* Highlight the chip of the current period (none if the dates were typed) */
function updatePeriodChips() {
    const start = document.getElementById("Start_date").value;
    const end = document.getElementById("End_date").value;
    const today = new Date();
    const todayString = dateToString(today.getFullYear(), today.getMonth() + 1, today.getDate());
    const monthAgo = new Date(today.getTime() - 30 * 24 * 3600 * 1000);
    const periods = {
        month: dateToString(monthAgo.getFullYear(), monthAgo.getMonth() + 1, monthAgo.getDate()),
        year: dateToString(today.getFullYear(), 1, 1),
        all: "2010-01-01"
    };
    document.querySelectorAll("[data-period]").forEach((chip) => {
        chip.setAttribute("aria-pressed", String(end === todayString && start === periods[chip.dataset.period]));
    });
}

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-period]").forEach((chip) => {
        chip.addEventListener("click", () => setPeriod(chip.dataset.period));
    });
});
/* ===================== Monthly budget ===================== */

const euro = (value) => Number(value).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

async function loadBudget() {
	const card = document.getElementById("budgetCard");
	if (!card) return;
	try {
		const response = await fetch("./PHP/queryMysqliReadOnly.php?data=budget");
		if (!response.ok) throw new Error(response.statusText);
		showBudget(await response.json());
	} catch (err) {
		console.error(err);
		document.getElementById("budgetSpent").textContent = "—";
	}
}

function showBudget({ budget, spent }) {
	const gauge = document.getElementById("budgetGauge");
	const hint = document.getElementById("budgetHint");
	document.getElementById("budgetSpent").textContent = euro(spent);
	document.querySelector("#budgetEdit span").textContent = budget === null ? "Définir un budget" : "Modifier";
	document.getElementById("budgetInput").value = budget === null ? "" : budget;
	document.getElementById("budgetRemove").hidden = budget === null;
	if (budget === null) {
		document.getElementById("budgetOf").textContent = "dépensés ce mois-ci";
		gauge.hidden = true;
		hint.textContent = "Fixez un budget mensuel pour suivre vos dépenses de stationnement.";
		return;
	}
	const ratio = spent / budget;
	document.getElementById("budgetOf").textContent = "sur " + euro(budget);
	gauge.hidden = false;
	gauge.classList.toggle("is-mid", ratio >= 0.75 && ratio < 1);
	gauge.classList.toggle("is-low", ratio >= 1);
	requestAnimationFrame(() => { gauge.firstElementChild.style.width = Math.min(100, Math.round(ratio * 100)) + "%"; });
	hint.textContent = ratio >= 1
		? "Budget dépassé de " + euro(spent - budget) + "."
		: "Il vous reste " + euro(budget - spent) + " ce mois-ci (" + Math.round(ratio * 100) + " % utilisé).";
}

async function saveBudget(value) {
	const body = new URLSearchParams({ action: "budget", ajax: "1", budget: value });
	const response = await fetch("./PHP/account.php", { method: "POST", body });
	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		showToast(data.error || "Budget non enregistré.", "error");
		return;
	}
	showToast(data.message, "success");
	document.getElementById("budgetForm").hidden = true;
	loadBudget();
}

document.addEventListener("DOMContentLoaded", () => {
	const form = document.getElementById("budgetForm");
	if (!form) return;
	document.getElementById("budgetEdit").addEventListener("click", () => {
		form.hidden = !form.hidden;
		if (!form.hidden) document.getElementById("budgetInput").focus();
	});
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		saveBudget(document.getElementById("budgetInput").value);
	});
	document.getElementById("budgetRemove").addEventListener("click", () => saveBudget(""));
	loadBudget();
});

/* Period fields of history.php */
window.addEventListener("load", () => {
    if (!document.getElementById("Start_date")) return;
    initDates();
    document.getElementById("Start_date").addEventListener("input", refreshDate);
    document.getElementById("End_date").addEventListener("input", refreshDate);
});
