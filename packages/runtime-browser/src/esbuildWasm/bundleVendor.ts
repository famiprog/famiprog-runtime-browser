// Bundles libs fetched from a CDN (instead of node_modules) into one ESM file per import specifier + shared chunks
// => usable w/ an import map, e.g. "react-dom/client" => "<dir>/react-dom/client.js". Inspired by bundlejs.com.
//
// Isomorphic: runs in Node and in the browser. Hence:
// - no Node imports here; only fetch, URL;
// - esbuild is passed in (Node: `import * as esbuild from "esbuild-wasm"`;
//   browser: same, but call `await esbuild.initialize({ wasmURL })` once before);
// - the result is returned in memory; the caller writes it (Node: fs, see node/bundleVendorToDir.ts; browser: Cache API, ...).
import type * as Esbuild from "esbuild-wasm";
import { dedupeUrl, EXACT_VERSION, type CdnFetch, type CdnProvider } from "./CdnProvider.ts";

export interface BundleVendorOptions {
    esbuild: typeof Esbuild;
    cdn: CdnProvider;
    /** E.g. ["react", "react/jsx-runtime", "@mantine/core"] */
    specifiers: string[];
    /** Copied as is, e.g. ["@mantine/core/styles.css"] */
    assets?: string[];
    /**
     * Customizes the build, e.g. `{ sourcemap: true }`. Over `DEFAULT_ESBUILD_OPTIONS`. The options the output layout depends on
     * (`entryPoints`, `outdir`, `entryNames`, `bundle`, `splitting`, `format`, `write`, `metafile`) are ignored.
     * `plugins` run before ours (that loads from the CDN).
     */
    esbuildOptions?: Esbuild.BuildOptions;
    /** Inject e.g. to add a persistent cache, or a fake CDN for tests */
    fetch?: typeof fetch;
    /** Max parallel requests (CDNs answer 503 when hammered) */
    concurrency?: number;
    /** Delay before the 1st retry, doubled at each retry */
    retryDelayMs?: number;
    log?: (msg: string) => void;
}

export interface BundleVendorResult {
    /** Paths relative to the output dir, e.g. "react-dom/client.js", "chunks/chunk-ABC.js" */
    files: { path: string; contents: Uint8Array }[];
    metafile: Esbuild.Metafile;
    /** Number of HTTP requests */
    requests: number;
    /**
     * Same package bundled in several versions, w/ who imports each version (the packages; "the app" = an entry point),
     * e.g. "@egjs/list-differ: 1.0.0 (by react-moveable@0.56.0), 1.0.1 (by @egjs/children-differ@1.0.1)"
     */
    duplicates: string[];
    /**
     * Imports replaced w/ the app's version (see `dedupeUrl()`), e.g. "react: 16.14.0 => 19.3.1 (by react-moveable@0.56.0)".
     * Only real changes: not a range that resolves anyway to the app's version.
     */
    overrides: string[];
}

/** Overridable w/ `esbuildOptions` */
export const DEFAULT_ESBUILD_OPTIONS: Esbuild.BuildOptions = {
    platform: "browser",
    target: "es2020",
    minify: true,
    chunkNames: "chunks/[name]-[hash]",
    logLevel: "silent",
};

/** Root of the (virtual) output dir; esbuild needs one, even w/ `write: false` */
const OUT = "__out__";

