// Vendor bundle built IN THE BROWSER (esbuild-wasm, libs crawled from a CDN), kept in the Cache API and served by the
// SW (src/serviceWorker/serviceWorker.js) under a virtual dir (nothing on disk), e.g. /demo/vendor-bundle-browser/react.js.
// Page side only; loaded after the SW is installed (it's TS => transpiled by the SW).
//
// Usage, in index.html (see demo/indexBundleInBrowserAndCache.html), via the JS entry point that installs the SW first:
//     <script src="<...>/src/esbuildWasm/vendorImportMap.js"></script>   <!-- classic; before any module; see there why -->
//     const { ensureSwInstalledAndDepsBundledAndRun } = await import("<...>/src/serviceWorker/serviceWorkerBoot.js");
//     await ensureSwInstalledAndDepsBundledAndRun({ packageJsonUrl: "./package.json", app: () => import("./App.tsx") });
import type * as Esbuild from "esbuild-wasm";
import { bundleVendor, DEFAULT_ESBUILD_OPTIONS } from "./bundleVendor.ts";
import { resolvePackageJsonTree } from "./packageJsonTree.ts";
import { assetsOf, CDNS, DEFAULT_CDN, importMapOf, specifiersOf, type CdnName, type VendorPackageJson } from "./vendorPackageJson.ts";

/** Must match src/serviceWorker/serviceWorker.js */
export const CACHE_NAME = "vendor-bundle-browser";
/** Must match src/serviceWorker/serviceWorker.js */
export const DIR = "vendor-bundle-browser";
/** Holds the key of the cached bundle; written last => an interrupted build is not taken as complete */
const META = "__meta.json";
/** Same as in package.json; esbuild.wasm must match the JS API */
const ESBUILD_VERSION = "0.28.2";

/** sessionStorage flag: we already reloaded once because of an old SW */
const SW_RELOAD = "vendor-bundle-sw-reload";
/** sessionStorage: the bundle key for which we already reloaded once, to apply its import map */
const IMPORT_MAP_RELOAD = "vendor-bundle-importmap-reload";
/** localStorage: + dirUrl => the import map, read by vendorImportMap.js. Must match it */
export const IMPORT_MAP_STORAGE_PREFIX = "vendor-bundle-importmap:";

export interface VendorBundleMeta {
    key: string;
    date: string;
    files: number;
    requests: number;
    seconds: number;
    duplicates: string[];
    overrides: string[];
}

export interface EnsureVendorBundleOptions {
    packageJson: VendorPackageJson;
    /** The virtual dir, e.g. new URL("./vendor-bundle-browser/", location.href); the SW serves it from the cache */
    dirUrl: URL;
    cdn?: CdnName;
    /** See `bundleVendor()`. Part of the cache key */
    esbuildOptions?: Esbuild.BuildOptions;
    /** Ignore the cache */
    rebundle?: boolean;
    onRequest?: (requests: number, msg: string) => void;
}

/**
 * Anything that changes the output => other key => rebundle.
 * Not seen: a new release of a lib (ranges, not resolved versions); a change in the code of a plugin (only its `name` is in JSON).
 */
export function cacheKeyOf({ packageJson, cdn, esbuildOptions }: Pick<EnsureVendorBundleOptions, "packageJson" | "esbuildOptions"> & { cdn: CdnName }): Promise<string> {
    return sha256(JSON.stringify({
        dependencies: packageJson.dependencies, vendorBundle: packageJson.vendorBundle, cdn,
        esbuildOptions: { ...DEFAULT_ESBUILD_OPTIONS, ...esbuildOptions }, esbuild: ESBUILD_VERSION,
    }));
}

/**
 * If not in cache, or the input changed (=> other key): bundles and stores in cache.
 *
 * The cache is shared by all the pages of the origin (e.g. an app + the preview iframes of another one, all on the same Live Server);
 * each one has its bundle under its own `dirUrl` => a rebundle replaces only the entries under `dirUrl`. Several pages w/ the same
 * `dirUrl` at the same time (e.g. 3 preview iframes): a lock (Web Locks API; same origin: tabs, iframes, workers) => one bundles,
 * the others wait, then find it in the cache.
 */
export async function ensureVendorBundle(options: EnsureVendorBundleOptions): Promise<{ fromCache: boolean; meta: VendorBundleMeta }> {
    return await navigator.locks.request(`${CACHE_NAME}:${options.dirUrl.href}`, () => ensureVendorBundleLocked(options));
}

