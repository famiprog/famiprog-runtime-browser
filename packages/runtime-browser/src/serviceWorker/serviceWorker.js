import init, { parse, transform } from 'https://esm.sh/@swc/wasm-web';
import { interceptModdable } from './formatModdable.js';
import { keepSourceSuffix } from './keepSource.js';

// Initialize SWC WASM once; all intercept calls await this promise.
const swcReady = init();

// The vendor bundle built in the browser is kept in this cache, and served under a virtual dir w/ this name (nothing on disk).
// Must match src/esbuildWasm/vendorBundleCache.ts.
export const VENDOR_CACHE_NAME = 'vendor-bundle-browser';
export const VENDOR_DIR = 'vendor-bundle-browser';

/**
 * The SWC lib, already initialized; see https://swc.rs/docs/usage/wasm
 * @typedef {{ parse: typeof parse; transform: typeof transform }} Swc
 */

/**
 * @callback InterceptCallback
 * @param {Request} request  the original request; usually the 1st step is `await fetch(request)`
 * @param {URL} url  of the request, parsed; includes `?format=...` (and other params, if any)
 * @param {Swc} swc
 * @returns {Response | Promise<Response>}  what the page receives. If it throws: the `fetch()` of the page fails (network error)
 */

/** @type {Map<string, InterceptCallback>} */
const customFormats = new Map();

/**
 * The requests w/ `?format=<format>` are answered by `interceptCallback`, instead of the default processing. For any file
 * extension, but only for our origin (for other sites, e.g. a CDN, `format` may have another meaning).
 *
 * To be called in `sw.js`, before `run()`; not later / async: the browser stops and restarts the SW when it wants, and
 * runs again only the top level code of `sw.js`.
 *
 * @param {string} format  e.g. `"moddable"`, for `some.ts?format=moddable`. If already registered (including by this lib): replaced
 * @param {InterceptCallback} interceptCallback
 * @example
 * addCustomInterceptionForFormat('upper', async (request, url, swc) => {
 *     const response = await fetch(request);
 *     return response.ok ? new Response((await response.text()).toUpperCase()) : response;
 * });
 * run();
 */
export function addCustomInterceptionForFormat(format, interceptCallback) {
    customFormats.set(format, interceptCallback);
}

addCustomInterceptionForFormat('moddable', interceptModdable);

export function run() {
    // A new version (the browser detected a change in sw.js or its imports) takes over at once. W/o this, it would wait
    // until all the tabs that use the old one are closed (a reload is not enough) => the old version would keep serving.
    // Then the pages reload (see serviceWorkerBoot.js, "controllerchange").
    self.addEventListener('install', () => self.skipWaiting());
    self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
    self.addEventListener('fetch', handleFetch);
}

function handleFetch(event) {
    const url = new URL(event.request.url);
    const customFormat = url.origin === self.location.origin && customFormats.get(url.searchParams.get('format'));
    if (url.origin === self.location.origin && url.pathname.includes(`/${VENDOR_DIR}/`)) {
        event.respondWith(respondFromVendorCache(event.request, url));
    } else if (customFormat) {
        event.respondWith(interceptCustomFormat(event.request, url, customFormat));
    } else if (shouldIntercept(url.pathname)) {
        event.respondWith(interceptTs(event.request, url));
    }
}

async function respondFromVendorCache(request, url) {
    const cache = await caches.open(VENDOR_CACHE_NAME);
    return await cache.match(request, { ignoreSearch: true })
        ?? new Response(`Not in cache "${VENDOR_CACHE_NAME}": ${url.pathname}`, { status: 404 });
}

/**
 * @param {string} pathname 
 */
export function shouldIntercept(pathname) {
    return pathname.endsWith('.ts') || pathname.endsWith('.tsx');
}

async function interceptTs(request, url) {
    const response = await fetch(request);
    // E.g. 404 => the server's error page (HTML) => don't transpile it (=> a confusing "Syntax Error" on "<!DOCTYPE html>"); pass it through
    if (!response.ok) return response;
    const original = await response.text();
    return new Response(await transpile(url.pathname, original, url.href), {
        headers: { 'Content-Type': 'application/javascript' }
    });
}

/** @param {InterceptCallback} interceptCallback */
async function interceptCustomFormat(request, url, interceptCallback) {
    await swcReady;
    return await interceptCallback(request, url, { parse, transform });
}

/**
 * @param {string} pathname 
 * @param {string} original 
 * @param {string} [url]  of the original file; for "@keepSource" (see keepSource.js)
 * @returns {Promise<string>}
 */
export async function transpile(pathname, original, url = pathname) {
    await swcReady;

    const filename = pathname.split('/').pop();
    const isTsx = filename.endsWith('.tsx');

    const { code } = await transform(original, {
        jsc: {
            parser: { syntax: 'typescript', tsx: isTsx },
            transform: { react: { runtime: 'automatic', importSource: 'react' } },
            target: 'es2020'
        },
        module: { type: 'es6' }
    });

    const modifiedContent = `// ...\n` + code + await keepSourceSuffix(original, url, parse, isTsx);

    const modified =
        `console.groupCollapsed("Serving file ${filename}");\n` +
        `console.log(${JSON.stringify(modifiedContent)});\n` +
        `console.groupEnd();\n` +
        modifiedContent;

    return modified;
}
