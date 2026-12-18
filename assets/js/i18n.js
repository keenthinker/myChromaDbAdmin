// Client-side i18n: the server embeds the active locale's phrases as
// window.__i18n (see views), Polyglot comes from the CDN script tag.
// Provides window.t(key, options) for plain JS and the $t magic for Alpine.
(function () {
    const data = window.__i18n || { locale: 'en', phrases: {} };

    if (typeof Polyglot === 'undefined') {
        // CDN failed to load: degrade to showing keys instead of breaking Alpine.
        console.error('Polyglot failed to load; translations unavailable.');
        window.t = (key) => key;
    } else {
        const polyglot = new Polyglot({ locale: data.locale, phrases: data.phrases });
        window.t = (key, options) => polyglot.t(key, options);
    }

    document.addEventListener('alpine:init', () => {
        Alpine.magic('t', () => window.t);
    });
})();
