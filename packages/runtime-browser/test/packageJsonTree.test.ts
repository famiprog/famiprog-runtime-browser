import { expect, test } from "@playwright/test";
import type { CdnProvider } from "../src/esbuildWasm/CdnProvider.ts";
import { entryOf, resolvePackageJsonTree, type TreePackageJson } from "../src/esbuildWasm/packageJsonTree.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { fakeCdn } from "./fakeCdn";

export let test_resolvePackageJsonTree: any;
export let test_resolvePackageJsonTree_npm: any;
export let test_resolvePackageJsonTree_ranges: any;
export let test_resolvePackageJsonTree_order: any;
export let test_resolvePackageJsonTree_unsupported: any;
export let test_resolvePackageJsonTree_types: any;
export let test_entryOf: any;
export let test_resolvePackageJsonTree_nodeModules: any;
export let test_resolvePackageJsonTree_nodeModules_optIn: any;

const H = "http://host/packages/";
/** The fake npm CDN */
const NPM = "https://npm.test/";

/** URL => JSON; a missing URL => 404 */
function fakeFetchJson(files: Record<string, unknown>) {
    const { fetch, fetched } = fakeCdn(Object.fromEntries(Object.entries(files).map(([url, json]) => [url, JSON.stringify(json)])));
    return { fetch, fetched };
}

/** Only what the tree needs: any range => version "1.0.0"; the import map only modules => marked w/ "?imo" */
function fakeCdnProvider(packageDirUrl: CdnProvider["packageDirUrl"] = async name => `${NPM}${name}@1.0.0/`): CdnProvider {
    return { packageDirUrl, importMapOnlyModuleUrl: url => `${url}?imo` } as Partial<CdnProvider> as CdnProvider;
}
const cdn = fakeCdnProvider();

/** Third party packages, on the fake npm CDN: w/o `vendorBundle` */
function thirdParty(...names: string[]): Record<string, TreePackageJson> {
    return Object.fromEntries(names.map(n => [`${NPM}${n}@1.0.0/package.json`, { main: "index.js" }]));
}

