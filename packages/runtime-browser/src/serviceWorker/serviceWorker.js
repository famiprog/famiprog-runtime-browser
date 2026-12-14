import init, { parse, transform } from 'https://esm.sh/@swc/wasm-web';
import { keepSourceSuffix } from './keepSource.js';

// Initialize SWC WASM once; all intercept calls await this promise.
const swcReady = init();

// The vendor bundle built in the browser is kept in this cache, and served under a virtual dir w/ this name (nothing on disk).
// Must match src/esbuildWasm/vendorBundleCache.ts.
export const VENDOR_CACHE_NAME = 'vendor-bundle-browser';
export const VENDOR_DIR = 'vendor-bundle-browser';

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
    if (url.origin === self.location.origin && url.pathname.includes(`/${VENDOR_DIR}/`)) {
        event.respondWith(respondFromVendorCache(event.request, url));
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
