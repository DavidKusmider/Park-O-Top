/*
	Records the demo video of Park'O Top and takes the documentation screenshots.

	Usage (the site must be running, e.g. with docker compose up):
		npm install playwright        # once, in this folder or globally
		npx playwright install chromium
		node tools/demo/record-demo.js http://localhost:8000

	Output: tools/demo/out/video/*.webm and docs/screenshots/*.jpg.
	Then make the MP4 and the GIF with the ffmpeg commands in docs/13-testing.md.

	The demo uses the demo account (demo@parkotop.fr / Demo1234!) and searches around Châtelet, Paris.
	Import the Île-de-France data first (docker compose --profile tools run --rm osm-import) so the search is instant.
*/
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(__dirname, 'out');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const SIZE = { width: 1280, height: 800 };
const PLACE = { latitude: 48.8566, longitude: 2.3522 }; // the browser position: Hôtel de Ville, Paris

/* A visible cursor: Playwright videos don't show the mouse */
const CURSOR = `
	window.addEventListener('DOMContentLoaded', () => {
		const dot = document.createElement('div');
		dot.id = 'demo-cursor';
		dot.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;'
			+ 'background:rgba(225,10,10,.35);border:2px solid #e10a0a;pointer-events:none;transition:transform .15s;';
		document.body.appendChild(dot);
		document.addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
		document.addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)'; }, true);
		document.addEventListener('mouseup', () => { dot.style.transform = ''; }, true);
	});`;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* Move the mouse to an element like a person would, then click it */
async function point(page, selector, { click = true, pause = 450 } = {}) {
	const target = page.locator(selector).first();
	await target.scrollIntoViewIfNeeded();
	const box = await target.boundingBox();
	if (!box) throw new Error('not visible: ' + selector);
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
	await wait(pause);
	if (click) await target.click();
}

async function typeSlowly(page, selector, text) {
	await point(page, selector);
	await page.locator(selector).fill('');
	await page.locator(selector).pressSequentially(text, { delay: 90 });
}

async function shot(page, name, options = {}) {
	if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
	await page.screenshot({ path: path.join(SHOTS, name + '.jpg'), type: 'jpeg', quality: 82, ...options });
}

async function scrollPanel(page, top) {
	await page.evaluate((y) => document.getElementById('panelBody').scrollTo({ top: y, behavior: 'smooth' }), top);
	await wait(900);
}

