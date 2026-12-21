// Maximal number of routes you want to process
const NUMBER_ROUTES = 2;

let map, buttonPos, buttonSearchParam;

// Initialization of the map in the window
window.initMap = initMap;

// Global variable for easier access through the application
let prevInfoWindow = null;
let _globalAllMarkers = [];
let _globalUserMarker = null;
let _selectedMarker = undefined;
let _selectedMarkerInfoWindow = undefined;
let _selectedMarkerAddress = "undefined";
let _globalDirectionsService = undefined;
let _globalDirectionsRenderer = [];
let _globalSelectedRoute = undefined;
let _globalDirectionsResult = undefined;

// Default value for the search with the API
let userLocation = {lat:null,lng:null};
let searchRadius = 1;
let nbMaxResults = 50;


/*
    Function that the position of user's marker
*/
const GEOLOCATION_OPTIONS = {
	enableHighAccuracy: false, // the network position is enough to find a parking, and much faster than GPS
	timeout: 10000,            // without a timeout the browser can wait forever
	maximumAge: 60000          // reuse a position less than one minute old
};

async function refreshUserLocation(){
	if (!navigator.geolocation) {
		setSearchMessage("La géolocalisation n'est pas disponible dans ce navigateur", true);
		return;
	}
	try {
		const pos = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, GEOLOCATION_OPTIONS));
		userLocation.lat = pos.coords.latitude;
		userLocation.lng = pos.coords.longitude;
	} catch (error) {
		console.error(error);
		const reasons = {1: "vous avez refusé l'accès à votre position", 2: "position introuvable", 3: "délai dépassé"};
		setSearchMessage("Position indisponible : " + (reasons[error.code] || error.message), true);
	}
}

/*
	Show a message above the map (search progress or error); an empty text hides it
*/
function setSearchMessage(text, isError = false){
	const msgBox = document.getElementById('searchMsgBox');
	if (!msgBox) {
		return;
	}
	msgBox.textContent = text;
	msgBox.classList.toggle('is-error', isError);
	msgBox.hidden = (text === "");
}

/*
    Delete old markers (parkings and address searched), create the new ones and recenter the map around one of them
*/
function onFetchAddMarkers(data, allMarkers, coordAddress, address){
	removeAllMarkers(_globalAllMarkers);
	_globalAllMarkers = [];
	if(data.length == 0){
		setSearchMessage("Aucun parking public trouvé dans cette zone. Essayez une distance plus grande dans les filtres.", true);
		return;
	}
	setSearchMessage(data.length + (data.length > 1 ? " parkings trouvés" : " parking trouvé"));
	setTimeout(() => setSearchMessage(""), 4000);

	if(coordAddress != null && address != null){
		allMarkers.push(placeMarkerAddress(coordAddress, address));
	}
	placeMarkers(allMarkers, data);

	// Show every parking found on the screen
	const bounds = new google.maps.LatLngBounds();
	data.forEach((parking) => bounds.extend(parking.pos));
	if (coordAddress != null) {
		bounds.extend(coordAddress);
	}
	map.fitBounds(bounds, 60);
	if (map.getZoom() > 17) {
		map.setZoom(17);
	}
}

/*
    Run a parking search and show the result (or the error) on the map
*/
async function runParkingSearch(searchPos, areaParams, coordAddress, address){
	try {
		const data = await getParkingsData(searchPos, userLocation, areaParams, searchRadius, nbMaxResults);
		onFetchAddMarkers(data, [], coordAddress, address);
	} catch(err) {
		console.error(err);
		setSearchMessage("Les parkings n'ont pas pu être récupérés (" + err.message + "). Le service OpenStreetMap est peut-être surchargé, réessayez dans un instant.", true);
	}
}

/*
    Research parkings near the user's location
*/
async function searchNearUser(){
	setSearchMessage("Récupération de votre position...");
	await refreshUserLocation();
	if(userLocation.lat == null || userLocation.lng == null){
		return; // the reason is already shown by refreshUserLocation()
	}
	_globalUserMarker = placeUserMarker();
	await runParkingSearch(userLocation, "", null, null);
}