/** Cf. `ensureVendorBundle()`: while holding the lock of `dirUrl`. */
async function ensureVendorBundleLocked({ packageJson, dirUrl, cdn = DEFAULT_CDN, esbuildOptions, rebundle = false, onRequest = () => { } }: EnsureVendorBundleOptions): Promise<{ fromCache: boolean; meta: VendorBundleMeta }> {
    const key = await cacheKeyOf({ packageJson, cdn, esbuildOptions });
    const metaUrl = new URL(META, dirUrl);
    const cached = await (await (await caches.open(CACHE_NAME)).match(metaUrl))?.json() as VendorBundleMeta | undefined;
    if (!rebundle && cached?.key === key) {
        await checkServedBySw(metaUrl);
        return { fromCache: true, meta: cached };
    }

    console.log(`vendor bundle: ${rebundle ? "rebundle requested" : cached ? "input changed" : "not in cache"} => bundling`);
    const start = performance.now();
    const esbuild = await loadEsbuild();
    let requests = 0;
    const { files, duplicates, overrides } = await bundleVendor({
        esbuild,
        cdn: CDNS[cdn](packageJson.dependencies, false),
        specifiers: specifiersOf(packageJson),
        assets: assetsOf(packageJson),
        esbuildOptions,
        log: msg => onRequest(++requests, msg),
    });
    for (const o of overrides) console.info(`vendor bundle: version overridden w/ the app's one (to avoid duplicates) ${o}`);
    for (const d of duplicates) console.warn(`vendor bundle: duplicated package (several versions bundled) ${d}`);

    // Fresh dir (the other dirs: the bundles of other pages => kept); meta last => an interrupted build is not taken as complete
    const cache = await caches.open(CACHE_NAME);
    await Promise.all((await cache.keys()).filter(request => request.url.startsWith(dirUrl.href)).map(request => cache.delete(request)));
    await Promise.all(files.map(f => cache.put(new URL(f.path, dirUrl), new Response(f.contents as Uint8Array<ArrayBuffer> /* esbuild: not shared memory */, { headers: { "Content-Type": contentType(f.path) } }))));
    const meta: VendorBundleMeta = { key, date: new Date().toISOString(), files: files.length, requests, seconds: Math.round((performance.now() - start) / 1000), duplicates, overrides };
    await cache.put(metaUrl, new Response(JSON.stringify(meta), { headers: { "Content-Type": "application/json" } }));

    await checkServedBySw(metaUrl);
    return { fromCache: false, meta };
}

export interface BootWithVendorBundleOptions {
    /** Relative to the page. W/ its "import map only" deps, recursively: see packageJsonTree.ts */
    packageJsonUrl: string;
    /** The app, e.g. () => import("./App.tsx"); runs once the import map of the bundle is in the page */
    app: () => Promise<unknown>;
    /** Relative to the page; default "./vendor-bundle-browser/". Must match the `data-dir` of vendorImportMap.js */
    dirUrl?: string;
    /**
     * "node_modules" mode, opt in (see packageJsonTree.ts): the root node_modules, relative to the app's package.json, e.g.
     * "../../node_modules/" (a workspace) or "./node_modules/" (standalone install). Not given => CDN mode
     */
    nodeModules?: string;
    /** For the bundle, and for the import map only npm packages (see packageJsonTree.ts; "@keepSource" there: only w/ jsDelivr). Default: jsDelivr */
    cdn?: CdnName;
    /** See `bundleVendor()`, e.g. `{ sourcemap: true }`. Part of the cache key */
    esbuildOptions?: Esbuild.BuildOptions;
}

/**
 * The 1st thing in index.html (after SW install): reads the package.json tree (the app + its "import map only" deps, see packageJsonTree.ts);
 * ensures the vendor bundle (w/ UI showing the progress); ensures the import map in the page is the one of the bundle + the import map only
 * deps (else: stores it for vendorImportMap.js + reloads); adds the CSS assets; then runs the app. `?rebundle` in the page
 * URL => ignore the cache.
 */