/* The demo itself: one normal visit */
async function demo(page, base, { screenshots }) {
	await page.goto(base + '/index.php');
	await wait(1800);

	// 1. Search an address: results sorted from the address, with a notification
	await typeSlowly(page, '#search-address-text', 'Châtelet, Paris');
	await wait(300);
	await page.keyboard.press('Enter');
	await page.waitForFunction(() => document.getElementById('resultsSub').textContent.includes('adresse'), null, { timeout: 30000 });
	await wait(2200);
	if (screenshots) await shot(page, 'search');

	// 2. Filters
	await point(page, '#filtersBox summary');
	await wait(900);
	await point(page, '[data-filter="type"] [data-value="underground"]');
	await wait(1300);
	if (screenshots) await shot(page, 'filters');
	await point(page, '#filtersReset');
	await wait(700);
	await point(page, '#filtersBox summary');
	await wait(800);

	// 3. Parking details: photo, badges, hourly occupancy, OpenStreetMap facts
	// The parking with the most details (photo, type, operator…), else the nearest one
	const rich = page.locator('#resultsList .result', { hasText: 'Notre-Dame' });
	await point(page, (await rich.count()) ? '#resultsList .result:has-text("Notre-Dame")' : '#resultsList .result >> nth=0');
	await page.waitForFunction(() => !document.getElementById('occupancyBox').hidden, null, { timeout: 20000 }).catch(() => {});
	await wait(1600);
	if (screenshots) await shot(page, 'details');
	await scrollPanel(page, 520);
	await wait(1200);
	if (screenshots) await shot(page, 'occupancy');
	await scrollPanel(page, 0);

	// 4. Route: car + walk to the address, steps on the map
	await point(page, '#routeButton');
	await page.waitForSelector('#routeBox:not([hidden])', { timeout: 20000 });
	await wait(2000);
	if (screenshots) await shot(page, 'route');
	await point(page, '#stepsList li:nth-child(2) button');
	await wait(1500);
	await point(page, '#routesList .route:nth-child(2)');
	await wait(1300);

	// 5. Dark mode
	await point(page, '#themeToggle');
	await wait(1800);
	if (screenshots) await shot(page, 'dark');
	await point(page, '#themeToggle');
	await wait(1000);

	// 6. Account: log in, history and statistics
	await page.goto(base + '/registerLogin.php');
	await wait(800);
	if (screenshots) await shot(page, 'login');
	await typeSlowly(page, '#loginEmail', 'demo@parkotop.fr');
	await typeSlowly(page, '#loginPasswd', 'Demo1234!');
	await point(page, '#loginPasswd >> xpath=ancestor::form//button[@type="submit"]');
	await page.waitForLoadState('networkidle');
	await wait(1200);
	await page.goto(base + '/history.php');
	await wait(1800);
	if (screenshots) await shot(page, 'history');
	await page.goto(base + '/userGraphs.php');
	await wait(800);
	await page.fill('#yearGraph', '2023');
	await point(page, '#refreshDate');
	await wait(3000);
	if (screenshots) await shot(page, 'statistics');
	await page.mouse.wheel(0, 700);
	await wait(1800);
	if (screenshots) await shot(page, 'statistics-details');

	// 7. The team
	await page.goto(base + '/aboutUs.php');
	await wait(1000);
	await page.locator('.team-grid').evaluate((grid) => grid.scrollIntoView({ behavior: 'smooth', block: 'center' }));
	await wait(1400);
	if (screenshots) await shot(page, 'team');
	await point(page, '#member-2 [data-flip]');
	await wait(1800);
}

/* Phone screenshots */
async function mobile(browser, base, setupContext) {
	const context = await browser.newContext({ ...devices['iPhone 13'], locale: 'fr-FR', geolocation: PLACE, permissions: ['geolocation'] });
	if (setupContext) await setupContext(context);
	const page = await context.newPage();
	await page.goto(base + '/index.php');
	await page.fill('#search-address-text', 'Châtelet, Paris');
	await page.press('#search-address-text', 'Enter');
	await page.waitForFunction(() => document.getElementById('resultsSub').textContent.includes('adresse'), null, { timeout: 30000 });
	await wait(1500);
	await shot(page, 'mobile-results');
	await page.locator('#resultsList .result').first().click();
	await wait(2500);
	await shot(page, 'mobile-details');
	await context.close();
}

async function record(base, { setupContext } = {}) {
	const browser = await chromium.launch();
	// Video pass (no screenshots, so the timing stays natural)
	const videoDir = path.join(OUT, 'video');
	fs.rmSync(videoDir, { recursive: true, force: true });
	const context = await browser.newContext({
		viewport: SIZE, locale: 'fr-FR', colorScheme: 'light', geolocation: PLACE, permissions: ['geolocation'],
		recordVideo: { dir: videoDir, size: SIZE }
	});
	if (setupContext) await setupContext(context);
	await context.addInitScript(CURSOR);
	const page = await context.newPage();
	await demo(page, base, { screenshots: false });
	await wait(800);
	await context.close();
	const video = fs.readdirSync(videoDir).find((f) => f.endsWith('.webm'));
	fs.renameSync(path.join(videoDir, video), path.join(videoDir, 'demo.webm'));

	// Screenshot pass, sharper (2x)
	const shotsContext = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 2, locale: 'fr-FR', geolocation: PLACE, permissions: ['geolocation'] });
	if (setupContext) await setupContext(shotsContext);
	await demo(await shotsContext.newPage(), base, { screenshots: true });
	await shotsContext.close();
	await mobile(browser, base, setupContext);
	await browser.close();
	console.log('Video: ' + path.join(videoDir, 'demo.webm'));
	console.log('Screenshots: ' + SHOTS);
}

module.exports = { record };

if (require.main === module) {
	record(process.argv[2] || 'http://localhost:8000').catch((err) => { console.error(err); process.exit(1); });
}
