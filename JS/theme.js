/*
	Light / dark theme switch.
	The theme is already applied by head.php (from the session); this file only switches it.
*/

function currentTheme() {
	return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
	document.documentElement.dataset.theme = theme;
	const button = document.getElementById('themeToggle');
	if (button) {
		const dark = theme === 'dark';
		button.setAttribute('aria-pressed', String(dark));
		button.setAttribute('aria-label', dark ? 'Activer le mode clair' : 'Activer le mode sombre');
		button.innerHTML = dark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
	}
	// Charts read their colors from the theme variables
	if (typeof switchUserGraphsTheme === 'function') switchUserGraphsTheme(theme);
	if (typeof switchPredictGraphTheme === 'function') switchPredictGraphTheme(theme);
	if (typeof switchMapTheme === 'function') switchMapTheme(theme);
}

async function toggleTheme() {
	const theme = currentTheme() === 'dark' ? 'light' : 'dark';
	applyTheme(theme);
	try {
		await fetch('./PHP/theme.php', { method: 'POST', body: new URLSearchParams({ action: 'set', value: theme }) });
	} catch (err) {
		console.error(err);
	}
}

/*
	Read a color of the theme (used by the charts)
*/
function themeColor(name) {
	return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

document.addEventListener('DOMContentLoaded', () => {
	const button = document.getElementById('themeToggle');
	if (button) {
		button.addEventListener('click', toggleTheme);
		applyTheme(currentTheme());
	}

	// Account menu: open/close, and close it when clicking elsewhere or pressing Escape
	const menuButton = document.getElementById('user_logo');
	const menu = document.getElementById('subMenu');
	if (menuButton && menu) {
		menuButton.addEventListener('click', (event) => {
			event.stopPropagation();
			const open = menu.classList.toggle('open-menu');
			menuButton.setAttribute('aria-expanded', String(open));
		});
		document.addEventListener('click', (event) => {
			if (!menu.contains(event.target)) {
				menu.classList.remove('open-menu');
				menuButton.setAttribute('aria-expanded', 'false');
			}
		});
		document.addEventListener('keydown', (event) => {
			if (event.key === 'Escape') {
				menu.classList.remove('open-menu');
				menuButton.setAttribute('aria-expanded', 'false');
			}
		});
	}

	// Toasts: close button, and success messages close by themselves
	const closeToast = (toast) => {
		toast.classList.add('is-leaving');
		setTimeout(() => toast.remove(), 300);
	};
	document.querySelectorAll('.toast').forEach((toast) => {
		const close = toast.querySelector('[data-toast-close]');
		if (close) close.addEventListener('click', () => closeToast(toast));
		if (toast.hasAttribute('data-autoclose')) setTimeout(() => closeToast(toast), 5000);
	});
});

/*
	Show a toast from JavaScript (type: success, error or info)
*/
/*
	Notification in the top corner. type: info, success, warning, error or loading (spinner, stays until updated).
	options: id (a toast with the same id is updated instead of added), detail (second line),
	duration (ms, 0 = stays), action ({ label, onClick }).
	Returns { update(text, type, options), close() }.
*/
const TOAST_ICONS = {
	success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info',
	warning: 'fa-triangle-exclamation', loading: 'fa-spinner fa-spin-pulse'
};

function showToast(text, type = 'info', options = {}) {
	let box = document.querySelector('.toasts');
	if (!box) {
		box = document.createElement('div');
		box.className = 'toasts';
		box.setAttribute('aria-live', 'polite');
		document.body.appendChild(box);
	}
	let toast = options.id ? box.querySelector('.toast[data-toast-id="' + CSS.escape(options.id) + '"]:not(.is-leaving)') : null;
	if (!toast) {
		toast = document.createElement('div');
		toast.innerHTML = '<i aria-hidden="true"></i><span></span><button type="button" class="icon-btn" aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>';
		if (options.id) toast.dataset.toastId = options.id;
		toast.querySelector('button').addEventListener('click', () => close());
		box.appendChild(toast);
	}
	let timer = null;
	const close = () => {
		clearTimeout(toast._timer);
		toast.classList.add('is-leaving');
		setTimeout(() => toast.remove(), 300);
	};
	const render = (newText, newType = 'info', newOptions = {}) => {
		toast.className = 'toast toast--' + newType;
		toast.setAttribute('role', newType === 'error' ? 'alert' : 'status');
		toast.firstElementChild.className = 'fa-solid ' + (TOAST_ICONS[newType] || TOAST_ICONS.info);
		const span = toast.querySelector('span');
		span.textContent = newText;
		if (newOptions.detail) {
			const small = document.createElement('small');
			small.textContent = newOptions.detail;
			span.appendChild(small);
		}
		if (newOptions.action) {
			const action = document.createElement('button');
			action.type = 'button';
			action.className = 'toast__action';
			action.textContent = newOptions.action.label;
			action.addEventListener('click', () => { newOptions.action.onClick(); close(); });
			span.appendChild(action);
		}
		clearTimeout(toast._timer);
		const duration = newOptions.duration ?? (newType === 'loading' ? 0 : newType === 'error' ? 8000 : 4500);
		if (duration > 0) toast._timer = setTimeout(close, duration);
	};
	render(text, type, options);
	return { update: render, close };
}

/* Footer: back to the top of the page */
document.addEventListener('DOMContentLoaded', () => {
	const top = document.getElementById('backToTop');
	if (top) top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
});

/* Any button with data-dialog-close closes its <dialog>; a click on the backdrop too */
document.addEventListener('click', (event) => {
	const opener = event.target.closest('[data-dialog-open]');
	if (opener) {
		const target = document.getElementById(opener.dataset.dialogOpen);
		if (target) target.showModal();
		return;
	}
	const closer = event.target.closest('[data-dialog-close]');
	if (closer) {
		const dialog = closer.closest('dialog');
		if (dialog) dialog.close();
		return;
	}
	if (event.target instanceof HTMLDialogElement && event.target.classList.contains('dialog')) {
		event.target.close();
	}
});