/*
    Research parkings using the user's filters
*/
async function getSearchFilters() {
	const selectElement = document.getElementById("selectSearchParams");
	const areaName = selectElement.value;
	const newNbMaxResults = Number(document.getElementById("nbMaxSlider").value);
	const newSearchRadius = Number(document.getElementById("distanceSlider").value);

	if(Number.isFinite(newNbMaxResults) && newNbMaxResults >= 1){
		nbMaxResults = newNbMaxResults;
	}
	if(Number.isFinite(newSearchRadius) && newSearchRadius >= 0.5){
		searchRadius = newSearchRadius;
	}

	if(areaName == "null" || areaName == ""){
		// No area selected: apply the new radius and maximum around the user
		await searchNearUser();
		return;
	}

	// The user's position is only used for the distances: don't wait for it
	refreshUserLocation().then(() => { _globalUserMarker = placeUserMarker(); });
	setSearchMessage("Recherche des parkings de « " + areaName + " »...");
	// ["ref:INSEE"] keeps only French administrative areas (there are other "Paris" in the world)
	await runParkingSearch(userLocation, 'area[name="' + areaName.replace(/"/g, '') + '"]["ref:INSEE"];', null, null);
}


/*
    Get the coordinates using an address provided by the user
*/
async function getCoordFromAddress(address){
	const url = 'https://nominatim.openstreetmap.org/search?countrycodes=fr&limit=1&format=json&q=' + encodeURIComponent(address);
	const response = await fetch(url);
	const out = await response.json();
	if(out.length == 0){
		throw new Error("Adresse non trouvée");
	}
	return {lat: parseFloat(out[0].lat), lng: parseFloat(out[0].lon)};
}


/*
    Research parkings around the coordinates of the address provided by the user
*/
async function getParkingsNearAddress(address){
	if(address == ""){
		return;
	}
	// The user's position is only used for the distances and the routes: don't wait for it
	refreshUserLocation().then(() => { _globalUserMarker = placeUserMarker(); });

	setSearchMessage("Recherche de l'adresse...");
	let coord;
	try {
		coord = await getCoordFromAddress(address);
	} catch(err) {
		setSearchMessage("Adresse introuvable en France : « " + address + " »", true);
		document.getElementById("search-address-text").classList.add("is-invalid");
		return;
	}
	await runParkingSearch(coord, "", coord, address);
}

/*
    Initialization of the map with the parameters, the events and the buttons
*/
function initMap() {
	map = new google.maps.Map(document.getElementById("map"), {
		center: {
			lat: 48,
			lng: 2
		},
		zoom: 8,
		mapTypeId: google.maps.MapTypeId.ROADMAP,
		mapTypeControlOptions : {
			style:google.maps.MapTypeControlStyle.DROPDOWN_MENU,
		},
	});
	map.addListener('click', () => {
        if(_globalAllMarkers != undefined || _globalAllMarkers.length != 0){
            for (let i = 0; i < _globalAllMarkers.length; i++) {
                if(_globalAllMarkers[i].getMap() == null && _globalAllMarkers[i] != _selectedMarker){
                    _globalAllMarkers[i].setMap(map);
                    removeInstructions();
                    hideInstructions();
                }
            }
        }
        if(_selectedMarkerInfoWindow != undefined){
            _selectedMarkerInfoWindow.close();
        }

        if (_globalDirectionsRenderer.length != 0 || _globalDirectionsRenderer != []) {
            for (let i = 0; i < _globalDirectionsRenderer.length; i++) {
                _globalDirectionsRenderer[i].setMap(null);                
            }
        }
    });
    const directionsService = new google.maps.DirectionsService();
    _globalDirectionsService = directionsService;
    
    const bottomRightDiv = document.createElement("div");
	const topCenterDiv = document.createElement("div");
    const locationButton = createMapButton(addLocationToMap, "Localisez-moi", "Recentrer la carte sur votre position", "fa-location-crosshairs");
	const searchNearPosButton = createMapButton(searchNearUser, "Parkings autour de moi", "Chercher les parkings autour de votre position", "fa-square-parking");

    bottomRightDiv.appendChild(locationButton);
    topCenterDiv.appendChild(searchNearPosButton);

    map.controls[google.maps.ControlPosition.RIGHT_BOTTOM].push(bottomRightDiv);
    map.controls[google.maps.ControlPosition.TOP_CENTER].push(topCenterDiv);

    // Address typed in the header search bar: search it now that the map exists
    if (window.pendingAddressSearch) {
        getParkingsNearAddress(window.pendingAddressSearch);
    }
}


/*
    Close the previous information window and open another information window
*/
function openInfoWindow(infoWindow, prevInfoWindow, marker, map){
	if(prevInfoWindow != null){
		prevInfoWindow.close();
        removeInstructions();
        hideInstructions();
	}
	infoWindow.open({
		anchor: marker,
		map,
	});
}

/*
    Place every parkings found on the map using markers
*/
function placeMarkers(allMarkers, data) {
    // Disable any direction renderer existing
    if (_globalDirectionsRenderer.length != 0 || _globalDirectionsRenderer != []) {
        for (let i = 0; i < _globalDirectionsRenderer.length; i++) {
            _globalDirectionsRenderer[i].setMap(null);                
        }
    }

    // Looping through the data received from the request
	data.forEach((parking) => {
		let distance = parking.distance;
		if(distance<0){
			distance = "";
		}else{
			distance = distance.toFixed(0).toString() + " m";
		}
		if (parking.pos.lat != undefined && parking.pos.lng != undefined) {
            // create a new marker for each parking
			const marker = new google.maps.Marker({
				position: {
					lat: parking.pos.lat,
					lng: parking.pos.lng
				},
				map,
				title: distance,
			});
            // create an information window for each parking
			var infoWindow = new google.maps.InfoWindow({
				content: "",
				ariaLabel: distance,
			});
			marker.setMap(map);

            // when the marker is clicked, show the address found in the information window
			marker.addListener("click", async function(){
				// The address is fetched once per parking and kept with it
				if(parking.addressHtml == undefined){
					try{
						parking.address = await getAddressFromPos(parking.pos);
						// Name (if known) + address, escaped because they come from external APIs
						parking.addressHtml = (parking.name ? "<b>" + escapeHtml(parking.name) + "</b><br>" : "") + escapeHtml(parking.address.formatted);
					} catch(err){
						console.error("Data could not be fetched from the geocoding API", err);
						parking.addressHtml = (parking.name ? "<b>" + escapeHtml(parking.name) + "</b><br>" : "") + "Adresse inconnue";
					}
				}
				_selectedMarkerAddress = parking.addressHtml;

				openInfoWindow(infoWindow, prevInfoWindow, marker, map);
				prevInfoWindow = infoWindow;
                
                // add button to interact with the history of parking visited 
                if(_globalUserMarker == null){
                    infoWindow.setContent(_selectedMarkerAddress+ '<br>' + '<span class="invalid-box">Position requise pour l\'itinéraire</span> <br> <a href="addToHistory.php" class="map-button">Ajouter</a>');
                } else{
                    // add another button to join the parking from user's location
                    infoWindow.setContent(_selectedMarkerAddress + '<br>' + '<button type="button" class="map-button" onClick="goTo('+ _globalUserMarker.getPosition().lat() +','+ _globalUserMarker.getPosition().lng() +','+ marker.getPosition().lat() +','+marker.getPosition().lng()+');">Itinéraire</button> <br> <a href="addToHistory.php" class="map-button">Ajouter</a>');
				}

                _selectedMarkerInfoWindow = infoWindow;

				setCurrentParkingInSession(parking);
				displaySelectedParking(parking);
			});
            
            marker.addListener("click", () => {
                _selectedMarker = marker;
                displayMarker(allMarkers, infoWindow, prevInfoWindow, marker, map);
            });

            infoWindow.addListener('closeclick', ()=>{
                _selectedMarker = undefined;
                displayMarker(allMarkers, infoWindow, prevInfoWindow, marker, map);
            });

            // add the markers to an array of markers to keep a trace of it
			allMarkers.push(marker);
            _globalAllMarkers = allMarkers;
		}
	});
}

/*
    Display every markers on the map
*/
function displayMarker(allMarkers, infoWindow, prevInfoWindow, marker, map){
    for (let i = 0; i < allMarkers.length; i++) {
        if(allMarkers[i].getPosition() != marker.getPosition()){
            if(allMarkers[i].getMap() == null){
                allMarkers[i].setMap(map);
                infoWindow.close();
                removeInstructions();
                hideInstructions();
            }else{
                openInfoWindow(infoWindow, prevInfoWindow, marker, map);
                allMarkers[i].setMap(null);
            }
        }
    }
    if(_globalDirectionsRenderer.length != 0 || _globalDirectionsRenderer != undefined){
        _globalDirectionsRenderer.forEach((renderer) =>{
            if(renderer.getMap() == map){
                renderer.setMap(null);
            }
        });
    }
}

/*
    Function that process the duration of the travel and show the route on the map
*/
function goTo (latOrigin, lngOrigin, latDestination, lngDestination) {
    const origin = new google.maps.LatLng(latOrigin, lngOrigin);
    const destination = new google.maps.LatLng(latDestination, lngDestination);
    calculateAndDisplayRoute(_globalDirectionsService, origin, destination);
};


/*
    Remove all markers from the map and in the data
*/
function removeAllMarkers(allMarkers) {
	allMarkers.forEach((marker) => {
		marker.setMap(null);
	});

    allMarkers = [];
}

/*
    Place a marker on the user's location
*/
function placeUserMarker(){
	if(_globalUserMarker != null){
		_globalUserMarker.setMap(null);
	}
	let icon = {
		path: "M13 4.069V2h-2v2.069A8.01 8.01 0 0 0 4.069 11H2v2h2.069A8.008 8.008 0 0 0 11 19.931V22h2v-2.069A8.007 8.007 0 0 0 19.931 13H22v-2h-2.069A8.008 8.008 0 0 0 13 4.069zM12 18c-3.309 0-6-2.691-6-6s2.691-6 6-6 6 2.691 6 6-2.691 6-6 6z",
		fillColor: "blue",
		fillOpacity: 1.0,
		strokeWeight: 0,
		rotation: 0,
		scale: 2,
		anchor: new google.maps.Point(12,12),
	};
    return placeMarker(userLocation, icon, "Ma position actuelle", null);
}

/*
    Place a marker(a blue flag) on the address desired
*/
function placeMarkerAddress(coordAddress, address){
	let icon = {
		path: "M 0 0 V 15 H 0.5 V 0 H 0 M 0.5 1 L 10 4 L 0.5 8",
		fillColor: "blue",
		fillOpacity: 1.0,
		strokeWeight: 0,
		rotation: 0,
		scale: 3,
		anchor: new google.maps.Point(12,12),
	};

	return placeMarker(coordAddress, icon, "Addresse recherchée", address);
}

/*
    General function to place a marker at a position desired
*/
function placeMarker(posMarker, icon, title, description){
	if(posMarker.lat == null || posMarker.lng == null){
		return null;
	}
	const marker = new google.maps.Marker({
        position: posMarker,
		icon:icon,
		title: title,
    });

	if(description != null){
		var infoWindow = new google.maps.InfoWindow({
			content: description,
		});
		marker.addListener("click", async function(){
			openInfoWindow(infoWindow, prevInfoWindow, marker, map);
			prevInfoWindow = infoWindow;
		});
	}

	marker.setMap(map);
    return marker;
}

/*
    Function used by a button on the map to locate the user's position and center the map on it
*/
function addLocationToMap(){
	refreshUserLocation().then(() =>{
		if(userLocation.lat != null && userLocation.lng != null){
			map.setCenter(new google.maps.LatLng(userLocation.lat, userLocation.lng));
			map.setZoom(15);
			_globalUserMarker = placeUserMarker();
		}
	});
}

/* 
    General function to create button with 
*/
function createMapButton(action, textContent, title, icon) {
    // Styled by .map-control in app.css (same notched style as the other buttons)
    const controlButton = document.createElement("button");
    controlButton.className = "btn btn--solid map-control";
    controlButton.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i> ';
    controlButton.append(textContent);
    controlButton.title = title;
    controlButton.type = "button";
    controlButton.addEventListener("click", action);
    return controlButton;
}

/*
    Find multiple routes and show them on the map
*/
function calculateAndDisplayRoute(directionsService, origin, destination/*, allMarkers, map*/) {
    let color;
    removeAllDirectionsRenderer();
    removeInstructions();

    // using google direction service to find multiple routes with parameters
    directionsService
      .route({
        origin: origin,
        destination: destination,
        travelMode: google.maps.TravelMode.DRIVING,
        provideRouteAlternatives: true,
        language: "fr-FR",
      })
      .then((result) => {
        for(let i = 0; i < result.routes.length && i < 2; i++){
            // colors to differentiate between the routes
            if(i%2==0){
                color = '#00458E';
            }else{
                color = '#ED1C24';
            }
            // create a new direction renderer of each route found
            let directionsRenderer = new google.maps.DirectionsRenderer({markerOptions:{visible:false}, polylineOptions:{strokeColor: color, strokeWeight: 10}});
            directionsRenderer.setMap(map);
            directionsRenderer.setDirections(result);
            directionsRenderer.setRouteIndex(i);

            // global array to keep a trace of every renderer to be used in the application
            _globalDirectionsRenderer.push(directionsRenderer);
            _globalDirectionsResult = result;
        }

        routesSelectionButton(result);

        /*
        document.getElementById("warnings-panel").innerHTML =
          "<b>" + result.routes[0].warnings + "</b>";
        */
        //showSteps(result, allMarkers, map);
      })
      .catch((e) => {
        setSearchMessage("L'itinéraire n'a pas pu être calculé (" + e.message + ")", true);
      });
}

/*
    Create selection button to select a route to follow
*/
function routesSelectionButton(directionResult){
    let text = '<br><div style="margin-top:0%; margin-bottom:0%">';

    for (let i = 0; i < directionResult.routes.length && i < 2; i++) {
        let route = directionResult.routes[i];
        let legs = route.legs[0];

        let j = 1;
        if(i%2==0){
            color = '#00458E';
        }else{
            color = '#ED1C24';
        }
        j = j + i;  
        text = text + '<div style="margin-top:5%"><label><mark style="color: white; background-color:'+color+'; margin-right: 3%;">'+'Trajet'+ j + " : </mark></label>" + legs.duration.text + '<button style="margin-left:5%;" onClick="selectedRoute('+i+');">Sélectionner</button></div>';
    }
    text += '</div><br> <a href="addToHistory.php" class="map-button">Ajouter</a>';
    _selectedMarkerInfoWindow.setContent(_selectedMarkerAddress + text);
}

/*
    Hide every other routes except the selected one
*/
function selectedRoute(index){
    for (let i = 0; i < _globalDirectionsRenderer.length; i++) {
        _globalDirectionsRenderer[i].setMap(map);
    }
    _globalSelectedRoute = _globalDirectionsRenderer[index];
    for (let i = 0; i < _globalDirectionsRenderer.length; i++) {
        if(_globalDirectionsRenderer[i] != _globalSelectedRoute){
            _globalDirectionsRenderer[i].setMap(null);
        }
    }
    stepsSelectedRoute(index);
}

function stepsSelectedRoute(routeIndex){
    let tableInstructionDuration = [];

    let route = _globalDirectionsResult.routes[routeIndex];
    for (let i = 0; i < route.legs[0].steps.length; i++) {
        let instruction = route.legs[0].steps[i].instructions;
        let distance =  route.legs[0].steps[i].distance.text;
        tableInstructionDuration.push({instruction, distance});
    }
    showInstructions();
    removeInstructions();
    displayRouteInstructions(tableInstructionDuration);
}

function showSteps(directionResult, allMarkers, map) {
    const myRoute = directionResult.routes[0].legs[0];

    for (let i = 0; i < myRoute.steps.length; i++) {
      /*
        const marker = (allMarkers[i] =
        allMarkers[i] || new google.maps.Marker());
  
      marker.setMap(map);
      marker.setPosition(myRoute.steps[i].start_location);
      attachInstructionText(
        marker,
        myRoute.steps[i].instructions,
        map
      );
      */
  }
}

/*
    Remove every directions renderer of the map and in the data
*/
function removeAllDirectionsRenderer(){
    // (pop() inside the loop used to skip half of the routes)
    _globalDirectionsRenderer.forEach((renderer) => renderer.setMap(null));
    _globalDirectionsRenderer = [];
}