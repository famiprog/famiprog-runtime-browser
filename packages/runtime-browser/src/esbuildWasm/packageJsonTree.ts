// The package.json of the app + the ones of its "import map only" deps, recursively => one `VendorPackageJson` (what to bundle
// from the CDN, see vendorPackageJson.ts) + the import map entries of the import map only deps.
//
// "Import map only" dep = a package written for this runtime: its package.json has a `vendorBundle` section (even empty).
// They're NOT bundled, wherever they come from: they're imported via the import map (node_modules mode: from our server; CDN mode:
// from the CDN, see `CdnProvider.packageDirUrl()`). So their .ts / .tsx are transpiled by the SW => "@keepSource" works (CDN: w/
// jsDelivr, which serves the raw files; not w/ esm.sh).
// The other deps (third party, e.g. react, @mantine/core) => bundled. Except `@types/*` => ignored.
//
// E.g. app -> `"@famiprog/rtb-mantine": "^0.1.0"` -> `"@famiprog/rtb-react": "^0.1.0"` -> react, react-dom: the app declares only
// @famiprog/rtb-mantine; react, react-dom, @mantine/core and the `vendorBundle` of each come from the tree.
//
// Only semver ranges (no `link:` / `file:`: a workspace + node_modules mode does that job). The deps come from one of 2 sources (see ESW_EsbuildWasmTad, "Node mode"):
// - "node_modules" mode, opt in (`nodeModules` arg = the root node_modules, e.g. "../../node_modules/" for a workspace; no auto
//   discovery: it would mean many 404s, also in prod). Each range dep is looked for next to its dependent
//   (`<dependent>/node_modules/<dep>`: a copy for a version conflict), then in the root node_modules; served by our server (no
//   CDN): an import map only one => imported from there (=> a workspace sibling = its local sources, via the symlink); a third
//   party one => bundled from the CDN, but w/ the version installed (=> as in yarn.lock). Not found => error (no fallback to
//   the CDN: it would hide a missing `yarn install`);
// - "cdn" mode (default; e.g. prod) => from the CDN, as above.
// So the same package.json works in both: in the monorepo w/ workspaces (local sources), and from another repo (CDN).
//
// Isomorphic (Node + browser): the files are read via `fetch`.
import type { CdnFetch, CdnProvider, Versions } from "./CdnProvider.ts";
import { isTypesOnly, type VendorPackageJson } from "./vendorPackageJson.ts";

/** What we read in a package.json of the tree. */
export interface TreePackageJson {
    name?: string;
    version?: string;
    dependencies?: Versions;
    vendorBundle?: VendorPackageJson["vendorBundle"];
    exports?: unknown;
    main?: string;
}

export interface PackageJsonTree {
    /** The ranges of the third party deps of the whole tree + the merged `vendorBundle` sections; the input of the vendor bundle */
    vendor: VendorPackageJson;
    /**
     * The import map only deps => the URL of their entry (`exports["."]`, else `main`), e.g. "@famiprog/rtb-mantine" =>
     * "http://host/packages/rtb-mantine/src/index.ts", "@famiprog/rtb-react" => "https://cdn.jsdelivr.net/npm/@famiprog/rtb-react@0.1.3/src/index.ts"
     * (npm: see `CdnProvider.importMapOnlyModuleUrl()`)
     */
    importMapOnlyImports: Record<string, string>;
    /** E.g. 2 packages ask for other ranges of the same dep */
    warnings: string[];
    /** Where the range deps come from; see at the top. "node_modules" => `nodeModulesUrl`: the root one, absolute, e.g. "http://host/node_modules/" */
    source: "node_modules" | "cdn";
    nodeModulesUrl?: string;
}

/**
 * Breadth first => a range declared closer to the app wins (e.g. the app's own one), as only one version per package is
 * used (2 Reacts => broken hooks); the other ranges => a warning.
 * Each range dep of an import map only package => its package.json is read (to know if it's import map only too).
 * @param packageJsonUrl  absolute
 * @param nodeModules  "node_modules" mode (see at the top): the root node_modules, relative to the app's package.json, e.g.
 *   "../../node_modules/" (a workspace) or "./node_modules/" (standalone install). Not given => CDN mode
 */
