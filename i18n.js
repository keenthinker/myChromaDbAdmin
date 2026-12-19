import Polyglot from 'node-polyglot';
import en from './locales/en.json' with { type: 'json' };
import de from './locales/de.json' with { type: 'json' };

export const SUPPORTED_LOCALES = ['en', 'de'];
export const DEFAULT_LOCALE = 'en';

const catalogs = { en, de };

// Deep-merge the fallback catalog under the active one, so a key that is
// not translated yet falls back to English instead of showing the raw key.
function mergePhrases(fallback, phrases) {
    const merged = { ...fallback };
    for (const [key, value] of Object.entries(phrases)) {
        merged[key] = (value && typeof value === 'object' && merged[key])
            ? mergePhrases(merged[key], value)
            : value;
    }
    return merged;
}

const polyglots = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [
    locale,
    new Polyglot({
        locale,
        phrases: mergePhrases(catalogs[DEFAULT_LOCALE], catalogs[locale]),
    }),
]));

export function normalizeLocale(value) {
    if (!value) return null;
    const base = String(value).toLowerCase().split('-')[0];
    return SUPPORTED_LOCALES.includes(base) ? base : null;
}

function localeFromCookie(req) {
    const header = req.headers.cookie || '';
    for (const part of header.split(';')) {
        const [name, ...rest] = part.trim().split('=');
        if (name === 'lang') return normalizeLocale(decodeURIComponent(rest.join('=')));
    }
    return null;
}

function localeFromAcceptLanguage(req) {
    const header = req.headers['accept-language'] || '';
    for (const part of header.split(',')) {
        const locale = normalizeLocale(part.split(';')[0].trim());
        if (locale) return locale;
    }
    return null;
}

// Resolution order: explicit choice in the session, then the lang cookie,
// then the browser's Accept-Language, then English.
export function i18nMiddleware(req, res, next) {
    const locale = normalizeLocale(req.session?.locale)
        || localeFromCookie(req)
        || localeFromAcceptLanguage(req)
        || DEFAULT_LOCALE;

    const polyglot = polyglots[locale];
    req.locale = locale;
    req.t = (key, options) => polyglot.t(key, options);

    res.locals.locale = locale;
    res.locals.locales = SUPPORTED_LOCALES;
    res.locals.t = req.t;
    // Phrases for the client side (Alpine), escaped for safe embedding in HTML.
    res.locals.phrasesJson = JSON.stringify(polyglot.phrases).replace(/</g, '\\u003c');

    next();
}

// POST /language { locale } - stores the choice in session + cookie and
// redirects back to the page the user came from.
export function languageHandler(req, res) {
    const locale = normalizeLocale(req.body?.locale);
    if (locale) {
        if (req.session) req.session.locale = locale;
        res.cookie('lang', locale, {
            maxAge: 1000 * 60 * 60 * 24 * 365,
            httpOnly: true,
            sameSite: 'strict',
        });
    }
    let target = '/';
    try {
        const referer = new URL(req.headers.referer || '', 'http://localhost');
        target = referer.pathname + referer.search;
    } catch { /* keep default */ }
    res.redirect(target);
}
