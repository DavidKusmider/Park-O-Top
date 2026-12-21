/*
	Adds the CSRF token of the session (meta tag set by head.php) to every POST, PUT, PATCH
	or DELETE request sent with fetch() to this site. The server refuses them without it.
*/
(() => {
	const meta = document.querySelector('meta[name="csrf-token"]');
	const token = meta ? meta.content : '';
	const nativeFetch = window.fetch.bind(window);
	window.fetch = (input, init = {}) => {
		const request = input instanceof Request ? input : null;
		const method = String(init.method || (request ? request.method : 'GET')).toUpperCase();
		const url = new URL(request ? request.url : String(input), window.location.href);
		if (token && !['GET', 'HEAD', 'OPTIONS'].includes(method) && url.origin === window.location.origin) {
			const headers = new Headers(init.headers || (request ? request.headers : undefined));
			headers.set('X-CSRF-Token', token);
			init = { ...init, headers };
		}
		return nativeFetch(input, init);
	};
})();