export async function bootWithVendorBundle({ packageJsonUrl = "./package.json", app, nodeModules, dirUrl: dir = `./${DIR}/`, cdn = DEFAULT_CDN, esbuildOptions }: BootWithVendorBundleOptions) {
    const dirUrl = new URL(dir, location.href);
    const status = showStatus("Checking the libraries...");
    let packageJson: VendorPackageJson, importMapOnlyImports: Record<string, string>, meta: VendorBundleMeta, fromCache: boolean;
    try {
        const tree = await resolvePackageJsonTree(new URL(packageJsonUrl, location.href).href,
            // import map only, local: may change at any time; CDN: immutable (exact version), or short-lived (range => version)
            url => fetch(url, { cache: new URL(url).origin === location.origin ? "no-store" : "default" }),
            // only for the import map only npm packages => `versions` not needed (that's for the bundle)
            CDNS[cdn]({}, false),
            nodeModules);
        for (const w of tree.warnings) console.warn(`vendor bundle: ${w}`);
        // See packageJsonTree.ts
        const sourceText = tree.source === "node_modules"
            ? `node_modules mode: the packages and their versions from ${tree.nodeModulesUrl}; the third party ones bundled from the CDN`
            : "CDN mode: the packages from the CDN";
        console.log(`vendor bundle: ${sourceText}`);
        ({ vendor: packageJson, importMapOnlyImports } = tree);
        ({ fromCache, meta } = await ensureVendorBundle({
            packageJson, dirUrl, cdn, esbuildOptions,
            rebundle: new URLSearchParams(location.search).has("rebundle"),
            onRequest: n => status.textContent = `Preparing the libraries (only the 1st time)...\n${n} files downloaded\n\n${sourceText}`,
        }));
        console.log(`vendor bundle: ${fromCache ? "from cache" : "bundled"}`, meta);
        sessionStorage.removeItem(SW_RELOAD);
    } catch (e) {
        // Old SW version still active => 1 reload; the new one takes over
        if (e instanceof SwNotServingError && !sessionStorage.getItem(SW_RELOAD)) {
            sessionStorage.setItem(SW_RELOAD, "1");
            location.reload();
            return;
        }
        showError(status, e);
        return;
    }

    // The import map can't be added now (modules already loaded) => vendorImportMap.js inserts it at page load, from localStorage
    const inPage = (window as any).__vendorImportMap as { dirUrl: string; key?: string } | undefined;
    // The import map depends on the bundle + the import map only deps (not in the bundle => not in `meta.key`)
    const importMapKey = await sha256(meta.key + JSON.stringify(importMapOnlyImports));
    if (inPage?.dirUrl !== dirUrl.href) {
        const dataDir = dir === `./${DIR}/` ? "" : ` data-dir="${dir}"`;
        showError(status, new Error(`Missing in the page, before the module scripts: <script src=".../src/esbuildWasm/vendorImportMap.js"${dataDir}></script>`));
        return;
    }
    if (inPage.key !== importMapKey) {
        // 1st time, or the bundle / the import map only deps changed
        if (sessionStorage.getItem(IMPORT_MAP_RELOAD) === importMapKey) {
            showError(status, new Error("The import map of the bundle is still not in the page after a reload (localStorage not available?)"));
            return;
        }
        const importMap = importMapOf(packageJson, dirUrl.href);
        Object.assign(importMap.imports, importMapOnlyImports);
        localStorage.setItem(IMPORT_MAP_STORAGE_PREFIX + dirUrl.href, JSON.stringify({ key: importMapKey, importMap }));
        sessionStorage.setItem(IMPORT_MAP_RELOAD, importMapKey);
        console.log("vendor bundle: import map stored => reload");
        location.reload();
        return;
    }
    sessionStorage.removeItem(IMPORT_MAP_RELOAD);
    for (const css of assetsOf(packageJson).filter(a => a.endsWith(".css"))) {
        document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL(css, dirUrl).href }));
    }
    status.remove();
    await app();
}

export class SwNotServingError extends Error { }

function showError(status: HTMLElement, e: unknown) {
    console.error(e);
    status.style.color = "#c00";
    status.textContent = `Error while preparing the libraries:\n${(e as Error).message}`;
}

/** E.g. an old SW version (w/o the vendor cache) still controls the page => the app would get 404s. */
async function checkServedBySw(metaUrl: URL) {
    const r = await fetch(metaUrl, { cache: "no-store" });
    if (!r.ok) throw new SwNotServingError(`The service worker doesn't serve ${metaUrl} (HTTP ${r.status}); an old SW version may be active.`);
}

/** `initialize()` may be called only once per page */
let esbuildReady: Promise<typeof Esbuild> | undefined;
function loadEsbuild(): Promise<typeof Esbuild> {
    return esbuildReady ??= (async () => {
        const esbuild: typeof Esbuild = await import(`https://esm.sh/esbuild-wasm@${ESBUILD_VERSION}/esm/browser.min.js?raw`);
        await esbuild.initialize({ wasmURL: `https://esm.sh/esbuild-wasm@${ESBUILD_VERSION}/esbuild.wasm` });
        return esbuild;
    })();
}

function showStatus(text: string): HTMLElement {
    const status = Object.assign(document.createElement("div"), { textContent: text });
    status.dataset.testid = "vendor-bundle-status";
    Object.assign(status.style, {
        position: "fixed", inset: "0", display: "flex", alignItems: "center", justifyContent: "center",
        font: "16px sans-serif", color: "#444", whiteSpace: "pre-line", textAlign: "center", background: "white",
    });
    document.body.append(status);
    return status;
}

function contentType(path: string) {
    if (path.endsWith(".css")) return "text/css";
    if (path.endsWith(".json") || path.endsWith(".map")) return "application/json";
    return "text/javascript";
}

async function sha256(text: string) {
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
}
