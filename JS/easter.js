/*
	A few hidden surprises (nothing here changes the user's data).
	- Konami code (↑ ↑ ↓ ↓ ← → ← → B A): rally mode.
	- 5 quick clicks on the logo: the logo spins and a car crosses the header.
	- Some words in the parking search (see easterSearch).
	- A message for curious developers in the console.
	- At night, the home page greets night owls.
*/
(() => {
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const toast = (text, type = 'info') => { if (typeof showToast === 'function') showToast(text, type); };

	/* A car that drives across an element (or the whole screen) */
	function driveCar(container, options = {}) {
		if (reduceMotion) return;
		const car = document.createElement('span');
		car.className = 'egg-car' + (options.reverse ? ' egg-car--reverse' : '');
		car.innerHTML = '<i class="fa-solid ' + (options.icon || 'fa-car-side') + '" aria-hidden="true"></i>';
		car.style.top = options.top || '50%';
		car.style.animationDuration = (options.duration || 1.6) + 's';
		car.style.color = options.color || 'var(--brand)';
		container.appendChild(car);
		car.addEventListener('animationend', () => car.remove());
	}

	/* ---------- Konami code: rally mode ---------- */
	const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
	let position = 0;
	document.addEventListener('keydown', (event) => {
		const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
		position = key === KONAMI[position] ? position + 1 : (key === KONAMI[0] ? 1 : 0);
		if (position === KONAMI.length) {
			position = 0;
			toggleRally();
		}
	});

	function toggleRally() {
		const on = document.documentElement.classList.toggle('rally');
		if (!on) {
			toast('Fin du rallye. Retour au code de la route.', 'info');
			return;
		}
		toast('Mode rallye activé ! Les places sont à vous… en respectant les limitations.', 'success');
		const colors = ['#e10a0a', '#1f6feb', '#0f8a55', '#b36b00', '#6e4ce0'];
		const icons = ['fa-car-side', 'fa-truck-pickup', 'fa-van-shuttle', 'fa-motorcycle', 'fa-car-side'];
		for (let i = 0; i < 5; i++) {
			setTimeout(() => driveCar(document.body, {
				top: (15 + i * 16) + '%',
				duration: 1.4 + Math.random(),
				reverse: i % 2 === 1,
				color: colors[i],
				icon: icons[i]
			}), i * 220);
		}
	}

	/* ---------- Logo: 5 quick clicks ---------- */
	document.addEventListener('DOMContentLoaded', () => {
		const brand = document.querySelector('.site-header .brand');
		if (!brand) return;
		let clicks = 0;
		let timer = null;
		brand.addEventListener('click', (event) => {
			// Keyboard, middle click or modifier keys: normal link
			if (event.detail === 0 || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
			event.preventDefault();
			clicks++;
			clearTimeout(timer);
			if (clicks >= 5) {
				clicks = 0;
				brand.classList.remove('is-spinning');
				void brand.offsetWidth; // restart the animation
				brand.classList.add('is-spinning');
				driveCar(document.querySelector('.site-header'), { top: '50%', duration: 2.2 });
				toast('Vroum ! Vous avez trouvé la place secrète du logo.', 'success');
				return;
			}
			// A single click still opens the home page
			timer = setTimeout(() => {
				if (clicks === 1) window.location.href = brand.href;
				clicks = 0;
			}, 320);
		});
	});

	/* ---------- Words in the parking search ---------- */
	const SEARCH_EGGS = [
		{ words: ['delorean', '88 mph', '88mph', 'doc brown', '1.21 gigowatts'], text: 'Nom de Zeus ! Là où on va, on n\'a pas besoin… de parking.', effect: 'flux' },
		{ words: ['batcave', 'batmobile'], text: 'Cette adresse n\'existe pas sur OpenStreetMap. Elle est bien gardée.', effect: 'bat' },
		{ words: ['42'], text: 'La réponse à la grande question sur la vie, l\'univers… mais pas sur le stationnement.', effect: '' },
		{ words: ['place libre', 'place gratuite en centre ville', 'place gratuite au centre-ville'], text: 'Une place libre et gratuite en centre-ville ? Même nous, on y croit à peine.', effect: 'unicorn' }
	];

	window.easterSearch = (value) => {
		const text = String(value || '').trim().toLowerCase();
		const egg = SEARCH_EGGS.find((item) => item.words.includes(text));
		if (!egg) return false;
		toast(egg.text, 'info');
		const map = document.querySelector('.explore__map') || document.body;
		if (egg.effect === 'flux') {
			document.documentElement.classList.add('egg-flux');
			setTimeout(() => document.documentElement.classList.remove('egg-flux'), 1600);
			driveCar(map, { top: '40%', duration: 0.9, icon: 'fa-car-side', color: '#9aa3ae' });
		} else if (egg.effect === 'bat') {
			driveCar(map, { top: '30%', duration: 1.8, icon: 'fa-car-side', color: '#111' });
		} else if (egg.effect === 'unicorn') {
			driveCar(map, { top: '45%', duration: 2.4, icon: 'fa-horse', color: '#6e4ce0' });
		}
		return true;
	};

	/* ---------- Night owls on the home page ---------- */
	document.addEventListener('DOMContentLoaded', () => {
		const hour = new Date().getHours();
		const empty = document.getElementById('resultsEmpty');
		if (!empty || hour >= 5) return;
		empty.querySelector('strong').textContent = 'Encore debout ?';
		empty.querySelector('p').textContent = 'À cette heure-ci, les places ne manquent pas. Cherchez une adresse ou utilisez votre position, on s\'occupe du reste.';
		empty.querySelector('i').className = 'fa-solid fa-moon';
	});

	/* ---------- Console ---------- */
	console.log(
		'%cPARK\'O TOP%c\nVous lisez le code ? Vous êtes des nôtres.\nIndice : ↑ ↑ ↓ ↓ ← → ← → B A',
		'font: 700 22px system-ui; color: #fff; background: #e10a0a; padding: 4px 10px; border-radius: 6px;',
		'font: 14px system-ui; color: inherit;'
	);
})();
