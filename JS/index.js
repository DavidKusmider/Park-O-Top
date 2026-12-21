/*
	Initialize the forms in index.php (search filters)
*/

function initializeForms(){
	let arrondissements = document.getElementById("arrondissementsOptgroup");
	let departements = document.getElementById("departementsOptgroup");
	
	addOption(arrondissements, "Paris 1er Arrondissement", "Paris 1er Arrondissement");
	for(let i=2; i<=20; i++){
		let value = "Paris "+i+"e Arrondissement";
		addOption(arrondissements, value, value);
	}
	addOption(departements, "Paris", "75 Paris");
	addOption(departements, "Seine-et-Marne", "77 Seine-et-Marne");
	addOption(departements, "Yvelines", "78 Yvelines");
	addOption(departements, "Essonne", "91 Essonne");
	addOption(departements, "Hauts-de-Seine", "92 Hauts-de-Seine");
	addOption(departements, "Seine-Saint-Denis", "93 Seine-Saint-Denis");
	addOption(departements, "Val-de-Marne", "94 Val-de-Marne");
	addOption(departements, "Val-d'Oise", "95 Val-d'Oise");
}

/*
	Save the given parking into a session variable
*/

async function setCurrentParkingInSession(parking){
	const address = parking.address || {};
	const body = new URLSearchParams({
		lat: parking.pos.lat,
		lng: parking.pos.lng,
		name: parking.name || "",
		houseNumber: address.houseNumber || "",
		street: address.street || "",
		city: address.city || "",
		country: address.country || "",
		postalCode: address.postalCode || ""
	});
	await fetch("./PHP/setCurrentParkingSession.php", { method: "POST", body: body }).catch((err)=>{
		console.error(err);
	});
}

/*
	Mobile bottom sheet: normal, expanded or collapsed (the handle cycles through them)
*/

function setSheet(state){
	const panel = document.getElementById("sideBarContent");
	if(!panel){
		return;
	}
	panel.classList.toggle("is-expanded", state === "expanded");
	panel.classList.toggle("is-collapsed", state === "collapsed");
}

function toggleMenuVisibility(){
	const panel = document.getElementById("sideBarContent");
	if(panel.classList.contains("is-expanded")){
		setSheet("collapsed");
	} else if(panel.classList.contains("is-collapsed")){
		setSheet("");
	} else{
		setSheet("expanded");
	}
}