export async function bundleVendor({
    esbuild, cdn, specifiers, assets = [], esbuildOptions = {},
    fetch: fetchFn = globalThis.fetch.bind(globalThis), concurrency = 16, retryDelayMs = 1000, log = () => { },
}: BundleVendorOptions): Promise<BundleVendorResult> {
    const limited = limiter(concurrency);
    let requests = 0;
    /** url => final url (after redirects); relative imports resolve against the latter */
    const finalUrls = new Map<string, string>();
    /** url => Promise<Response>; each URL fetched once */
    const cache = new Map<string, Promise<Response>>();

    const get: CdnFetch = (url) => {
        if (!cache.has(url)) cache.set(url, limited(async () => {
            requests++;
            log(`Fetch ${url}`);
            const response = await fetchWithRetry(fetchFn, url, retryDelayMs);
            finalUrls.set(url, response.url || url);
            return response;
        }));
        return cache.get(url)!.then(r => r.clone());
    };

    /** E.g. "react-moveable@0.56.0"; an entry point (no importer) => "the app" */
    const labelOf = (url: string) => {
        if (!url) return "the app";
        const pkg = cdn.packageOf(url) ?? cdn.packageUrl(url);
        return !pkg ? url : pkg.version ? `${pkg.name}@${pkg.version}` : pkg.name;
    };

    /** "react: 16.14.0 => 19.3.1" => the importers */
    const overrides = new Map<string, Set<string>>();

    /** See `dedupeUrl()` */
    const dedupe = async (url: string, importer: string) => {
        const result = await dedupeUrl(url, cdn, get);
        if (result !== url) {
            log(`Dedupe ${url} => ${result}`);
            const from = cdn.packageUrl(url)!, to = cdn.packageUrl(result)!;
            // a range / no version (esm.sh) => only reported if it would have given another version
            let fromVersion = from.version || "latest";
            if (!new RegExp(`^${EXACT_VERSION}$`).test(fromVersion)) {
                try {
                    fromVersion = `${fromVersion} (${await cdn.resolveVersion(from.name, fromVersion, get)})`;
                } catch {
                    // unknown => reported, w/o the exact version
                }
            }
            if (!fromVersion.endsWith(`(${to.version})`)) {
                const key = `${from.name}: ${fromVersion} => ${to.version}`;
                if (!overrides.has(key)) overrides.set(key, new Set());
                overrides.get(key)!.add(labelOf(importer));
            }
        }
        return { path: result, namespace: "cdn" };
    };

    const cdnPlugin: Esbuild.Plugin = {
        name: "cdn",
        setup(b) {
            b.onResolve({ filter: /^https?:\/\// }, args => dedupe(args.path, args.importer));
            b.onResolve({ filter: /.*/, namespace: "cdn" }, args => dedupe(cdn.resolve(args.path, finalUrls.get(args.importer) ?? args.importer), args.importer));
            b.onLoad({ filter: /.*/, namespace: "cdn" }, async args => {
                const contents = await (await get(args.path)).text();
                const loader = loaderFor(args.path);
                return { contents: loader === "js" ? cdn.fixCode?.(contents) ?? contents : contents, loader };
            });
        },
    };

    const entryPoints = await Promise.all(specifiers.map(async spec => ({ in: await cdn.moduleUrl(spec, get), out: spec })));
    const result = await esbuild.build({
        ...DEFAULT_ESBUILD_OPTIONS,
        ...esbuildOptions,
        // the layout: one file per specifier (=> import map) + shared chunks
        entryPoints,
        outdir: OUT,
        entryNames: "[dir]/[name]",
        bundle: true,
        splitting: true,
        format: "esm",
        write: false,
        metafile: true,
        plugins: [...esbuildOptions.plugins ?? [], cdnPlugin],
    });

    const files = result.outputFiles.map(f => {
        const p = f.path.replaceAll("\\", "/");
        return { path: p.slice(p.indexOf(`/${OUT}/`) + OUT.length + 2), contents: f.contents };
    });
    for (const asset of assets) {
        files.push({ path: asset, contents: new Uint8Array(await (await get(await cdn.assetUrl(asset, get))).arrayBuffer()) });
    }

    return {
        files, metafile: result.metafile, requests,
        duplicates: findDuplicates(result.metafile, cdn, labelOf),
        overrides: [...overrides].map(([key, importers]) => `${key} (by ${[...importers].join(", ")})`),
    };
}

function loaderFor(url: string): Esbuild.Loader {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith(".css")) return "css";
    if (pathname.endsWith(".json")) return "json";
    return "js";
}

/** Retries network errors and 408/429/5xx (esm.sh builds on demand => the 1st request may time out w/ 408). */
async function fetchWithRetry(fetchFn: typeof fetch, url: string, retryDelayMs: number, attempts = 5): Promise<Response> {
    for (let i = 1; ; i++) {
        let response: Response | undefined, error: unknown;
        try {
            response = await fetchFn(url);
            if (response.ok) return response;
        } catch (e) {
            error = e;
        }
        const retryable = !response || response.status === 408 || response.status === 429 || response.status >= 500;
        if (!retryable || i >= attempts) throw error ?? new Error(`${response!.status} ${response!.statusText} for ${url}`);
        await new Promise(r => setTimeout(r, retryDelayMs * 2 ** (i - 1)));
    }
}

/** Runs at most n of the given async functions at once. */
function limiter(n: number) {
    let active = 0;
    const queue: { fn: () => Promise<any>; resolve: (v: any) => void; reject: (e: unknown) => void }[] = [];
    const next = () => {
        if (active >= n || !queue.length) return;
        active++;
        const { fn, resolve, reject } = queue.shift()!;
        fn().then(resolve, reject).finally(() => { active--; next(); });
    };
    return <T>(fn: () => Promise<T>) => new Promise<T>((resolve, reject) => { queue.push({ fn, resolve, reject }); next(); });
}

/**
 * Same package in several versions => code duplicated (and e.g. 2 Reacts => broken hooks). For each version: who imports it, i.e. the
 * packages that import one of its modules. Its own modules (internal imports, esm.sh stubs) are crossed, up to another package.
 */
function findDuplicates(metafile: Esbuild.Metafile, cdn: CdnProvider, labelOf: (url: string) => string): string[] {
    const urlOf = (input: string) => input.replace(/^cdn:/, "");
    const importersOf = new Map<string, string[]>();
    for (const [input, { imports }] of Object.entries(metafile.inputs)) {
        for (const i of imports) {
            const url = urlOf(i.path);
            if (!importersOf.has(url)) importersOf.set(url, []);
            importersOf.get(url)!.push(urlOf(input));
        }
    }
    const nameOf = (url: string) => (cdn.packageOf(url) ?? cdn.packageUrl(url))?.name;

    /** name => version => who imports it */
    const versions = new Map<string, Map<string, Set<string>>>();
    for (const input of Object.keys(metafile.inputs)) {
        const url = urlOf(input);
        const pkg = cdn.packageOf(url);
        if (!pkg) continue;
        if (!versions.has(pkg.name)) versions.set(pkg.name, new Map());
        const byVersion = versions.get(pkg.name)!;
        if (!byVersion.has(pkg.version)) byVersion.set(pkg.version, new Set());
        const users = byVersion.get(pkg.version)!;
        // up, through the modules of the same package
        const seen = new Set([url]);
        const queue = [url];
        while (queue.length) {
            const importers = importersOf.get(queue.shift()!) ?? [];
            if (!importers.length) users.add(labelOf(""));
            for (const importer of importers) {
                if (nameOf(importer) !== pkg.name) users.add(labelOf(importer));
                else if (!seen.has(importer)) {
                    seen.add(importer);
                    queue.push(importer);
                }
            }
        }
    }
    return [...versions].filter(([, v]) => v.size > 1)
        .map(([name, v]) => `${name}: ${[...v].map(([version, users]) => `${version} (by ${[...users].join(", ")})`).join(", ")}`);
}
