// CLASSIC script (not a module): <script src=".../vendorImportMap.js"></script>, in the page BEFORE any module script.
//
// Why: the vendor bundle is built at runtime (src/esbuildWasm/vendorBundleCache.ts), so its import map is known only then.
// But an import map can be added only before the 1st module load (Firefox; Chrome 133+ is more permissive); and Firefox
// allows only ONE import map per page. Hence:
// - `bootWithVendorBundle()` stores the import map in localStorage (and reloads, if it differs from the one in the page);
// - this script inserts it, synchronously, merged w/ the page's own entries, given as <script type="importmap-extra">
//   (ignored by the browser; place them before this script) => one import map.
//
// Attribute: data-dir = the vendor bundle dir, relative to the page; default "./vendor-bundle-browser/". Must match `bootWithVendorBundle()`.
(() => {
    /** Must match src/esbuildWasm/vendorBundleCache.ts */
    const STORAGE_PREFIX = "vendor-bundle-importmap:";

    const script = document.currentScript;
    const dirUrl = new URL(script.dataset.dir ?? "./vendor-bundle-browser/", location.href).href;
    let stored;
    try {
        stored = JSON.parse(localStorage.getItem(STORAGE_PREFIX + dirUrl) ?? "null");
    } catch (e) {
        console.warn("vendorImportMap.js: invalid stored import map; ignored", e);
    }
    const imports = { ...stored?.importMap?.imports };
    for (const extra of document.querySelectorAll('script[type="importmap-extra"]')) {
        Object.assign(imports, JSON.parse(extra.textContent).imports);
    }
    const importMap = Object.assign(document.createElement("script"), { type: "importmap", textContent: JSON.stringify({ imports }) });
    script.after(importMap);
    // For `bootWithVendorBundle()`: which bundle the import map is for
    window.__vendorImportMap = { dirUrl, key: stored?.key };
})();
