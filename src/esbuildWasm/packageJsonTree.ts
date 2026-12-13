// The package.json of the app + the ones of its "import map only" deps, recursively => one `VendorPackageJson` (what to bundle
// from the CDN, see vendorPackageJson.ts) + the import map entries of the import map only deps.
//
// "Import map only" dep = a package written for this runtime: a local one (`link:` / `file:`), or one from npm whose package.json
// has a `vendorBundle` section (even empty). They're NOT bundled, wherever they come from: they're imported via the import map (local:
// from our server; npm: from the CDN, see `CdnProvider.packageDirUrl()`). So their .ts / .tsx are transpiled by the SW =>
// "@keepSource" works (npm: w/ jsDelivr, which serves the raw files; not w/ esm.sh).
// The other deps (third party, e.g. react, @mantine/core) => bundled.
//
// E.g. app -> `"rtb-mantine-examples": "link:../rtb-mantine-examples"` -> `"rtb-react": "link:../rtb-react"` (or `"^0.1.0"`,
// once published) -> react, react-dom: the app declares only rtb-mantine-examples; react, react-dom, @mantine/core and the
// `vendorBundle` of each come from the tree.
//
// Isomorphic (Node + browser): the files are read via `fetch`.
import type { CdnFetch, CdnProvider, Versions } from "./CdnProvider.ts";
import type { VendorPackageJson } from "./vendorPackageJson.ts";

/** What we read in a package.json of the tree. */
export interface TreePackageJson {
    dependencies?: Versions;
    vendorBundle?: VendorPackageJson["vendorBundle"];
    exports?: unknown;
    main?: string;
}

export interface PackageJsonTree {
    /** The ranges of the third party deps of the whole tree + the merged `vendorBundle` sections; the input of the vendor bundle */
    vendor: VendorPackageJson;
    /**
     * The import map only deps => the URL of their entry (`exports["."]`, else `main`), e.g. "rtb-mantine-examples" =>
     * "http://host/packages/rtb-mantine-examples/src/index.ts", "rtb-react" => "https://cdn.jsdelivr.net/npm/rtb-react@0.1.3/src/index.ts"
     * (npm: see `CdnProvider.importMapOnlyModuleUrl()`)
     */
    importMapOnlyImports: Record<string, string>;
    /** E.g. 2 packages ask for other ranges of the same dep */
    warnings: string[];
}

const LOCAL_PROTOCOL = /^(link|file):/;

/**
 * Breadth first => a range declared closer to the app wins (e.g. the app's own one), as only one version per package is
 * used (2 Reacts => broken hooks); the other ranges => a warning.
 * Each range dep of an import map only package => its package.json is read (to know if it's import map only too).
 * @param packageJsonUrl  absolute
 */
export async function resolvePackageJsonTree(packageJsonUrl: string, fetch: CdnFetch, cdn: CdnProvider): Promise<PackageJsonTree> {
    /** Third party */
    const dependencies: Versions = {};
    /** Any range dep (import map only or not) => its range + who declared it; for the warnings */
    const ranges: Record<string, { range: string; who: string }> = {};
    const extraSpecifiers = new Set<string>();
    const assets = new Set<string>();
    const importMapOnlyImports: Record<string, string> = {};
    const warnings: string[] = [];
    const visited = new Set<string>();

    /**
     * An import map only package (or the app). `name`: the key in the `dependencies` of the dependent (not the `name` of the package; may be missing); "" = the app.
     * `npm`: from the CDN (else: local)
     */
    type ImportMapOnly = { url: string; name: string; npm: boolean; json: TreePackageJson };
    const read = async (url: string, name: string, npm: boolean): Promise<ImportMapOnly> => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Cannot read ${url} (HTTP ${response.status})`);
        return { url, name, npm, json: await response.json() as TreePackageJson };
    };

    const rootUrl = new URL(packageJsonUrl).href;
    visited.add(rootUrl);
    let level: ImportMapOnly[] = [await read(rootUrl, "", false)];
    while (level.length) {
        /** In the order of declaration; a 3rd party dep => its range. Not added to `dependencies` in the order the fetches end:
         * the order of the keys => the cache key of the bundle (see vendorBundleCache.ts) => it would change between 2 loads */
        const next: Promise<ImportMapOnly | { thirdParty: string; range: string }>[] = [];
        for (const { url, name, npm, json } of level) {
            const who = name || "the app";
            for (const [dep, spec] of Object.entries(json.dependencies ?? {})) {
                const local = LOCAL_PROTOCOL.exec(spec);
                if (local) {
                    const dirUrl = new URL(spec.slice(local[0].length).replace(/\/*$/, "/"), url);
                    const depUrl = new URL("package.json", dirUrl).href;
                    if (!visited.has(depUrl)) {
                        visited.add(depUrl);
                        next.push(read(depUrl, dep, false));
                    }
                } else if (/^[a-z][a-z0-9+.-]*:/i.test(spec) || spec.includes("/")) {
                    // e.g. github:, git+https:, npm: (alias), "org/repo"
                    throw new Error(`${who}: dependency "${dep}": "${spec}" is not supported; only semver ranges and link: / file:`);
                } else if (ranges[dep]) {
                    if (ranges[dep].range !== spec) {
                        warnings.push(`"${dep}": "${spec}" (from ${who}) ignored; using "${ranges[dep].range}" (from ${ranges[dep].who})`);
                    }
                } else {
                    ranges[dep] = { range: spec, who };
                    next.push((async () => {
                        const depUrl = new URL("package.json", await cdn.packageDirUrl(dep, spec, fetch)).href;
                        const pkg = await read(depUrl, dep, true);
                        return pkg.json.vendorBundle ? pkg : { thirdParty: dep, range: spec };
                    })());
                }
            }
            json.vendorBundle?.extraSpecifiers?.forEach(s => extraSpecifiers.add(s));
            json.vendorBundle?.assets?.forEach(a => assets.add(a));
            const entry = name ? entryOf(json) : undefined;
            if (entry !== undefined) {
                const entryUrl = new URL(entry, url).href;
                importMapOnlyImports[name] = npm ? cdn.importMapOnlyModuleUrl(entryUrl) : entryUrl;
            }
        }
        level = [];
        for (const p of await Promise.all(next)) {
            if ("thirdParty" in p) dependencies[p.thirdParty] = p.range;
            else level.push(p);
        }
    }

    const vendorBundle: VendorPackageJson["vendorBundle"] = {};
    if (extraSpecifiers.size) vendorBundle.extraSpecifiers = [...extraSpecifiers];
    if (assets.size) vendorBundle.assets = [...assets];
    return {
        vendor: { dependencies, ...(Object.keys(vendorBundle).length ? { vendorBundle } : {}) },
        importMapOnlyImports,
        warnings,
    };
}

/**
 * The entry of a package, relative to its package.json: `exports` (a string, or its "." => a string, or the 1st of the conditions
 * "browser", "import", "default"), else `main`. `undefined` => nothing to import.
 */
export function entryOf(json: TreePackageJson): string | undefined {
    let e = json.exports;
    if (e && typeof e === "object" && "." in e) e = (e as Record<string, unknown>)["."];
    if (e && typeof e === "object") {
        const c = e as Record<string, unknown>;
        e = c.browser ?? c.import ?? c.default;
    }
    return typeof e === "string" ? e : json.main;
}
