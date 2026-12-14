export async function ensureSwInstalledAndRun(callback) {
    const controller = navigator.serviceWorker.controller;
    // In VS Code web/serve from client, there is a SW on /preview/sw.js that kind of
    // extends/reuses this SW (for transpiling). This is because 2 SWs are not possible.
    // Hence detect /preview/sw.js, and if so don't try to register another SW.
    // A more advanced detection/handshake may be done. For the moment I don't see it necessary.
    // Using messaging. This would ask the installed
    // SW something, and based on the answer we'd say "aha, so you are the SW guy in preview".
    if (controller && new URL(controller.scriptURL).pathname === '/preview/sw.js') {
        return await callback();
    }

    // updateViaCache "none": the update check also bypasses the HTTP cache for the imports of sw.js (e.g. serviceWorker.js);
    // by default only sw.js does => a change in the lib could be seen late (e.g. http-server w/o -c-1: max-age 1h)
    await navigator.serviceWorker.register('./sw.js', { type: 'module', updateViaCache: 'none' });
    if (controller) {
        // Stale SW: this page is served by an old version. The browser installs the new one (if any) in the background;
        // it takes over (skipWaiting + claim, see serviceWorker.js) => reload, so that everything comes from the new one.
        // Not on the 1st install: handled below
        navigator.serviceWorker.addEventListener('controllerchange', () => {
            console.log("serviceWorkerBoot: new SW version => reload");
            window.location.reload();
        }, { once: true });
    }
    if (!navigator.serviceWorker.controller) {
        // First load: SW just installed but not yet controlling; reload so it intercepts.
        await navigator.serviceWorker.ready;
        window.location.reload();
    } else {
        return await callback();
    }
}

/**
 * `ensureSwInstalledAndRun()` + the vendor bundle built in the browser and cached (see `src/esbuildWasm/vendorBundleCache.ts`).
 * This file is JS (it runs before the SW can transpile); the TS module is imported only once the SW controls the page.
 * @param {import("../esbuildWasm/vendorBundleCache.ts").BootWithVendorBundleOptions} options
 *   e.g. `{ packageJsonUrl: "./package.json", app: () => import("./App.tsx"), esbuildOptions: { sourcemap: true } }`; URLs relative to the page.
 *   In a workspace (dev): `nodeModules: "../../node_modules/"` => the deps from node_modules, not the CDN; see packageJsonTree.ts
 */
export async function ensureSwInstalledAndDepsBundledAndRun(options) {
    return await ensureSwInstalledAndRun(async () => {
        const { bootWithVendorBundle } = await import("../esbuildWasm/vendorBundleCache.ts");
        await bootWithVendorBundle(options);
    });
}
