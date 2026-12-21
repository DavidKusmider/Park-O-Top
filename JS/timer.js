/*
	Parking timer: counts down the paid parking time and reminds the user
	10 minutes before the end and at the end (toast, notification, vibration).
	Loaded on every page; the timer is kept in localStorage so it survives page changes.
*/
(() => {
	const KEY = 'parkotop.timer';
	const WARN_BEFORE = 10 * 60 * 1000; // 10 minutes
	let tick = null;

	const read = () => {
		try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
	};
	const write = (timer) => {
		if (timer) localStorage.setItem(KEY, JSON.stringify(timer));
		else localStorage.removeItem(KEY);
	};

	function format(ms) {
		const total = Math.max(0, Math.round(ms / 1000));
		const h = Math.floor(total / 3600);
		const m = Math.floor((total % 3600) / 60);
		const s = total % 60;
		const pad = (n) => String(n).padStart(2, '0');
		return (h > 0 ? h + ':' + pad(m) : m) + ':' + pad(s);
	}

	function duration(minutes) {
		if (minutes < 60) return minutes + ' min';
		const rest = minutes % 60;
		return Math.floor(minutes / 60) + ' h' + (rest ? ' ' + String(rest).padStart(2, '0') : '');
	}

	function remind(text, urgent) {
		if (typeof showToast === 'function') showToast(text, urgent ? 'error' : 'info');
		if ('vibrate' in navigator) navigator.vibrate(urgent ? [300, 150, 300, 150, 300] : [200]);
		if ('Notification' in window && Notification.permission === 'granted') {
			try {
				new Notification("Park'O Top", { body: text, icon: './assets/img/logo3.png', tag: 'parkotop-timer' });
			} catch (e) { /* some mobile browsers only allow notifications from a service worker */ }
		}
	}

	/* Floating chip with the countdown */
	function chip() {
		let element = document.getElementById('timerChip');
		if (element) return element;
		element = document.createElement('div');
		element.id = 'timerChip';
		element.className = 'timer-chip';
		element.setAttribute('role', 'timer');
		element.innerHTML =
			'<i class="fa-solid fa-stopwatch" aria-hidden="true"></i>'
			+ '<span class="timer-chip__text"><small></small><strong aria-live="off"></strong></span>'
			+ '<button type="button" class="icon-btn" data-timer-add aria-label="Ajouter 15 minutes" title="+15 min">+15</button>'
			+ '<button type="button" class="icon-btn" data-timer-stop aria-label="Arrêter le minuteur" title="Arrêter"><i class="fa-solid fa-xmark"></i></button>';
		element.querySelector('[data-timer-add]').addEventListener('click', () => extend(15));
		element.querySelector('[data-timer-stop]').addEventListener('click', stop);
		document.body.appendChild(element);
		return element;
	}

	function render() {
		const timer = read();
		if (!timer) {
			const element = document.getElementById('timerChip');
			if (element) element.remove();
			clearInterval(tick);
			tick = null;
			return;
		}
		const left = timer.end - Date.now();
		const element = chip();
		element.querySelector('small').textContent = timer.label || 'Stationnement';
		element.querySelector('strong').textContent = left > 0 ? format(left) : 'Terminé';
		element.classList.toggle('is-warning', left <= WARN_BEFORE && left > 0);
		element.classList.toggle('is-over', left <= 0);

		if (left <= WARN_BEFORE && left > 0 && !timer.warned) {
			timer.warned = true;
			write(timer);
			remind('Plus que ' + Math.ceil(left / 60000) + ' min de stationnement. Pensez à votre ticket !', false);
		}
		if (left <= 0 && !timer.notified) {
			timer.notified = true;
			write(timer);
			remind('Votre temps de stationnement est terminé.', true);
		}
	}

	function run() {
		render();
		if (!tick && read()) tick = setInterval(render, 1000);
	}

	function start(minutes, label) {
		const now = Date.now();
		write({ start: now, end: now + minutes * 60000, label: label || '', warned: minutes * 60000 <= WARN_BEFORE, notified: false });
		if ('Notification' in window && Notification.permission === 'default') {
			Notification.requestPermission().catch(() => {});
		}
		run();
		if (typeof showToast === 'function') showToast('Minuteur lancé pour ' + duration(minutes) + '.', 'success');
	}

	function extend(minutes) {
		const timer = read();
		if (!timer) return;
		timer.end = Math.max(timer.end, Date.now()) + minutes * 60000;
		timer.notified = false;
		timer.warned = timer.end - Date.now() <= WARN_BEFORE;
		write(timer);
		render();
	}

	function stop() {
		write(null);
		render();
		if (typeof showToast === 'function') showToast('Minuteur arrêté.', 'info');
	}

	/* Dialog to choose the duration (built once) */
	function dialog() {
		let element = document.getElementById('timerDialog');
		if (element) return element;
		element = document.createElement('dialog');
		element.id = 'timerDialog';
		element.className = 'dialog';
		element.setAttribute('aria-labelledby', 'timerDialogTitle');
		element.innerHTML =
			'<form method="dialog" class="dialog__box">'
			+ '<h2 id="timerDialogTitle"><i class="fa-solid fa-stopwatch" aria-hidden="true"></i> Minuteur de stationnement</h2>'
			+ '<p class="muted">Rappel 10 min avant la fin, puis à la fin.</p>'
			+ '<div class="chips timer-durations" role="group" aria-label="Durée">'
			+ '<button type="button" class="chip" data-minutes="30">30 min</button>'
			+ '<button type="button" class="chip" data-minutes="60" aria-pressed="true">1 h</button>'
			+ '<button type="button" class="chip" data-minutes="120">2 h</button>'
			+ '<button type="button" class="chip" data-minutes="180">3 h</button>'
			+ '</div>'
			+ '<div class="field"><label for="timerCustom">Autre durée (minutes)</label>'
			+ '<input class="input" type="number" id="timerCustom" min="1" max="1440" step="1" placeholder="Ex. 45"></div>'
			+ '<div class="dialog__actions">'
			+ '<button type="button" class="btn btn--sm" style="--clr: var(--clr-neutral)" data-dialog-close>Annuler</button>'
			+ '<button type="submit" class="btn btn--sm btn--solid" style="--clr: var(--clr-amber)" id="timerStart"><i class="fa-solid fa-play" aria-hidden="true"></i> Lancer</button>'
			+ '</div></form>';
		let chosen = 60;
		element.querySelectorAll('[data-minutes]').forEach((button) => {
			button.setAttribute('aria-pressed', String(button.dataset.minutes === '60'));
			button.addEventListener('click', () => {
				chosen = Number(button.dataset.minutes);
				element.querySelector('#timerCustom').value = '';
				element.querySelectorAll('[data-minutes]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
			});
		});
		element.querySelector('form').addEventListener('submit', (event) => {
			event.preventDefault();
			const custom = parseInt(element.querySelector('#timerCustom').value, 10);
			const minutes = custom >= 1 && custom <= 1440 ? custom : chosen;
			element.close();
			start(minutes, element.dataset.label);
		});
		document.body.appendChild(element);
		return element;
	}

	window.openTimerDialog = (label) => {
		const element = dialog();
		element.dataset.label = label || '';
		element.showModal();
	};
	window.parkingTimer = { start, extend, stop, read };

	// Other tabs: follow the changes
	window.addEventListener('storage', (event) => { if (event.key === KEY) run(); });
	document.addEventListener('DOMContentLoaded', run);
})();
