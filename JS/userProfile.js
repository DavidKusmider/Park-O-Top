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