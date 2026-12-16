window.BLOODCONNECT_API_BASE_URL = '';

(function () {
    const apiBase = (window.BLOODCONNECT_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const originalFetch = window.fetch.bind(window);

    window.fetch = function (input, options) {
        if (typeof input === 'string' && input.startsWith('/api/')) {
            if (!apiBase && window.location.hostname.endsWith('github.io')) {
                return Promise.reject(new Error('Deploy the API service and set its URL in docs/api-config.js before using this GitHub Pages site.'));
            }
            input = apiBase + input;
        }
        return originalFetch(input, options);
    };
})();
