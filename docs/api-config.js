window.BLOODCONNECT_API_BASE_URL = 'https://wtproject-production.up.railway.app';

(function () {
    const apiBase = (window.BLOODCONNECT_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const originalFetch = window.fetch.bind(window);

    window.fetch = function (input, options) {
        if (typeof input === 'string' && input.startsWith('/api/')) {
            if (!apiBase && window.location.hostname.endsWith('github.io')) {
                return Promise.reject(new Error('Set the Railway service URL in docs/api-config.js before using this GitHub Pages site.'));
            }
            input = apiBase + input;
        }
        return originalFetch(input, options);
    };
})();