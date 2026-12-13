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
export let test_entryOf: any;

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
     * * GIVEN app -> `link:../examples` (+ `file:../examples/` again, w/ a trailing /) -> `link:../react-base`; react-base has
     *   only deps (no entry); the `vendorBundle` sections are spread over the 3; the range deps are third party (no `vendorBundle`)
     * * WHEN resolving the tree of the app
     * * THEN the ranges and the `vendorBundle` sections of all the packages are merged; each package.json is fetched once
     * * THEN the import map only deps w/ an entry are in the import map, w/ an absolute URL; the key = the name used by the dependent
     */
    test_resolvePackageJsonTree = test("resolvePackageJsonTree(): local deps, recursively", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch, fetched } = fakeFetchJson({
            [`${H}app/package.json`]: {
                dependencies: { "my-examples": "link:../examples", "lodash": "^4" },
                vendorBundle: { assets: ["water.css/out/water.css"] },
            },
            [`${H}examples/package.json`]: {
                exports: { ".": "./src/index.ts" },
                dependencies: { "@mantine/core": "^9.9.1", "react-base": "link:../react-base", "again": "file:../examples/" },
                vendorBundle: { assets: ["@mantine/core/styles.css"] },
            },
            [`${H}react-base/package.json`]: {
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
        expect(fetched.filter(u => u.startsWith(H))).toEqual([`${H}app/package.json`, `${H}examples/package.json`, `${H}react-base/package.json`]);
        expect(tree.importMapOnlyImports).toEqual({ "my-examples": `${H}examples/src/index.ts` });
        expect(tree.warnings).toEqual([]);
    });

    /**
     * ## GWT
     *
     * * GIVEN app -> `link:../examples` -> `"react-base": "^0.1.0"` (from npm; has `vendorBundle` => import map only; has an entry), which
     *   -> `"react-base-helpers": "^2"` (npm; import map only, w/ an empty `vendorBundle`) and react (npm; third party)
     * * WHEN resolving the tree
     * * THEN the npm packages w/ `vendorBundle` are NOT bundled: in the import map, w/ the URL of their entry on the CDN
     *   (exact version; as given by `CdnProvider.importMapOnlyModuleUrl()`; the local ones: not); their deps and `vendorBundle` sections are taken into account, as for the local ones
     * * THEN the third party ones => bundled
     */
    test_resolvePackageJsonTree_npm = test("resolvePackageJsonTree(): npm deps w/ vendorBundle = import map only => not bundled, as the local ones", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { "examples": "link:../examples" } },
            [`${H}examples/package.json`]: { exports: "./src/index.ts", dependencies: { "react-base": "^0.1.0" } },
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
            "examples": `${H}examples/src/index.ts`,
            "react-base": `${NPM}react-base@1.0.0/src/index.ts?imo`,
            "react-base-helpers": `${NPM}react-base-helpers@1.0.0/helpers.ts?imo`,
        });
    });

    /**
     * ## GWT
     *
     * * GIVEN app: react ^19.3.1; its local dep: react ^18 (other range) and react-dom ^19.3.0
     * * WHEN resolving the tree
     * * THEN the app's range is kept (closer to the app), w/ a warning; react-dom: from the dep
     */
    test_resolvePackageJsonTree_ranges = test("resolvePackageJsonTree(): one range per package; the closest to the app wins", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        const { fetch } = fakeFetchJson({
            [`${H}app/package.json`]: { dependencies: { react: "^19.3.1", lib: "link:../lib" } },
            [`${H}lib/package.json`]: { main: "index.js", dependencies: { "react": "^18", "react-dom": "^19.3.0" } },
            ...thirdParty("react", "react-dom"),
        });

        const tree = await resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn);

        expect(tree.vendor).toEqual({ dependencies: { "react": "^19.3.1", "react-dom": "^19.3.0" } });
        expect(tree.warnings).toEqual([`"react": "^18" (from lib) ignored; using "^19.3.1" (from the app)`]);
        expect(tree.importMapOnlyImports).toEqual({ lib: `${H}lib/index.js` });
    });

    /**
     * ## GWT
     *
     * * GIVEN a dep `github:...` / `org/repo`; or a `link:` to a dir w/o package.json
     * * WHEN resolving the tree
     * * THEN an error, that names the package and the dep
     */
    test_resolvePackageJsonTree_unsupported = test("resolvePackageJsonTree(): unsupported specs; missing package.json", async () => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        for (const spec of ["github:org/repo#main", "org/repo", "git+https://github.com/org/repo.git", "npm:react@19"]) {
            const { fetch } = fakeFetchJson({ [`${H}app/package.json`]: { dependencies: { x: spec } } });
            await expect(resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn)).rejects.toThrow(`the app: dependency "x": "${spec}" is not supported`);
        }
        const { fetch } = fakeFetchJson({ [`${H}app/package.json`]: { dependencies: { x: "link:../missing" } } });
        await expect(resolvePackageJsonTree(`${H}app/package.json`, fetch, cdn)).rejects.toThrow(`Cannot read ${H}missing/package.json (HTTP 404)`);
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