export async function resolvePackageJsonTree(packageJsonUrl: string, fetch: CdnFetch, cdn: CdnProvider, nodeModules?: string): Promise<PackageJsonTree> {
    /** Third party */
    const dependencies: Versions = {};
    /** Any range dep (import map only or not) => its range + who declared it; for the warnings */
    const ranges: Record<string, { range: string; who: string }> = {};
    const extraSpecifiers = new Set<string>();
    const assets = new Set<string>();
    const importMapOnlyImports: Record<string, string> = {};
    const warnings: string[] = [];

    /**
     * An import map only package (or the app). `name`: the key in the `dependencies` of the dependent (not the `name` of the package; may be missing); "" = the app.
     * `npm`: from the CDN (else: from our server, i.e. the app or node_modules mode)
     */
    type ImportMapOnly = { url: string; name: string; npm: boolean; json: TreePackageJson };
    const read = async (url: string, name: string, npm: boolean): Promise<ImportMapOnly> => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Cannot read ${url} (HTTP ${response.status})`);
        return { url, name, npm, json: await response.json() as TreePackageJson };
    };

    const rootUrl = new URL(packageJsonUrl).href;
    /** The root node_modules, absolute; undefined => CDN mode */
    const root = nodeModules === undefined ? undefined : new URL(nodeModules.replace(/\/*$/, "/"), rootUrl).href;
    let level: ImportMapOnly[] = [await read(rootUrl, "", false)];
    while (level.length) {
        /** In the order of declaration; a 3rd party dep => its range. Not added to `dependencies` in the order the fetches end:
         * the order of the keys => the cache key of the bundle (see vendorBundleCache.ts) => it would change between 2 loads */
        const next: Promise<ImportMapOnly | { thirdParty: string; range: string }>[] = [];
        for (const { url, name, npm, json } of level) {
            const who = name || "the app";
            for (const [dep, spec] of Object.entries(json.dependencies ?? {})) {
                if (isTypesOnly(dep)) continue;
                if (/^[a-z][a-z0-9+.-]*:/i.test(spec) || spec.includes("/")) {
                    // e.g. link:, file:, github:, git+https:, npm: (alias), "org/repo"
                    throw new Error(`${who}: dependency "${dep}": "${spec}" is not supported; only semver ranges`);
                } else if (ranges[dep]) {
                    if (ranges[dep].range !== spec) {
                        warnings.push(`"${dep}": "${spec}" (from ${who}) ignored; using "${ranges[dep].range}" (from ${ranges[dep].who})`);
                    }
                } else {
                    ranges[dep] = { range: spec, who };
                    next.push((async () => {
                        if (root) {
                            const found = await readFromNodeModules(dep, url, root, who, fetch);
                            const pkg: ImportMapOnly = { ...found, name: dep, npm: false };
                            // Third party: the installed version (=> as in the lock file), not the range
                            return pkg.json.vendorBundle ? pkg : { thirdParty: dep, range: pkg.json.version ?? spec };
                        }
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
        source: root ? "node_modules" : "cdn",
        ...(root ? { nodeModulesUrl: root } : {}),
    };
}

/** Fetch + parse; not found, or not JSON (e.g. a server that answers w/ index.html for any missing path) => undefined */
async function tryReadJson(url: string, fetch: CdnFetch): Promise<TreePackageJson | undefined> {
    try {
        const response = await fetch(url);
        return response.ok ? await response.json() as TreePackageJson : undefined;
    } catch {
        return undefined;
    }
}

/**
 * As Node, but only 2 places: the dependent's own node_modules (yarn puts a copy there only when 2 packages need conflicting
 * versions), then the root one (hoisted: almost all). Not found => error (no fallback to the CDN).
 * @param dependentUrl  its package.json
 */
async function readFromNodeModules(dep: string, dependentUrl: string, root: string, who: string, fetch: CdnFetch) {
    const candidates = [...new Set([new URL(`node_modules/${dep}/package.json`, dependentUrl).href, `${root}${dep}/package.json`])];
    for (const url of candidates) {
        const json = await tryReadJson(url, fetch);
        if (json) return { url, json };
    }
    throw new Error(`${who}: dependency "${dep}" not found in node_modules (looked in: ${candidates.join(", ")}). Run \`yarn install\`? Or is the \`nodeModules\` option wrong?`);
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