test.describe("packageJsonTree", () => {

    /**
     * ## GWT
     *
     * * GIVEN app -> `"my-examples": "^0.1.0"` -> `"react-base": "^0.1.0"` (both import map only: w/ `vendorBundle`); react-base has
     *   only deps (no entry); the `vendorBundle` sections are spread over the 3; the other range deps are third party (no `vendorBundle`)
     * * WHEN resolving the tree of the app
     * * THEN the ranges and the `vendorBundle` sections of all the packages are merged; each package.json is fetched once
     * * THEN the import map only deps w/ an entry are in the import map, w/ an absolute URL; the key = the name used by the dependent
     */
    test_resolvePackageJsonTree = test("resolvePackageJsonTree(): import map only deps, recursively", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch, fetched } = fakeFetchJson({
            [`${H}app/package.json`]: {
                dependencies: { "my-examples": "^0.1.0", "lodash": "^4" },
                vendorBundle: { assets: ["water.css/out/water.css"] },
            },
            [`${NPM}my-examples@1.0.0/package.json`]: {
                exports: { ".": "./src/index.ts" },
                dependencies: { "@mantine/core": "^9.9.1", "react-base": "^0.1.0" },
                vendorBundle: { assets: ["@mantine/core/styles.css"] },
            },
            [`${NPM}react-base@1.0.0/package.json`]: {
                dependencies: { "react": "^19.3.1", "react-dom": "^19.3.0" },
                vendorBundle: { extraSpecifiers: ["react/jsx-runtime", "react-dom/client"] },
            },
            ...thirdParty("lodash", "@mantine/core", "react", "react-dom"),
        });

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn);

        expect(tree.vendor).toEqual({
            dependencies: { "lodash": "^4", "@mantine/core": "^9.9.1", "react": "^19.3.1", "react-dom": "^19.3.0" },
            vendorBundle: {
                extraSpecifiers: ["react/jsx-runtime", "react-dom/client"],
                assets: ["water.css/out/water.css", "@mantine/core/styles.css"],
            },
        });
        expect(fetched.filter(u => u.endsWith("/package.json"))).toEqual([`${H}app/package.json`,
            `${NPM}my-examples@1.0.0/package.json`, `${NPM}lodash@1.0.0/package.json`,
            `${NPM}@mantine/core@1.0.0/package.json`, `${NPM}react-base@1.0.0/package.json`,
            `${NPM}react@1.0.0/package.json`, `${NPM}react-dom@1.0.0/package.json`]);
        expect(tree.importMapOnlyImports).toEqual({ "my-examples": `${NPM}my-examples@1.0.0/src/index.ts?imo` });
        expect(tree.warnings).toEqual([]);
        expect(tree.source).toBe("cdn");
    });

    /**
     * ## GWT
     *
     * * GIVEN app -> `"examples": "^0.1.0"` (import map only) -> `"react-base": "^0.1.0"` (has `vendorBundle` => import map only; has an entry), which
     *   -> `"react-base-helpers": "^2"` (npm; import map only, w/ an empty `vendorBundle`) and react (npm; third party)
     * * WHEN resolving the tree
     * * THEN the npm packages w/ `vendorBundle` are NOT bundled: in the import map, w/ the URL of their entry on the CDN
     *   (exact version; as given by `CdnProvider.importMapOnlyModuleUrl()`); their deps and `vendorBundle` sections are taken into account
     * * THEN the third party ones => bundled
     */
    test_resolvePackageJsonTree_npm = test("resolvePackageJsonTree(): npm deps w/ vendorBundle = import map only => not bundled", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { "examples": "^0.1.0" } },
            [`${NPM}examples@1.0.0/package.json`]: { exports: "./src/index.ts", dependencies: { "react-base": "^0.1.0" }, vendorBundle: {} },
            [`${NPM}react-base@1.0.0/package.json`]: {
                exports: { ".": "./src/index.ts" },
                dependencies: { "react": "^19.3.1", "react-base-helpers": "^2" },
                vendorBundle: { extraSpecifiers: ["react/jsx-runtime"] },
            },
            [`${NPM}react-base-helpers@1.0.0/package.json`]: { main: "helpers.ts", vendorBundle: {} },
            ...thirdParty("react"),
        });

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn);

        expect(tree.vendor).toEqual({ dependencies: { "react": "^19.3.1" }, vendorBundle: { extraSpecifiers: ["react/jsx-runtime"] } });
        expect(tree.importMapOnlyImports).toEqual({
            "examples": `${NPM}examples@1.0.0/src/index.ts?imo`,
            "react-base": `${NPM}react-base@1.0.0/src/index.ts?imo`,
            "react-base-helpers": `${NPM}react-base-helpers@1.0.0/helpers.ts?imo`,
        });
    });

    /**
     * ## GWT
     *
     * * GIVEN app: react ^19.3.1; its import map only dep: react ^18 (other range) and react-dom ^19.3.0
     * * WHEN resolving the tree
     * * THEN the app's range is kept (closer to the app), w/ a warning; react-dom: from the dep
     */
    test_resolvePackageJsonTree_ranges = test("resolvePackageJsonTree(): one range per package; the closest to the app wins", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { react: "^19.3.1", lib: "^1" } },
            [`${NPM}lib@1.0.0/package.json`]: { main: "index.js", dependencies: { "react": "^18", "react-dom": "^19.3.0" }, vendorBundle: {} },
            ...thirdParty("react", "react-dom"),
        });

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn);

        expect(tree.vendor).toEqual({ dependencies: { "react": "^19.3.1", "react-dom": "^19.3.0" } });
        expect(tree.warnings).toEqual([`"react": "^18" (from lib) ignored; using "^19.3.1" (from the app)`]);
        expect(tree.importMapOnlyImports).toEqual({ lib: `${NPM}lib@1.0.0/index.js?imo` });
    });

    /**
     * ## GWT
     *
     * * GIVEN a dep `link:` / `file:` (no longer supported: a workspace + node_modules mode instead), `github:...`, `org/repo`...
     * * WHEN resolving the tree
     * * THEN an error, that names the package and the dep
     */
    test_resolvePackageJsonTree_unsupported = test("resolvePackageJsonTree(): unsupported specs", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        for (const spec of ["link:../lib", "file:../lib", "github:org/repo#main", "org/repo", "git+https://github.com/org/repo.git", "npm:react@19"]) {
            const { fetch } = fakeFetchJson({ [`${H}app/package.json`]: { dependencies: { x: spec } } });
            await expect(resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn)).rejects.toThrow(`the app: dependency "x": "${spec}" is not supported`);
        }
    });

    /**
     * ## GWT
     *
     * * GIVEN app: a, b, c (third party); the CDN answers for c first, then b, then a
     * * WHEN resolving the tree
     * * THEN the deps are in the order of declaration (=> the cache key of the bundle doesn't depend on the network)
     */
    test_resolvePackageJsonTree_order = test("resolvePackageJsonTree(): deps in the order of declaration, not of the CDN answers", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { a: "^1", b: "^1", c: "^1" } },
            ...thirdParty("a", "b", "c"),
        });
        const delays: Record<string, number> = { a: 60, b: 30, c: 0 };
        const slowCdn = fakeCdnProvider(name => new Promise(resolve => setTimeout(() => resolve(`${NPM}${name}@1.0.0/`), delays[name])));

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, slowCdn);

        expect(Object.keys(tree.vendor.dependencies)).toEqual(["a", "b", "c"]);
    });

    /**
     * ## GWT
     *
     * * GIVEN a monorepo w/ workspaces, installed: app -> `"examples": "^0.1.0"`
     *   (import map only) -> `"react-base": "^0.1.0"` (import map only) and third party ones; all hoisted in the root
     *   node_modules, except: `tiny`, a conflicting version => nested in node_modules/examples/node_modules; and `lodash`,
     *   the app's 1st dep, also has a conflicting version => a copy in the app's own node_modules
     * * WHEN resolving the tree, w/ `nodeModules: "../../node_modules/"` (relative to the app)
     * * THEN node_modules mode: the import map only ones => their entry in node_modules (not the CDN); the third party ones =>
     *   the installed version (not the range); the nested copies win over the hoisted ones; the CDN is never asked
     */
    test_resolvePackageJsonTree_nodeModules = test("resolvePackageJsonTree(): node_modules mode (e.g. a workspace)", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const R = "http://host/repo/";
        const NM = `${R}node_modules/`;
        const { fetch } = fakeFetchJson({
            [`${R}packages/app/package.json`]: { name: "app", dependencies: { "lodash": "^4", "examples": "^0.1.0" } },
            [`${NM}examples/package.json`]: {
                name: "examples", version: "0.1.0", exports: { ".": "./src/index.ts" },
                dependencies: { "react-base": "^0.1.0", "tiny": "^2" }, vendorBundle: { assets: ["x.css"] },
            },
            [`${NM}examples/node_modules/tiny/package.json`]: { name: "tiny", version: "2.0.1" },
            [`${R}packages/app/node_modules/lodash/package.json`]: { name: "lodash", version: "4.0.0" },
            [`${NM}tiny/package.json`]: { name: "tiny", version: "1.0.0" },
            [`${NM}react-base/package.json`]: {
                name: "react-base", version: "0.1.0", exports: "./src/index.ts",
                dependencies: { "react": "^19.3.1" }, vendorBundle: { extraSpecifiers: ["react/jsx-runtime"] },
            },
            [`${NM}lodash/package.json`]: { name: "lodash", version: "4.17.21" },
            [`${NM}react/package.json`]: { name: "react", version: "19.3.2" },
        });
        const noCdn = fakeCdnProvider(async name => { throw new Error(`CDN asked for ${name}`); });

        const tree = await resolvePackageJsonTree(`${R}packages/app/package.json`, fetch, noCdn, "../../node_modules");

        expect(tree.source).toBe("node_modules");
        expect(tree.nodeModulesUrl).toBe(NM);
        expect(tree.importMapOnlyImports).toEqual({
            "examples": `${NM}examples/src/index.ts`,
            "react-base": `${NM}react-base/src/index.ts`,
        });
        expect(tree.vendor).toEqual({
            dependencies: { "lodash": "4.0.0", "tiny": "2.0.1", "react": "19.3.2" },
            vendorBundle: { extraSpecifiers: ["react/jsx-runtime"], assets: ["x.css"] },
        });
    });

    /**
     * ## GWT
     *
     * * GIVEN an app, installed (react in its node_modules)
     * * WHEN resolving its tree w/o `nodeModules`
     * * THEN CDN mode: node_modules not even looked at (opt in, no auto discovery => no 404s in prod)
     * * WHEN w/ `nodeModules: "./node_modules/"` (standalone install), and a dep missing from node_modules
     * * THEN an error, that names the dep and where it was looked for; no fallback to the CDN
     */
    test_resolvePackageJsonTree_nodeModules_optIn = test("resolvePackageJsonTree(): node_modules mode is opt in; a missing dep => error", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const R = "http://host/repo/";
        const { fetch, fetched } = fakeFetchJson({
            [`${R}app/package.json`]: { dependencies: { react: "^19", missing: "^1" } },
            [`${R}app/node_modules/react/package.json`]: { name: "react", version: "19.3.2" },
            ...thirdParty("react", "missing"),
        });

        const tree = await resolvePackageJsonTree(`${R}app/package.json`, fetch, cdn);
        expect(tree.source).toBe("cdn");
        expect(tree.vendor.dependencies).toEqual({ react: "^19", missing: "^1" });
        expect(fetched.filter(u => u.includes("/node_modules/"))).toEqual([]);

        await expect(resolvePackageJsonTree(`${R}app/package.json`, fetch, cdn, "./node_modules/")).rejects.toThrow(
            `the app: dependency "missing" not found in node_modules (looked in: ${R}app/node_modules/missing/package.json)`);
    });

    /**
     * ## GWT
     *
     * * GIVEN app -> `"react-base": "^0.1.0"` (import map only) -> react and `@types/react`
     * * WHEN resolving the tree
     * * THEN `@types/react` is ignored: not in the bundle, and not even asked for
     */
    test_resolvePackageJsonTree_types = test("resolvePackageJsonTree(): @types/* ignored", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch, fetched } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { "react-base": "^0.1.0" } },
            [`${NPM}react-base@1.0.0/package.json`]: { dependencies: { "react": "^19.3.1", "@types/react": "^19.3.3" }, vendorBundle: {} },
            ...thirdParty("react"),
        });

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn);

        expect(tree.vendor.dependencies).toEqual({ react: "^19.3.1" });
        expect(fetched.filter(u => u.includes("@types/"))).toEqual([]);
    });

    test_entryOf = test("entryOf(): exports (string, \".\", conditions), else main", () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        expect(entryOf({ exports: "./a.ts" })).toBe("./a.ts");
        expect(entryOf({ exports: { ".": "./a.ts" } })).toBe("./a.ts");
        expect(entryOf({ exports: { ".": { import: "./a.js", default: "./b.js" } } })).toBe("./a.js");
        expect(entryOf({ exports: { browser: "./a.js", default: "./b.js" } })).toBe("./a.js");
        expect(entryOf({ main: "./m.js" })).toBe("./m.js");
        expect(entryOf({ dependencies: { react: "^19" } })).toBeUndefined();
    });
});
