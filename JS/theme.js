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
function showToast(text, type = 'info') {
	let box = document.querySelector('.toasts');
	if (!box) {
		box = document.createElement('div');
		box.className = 'toasts';
		document.body.appendChild(box);
	}
	const icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', info: 'fa-circle-info' };
	const toast = document.createElement('div');
	toast.className = 'toast toast--' + type;
	toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
	toast.innerHTML = '<i class="fa-solid ' + (icons[type] || icons.info) + '" aria-hidden="true"></i><span></span><button type="button" class="icon-btn" aria-label="Fermer"><i class="fa-solid fa-xmark"></i></button>';
	toast.querySelector('span').textContent = text;
	const close = () => { toast.classList.add('is-leaving'); setTimeout(() => toast.remove(), 300); };
	toast.querySelector('button').addEventListener('click', close);
	box.appendChild(toast);
	setTimeout(close, type === 'error' ? 8000 : 4000);
}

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
