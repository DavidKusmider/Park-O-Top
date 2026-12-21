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
});
