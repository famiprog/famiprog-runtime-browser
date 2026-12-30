import type { test_feature_IMO_e2e, test_feature_IMO_npm_e2e, test_feature_M_main_e2e, test_feature_UBC_e2e } from "../../test/ESW_EsbuildWasm.test";
import type { test_entryOf, test_resolvePackageJsonTree, test_resolvePackageJsonTree_npm, test_resolvePackageJsonTree_order, test_resolvePackageJsonTree_types, test_resolvePackageJsonTree_ranges, test_resolvePackageJsonTree_unsupported, test_resolvePackageJsonTree_nodeModules, test_resolvePackageJsonTree_nodeModules_optIn } from "../../test/packageJsonTree.test";
import type { test_assetsOf, test_importMapOf, test_importMapOf_dirUrl_without_slash, test_specifiersOf } from "../../test/vendorPackageJson.test";
import type { test_bundleVendor_cjs, test_bundleVendor_dedupe, test_bundleVendor_duplicates, test_bundleVendor_jsonImportAttributes, test_bundleVendor_layout, test_bundleVendor_redirect, test_bundleVendor_retry, test_bundleVendor_esbuildOptions } from "../../test/bundleVendor.test";
import type { test_cacheKeyOf } from "../../test/vendorBundleCache.test";
import type { test_vendorImportMap, test_vendorImportMap_nothing_stored } from "../../test/vendorImportMap.test";
import type { test_jsDelivrCdn_assetUrl, test_jsDelivrCdn_dedupe, test_jsDelivrCdn_moduleUrl, test_jsDelivrCdn_moduleUrl_no_version, test_jsDelivrCdn_packageDirUrl } from "../../test/cdnJsDelivr.test";
import type { test_esmShCdn_packageDirUrl } from "../../test/cdnEsmSh.test";
import { Scenario, testedBy } from "@famiprog/dummy-tad-annotations";

export class ESW_EsbuildWasmTad {

    /**
     * Uses `esbuild-wasm` to bundle dependencies, from an input `package.json`.
     * The bundle is organized per separate files, for compatibility w/ import map.
     * Works in `node`, for testing purposes. The prod mode will be in browser.
     * Crawling files is done via "fetch from web"; not via "look in folder created by npm install";
     * this is to be compatible w/ browser.
     * 
     * We "invented" the following in `package.json`:
     * 
     * ```json
     *     "vendorBundle": {
     *         "extraSpecifiers": ["react/jsx-runtime", "react-dom/client"]
     *     }
     * ```
     * 
     * Intented to be used in an import map such as:
     * 
     * ```json
     * "react-dom": "./vendor-bundle-jsDelivr/react-dom.js",
     * "react-dom/client": "./vendor-bundle-jsDelivr/react-dom/client.js"
     * ```
     * 
     * We need this for code that does e.g.:
     * 
     * ```ts
     * import { createRoot } from 'react-dom/client'
     * ```
     * 
     * ## Demo
     * 
     * ```sh
     * yarn bundle-vendor-demo
     * yarn demo
     * # Go to indexBundleNodeJsDelivr.html
     * ```
     */
    @Scenario
    feature_M_main() {
        testedBy<typeof test_feature_M_main_e2e>();
        testedBy<typeof test_bundleVendor_layout>();
        testedBy<typeof test_bundleVendor_redirect>();
        testedBy<typeof test_bundleVendor_duplicates>();
        testedBy<typeof test_bundleVendor_cjs>();
        testedBy<typeof test_bundleVendor_retry>();
        testedBy<typeof test_bundleVendor_esbuildOptions>();
        testedBy<typeof test_specifiersOf>();
        testedBy<typeof test_assetsOf>();
    }

    /**
     * The CDN specific part is isolated in a `CdnProvider`. Implemented: jsDelivr (default; its `+esm` endpoint), esm.sh.
     * 
     * Although the CDN impl is abstracted (which might give the impression that any CDN will do), it's not the case. 
     * Each CDN seems to have its own quirks. 
     * 
     * esm.sh (which was the initial default): we keep it to illustrate the possibility to use various CDN types. Disadvantages:
     * 1. Deps of type **"import map only"** work. But their code is built (transpiled + the package's files bundled into one, minified).
     * Hence no access to the original. Hence `@keepSource` doesn't work.
     * There is a `?raw` mode. But works only for that URL/file. Other files that are requested by that file are not raw any more; and
     * they come w/ `"react"` rewritten to an esm.sh URL => 2 Reacts. Hence we use `?external=*`; see (IMO).
     * 2. The requested dep: served file by file. For `mantine`, around 800. For `phosphor-icons`, around 1600. Boot time is quite big. 
     * jsDelivr (`+esm`): ~1 file per package => e.g. 39 downloads vs. 2378 for esm.sh (react, react-dom, mantine, phosphor).
     * 
     * **Dedupe** (all CDNs): a lib may import a dep in a version other than the app's. jsDelivr builds it w/ the versions of the lib's own
     * `package.json`: e.g. `react-moveable` imports `react@16` (from its `devDependencies`). esm.sh imports the deps w/o a version
     * (=> the latest) or by the lib's range. While the app has e.g. `react@19` => 2 Reacts in the bundle => React error #525
     * ("A React Element from an older version of React was rendered"). Hence: an import of a package declared by the app
     * (in `dependencies`), but in another version => replaced w/ the app's (exact) version. Like a package manager does w/ the peer deps.
     * The rule is common (`dedupeUrl()`); a CDN provider only reads / rewrites the version in its URLs, and resolves a range to an exact version.
     * The packages not declared by the app may still be bundled in several versions: only reported (console warning).
     *
     * Report (browser console, CLI), w/ who imports what, e.g.:
     * * declared by the app => overridden (info): `react: 16.14.0 => 19.3.1 (by react-selecto@1.26.3, react-moveable@0.56.0)`.
     *   A range that resolves anyway to the app's version is not reported;
     * * not declared => duplicated (warning): `@egjs/list-differ: 1.0.0 (by @egjs/children-differ@1.0.1), 1.0.1 (by react-moveable@0.56.0)`.
     *   "the app" = imported directly by the app (an entry point).
     * 
     * ## Demo
     * 
     * ```sh
     * yarn bundle-vendor-demo
     * yarn demo
     * # Go to indexBundleNodeJsDelivr.html
     * ```
     */
    @Scenario
    feature_CDN_providers() {
        testedBy<typeof test_bundleVendor_dedupe>();
        testedBy<typeof test_bundleVendor_jsonImportAttributes>();
        testedBy<typeof test_jsDelivrCdn_dedupe>();
        testedBy<typeof test_feature_M_main_e2e>();
        testedBy<typeof test_jsDelivrCdn_moduleUrl>();
        testedBy<typeof test_jsDelivrCdn_moduleUrl_no_version>();
        testedBy<typeof test_jsDelivrCdn_assetUrl>();
    }

    /**
     * Intended to be used as first thing that happens in `index.html` (after SW install if needed). Takes as input a path
     * to `package.json`. First time: makes bundle and stores in cache. Next time: use bundle from cache. As key: a hash
     * of input data (stuff from `package.json` & others).
     * 
     * During bundling, displays some UI w/ number of downloaded files.
     * 
     * Generates dynamically the corresponding import map. NOTE:
     * * Chrome allows flexible rewrite of the import map.
     * * Firefox doesn't. After the first ever module loaded => no more possible to update.
     * * Hence we adapt our code to FF. We have 2 steps. 1/ bundle if needed; and if yes => store in local storage the import map; reload. 2/ a "normal"/non module script loads this file and writes it in the DOM.
     * 
     * And then gives control to the page/app.
     * 
     * A query string of type `?rebundle` invalidates cache and forces bundle.
     * 
     * ## Demo
     * 
     * ```sh
     * yarn demo
     * # Go to indexBundleInBrowserAndCache.html
     * ```
    */
    @Scenario
    feature_UBC_use_in_browser_with_cache() {
        testedBy<typeof test_feature_UBC_e2e>();
        testedBy<typeof test_importMapOf>();
        testedBy<typeof test_importMapOf_dirUrl_without_slash>();
        testedBy<typeof test_cacheKeyOf>();
        testedBy<typeof test_vendorImportMap>();
        testedBy<typeof test_vendorImportMap_nothing_stored>();
    }

    /**
     * This applies only to (UBC), i.e. in browser: bundle, cache, generate import map.
     * 
     * Dependencies of type **"import map only"**: w/ a `vendorBundle` section in their `package.json` (even empty). They come from
     * npm (CDN), or from `node_modules` (Node mode, see below). Dependencies are declared w/ semver ranges only (no `link:` / `file:`:
     * a workspace + Node mode do that job). 
     * 
     * TLDR: **import map only** deps allow transitive deps in browser mode. E.g.:
     * * `@famiprog/rtb-react` depends on `react`
     * * `@famiprog/rtb-mantine` depends on `@famiprog/rtb-react`, `mantine`
     * * `sample` depends on `@famiprog/rtb-mantine`. So it gets in the bundle: `react`, `mantine`. They are also in import map. So its code can do `import ... from "react"`.
     * It also sees source code for files annotated w/ `@keepSource` (in `@famiprog/rtb-react` or `@famiprog/rtb-mantine`).
     * 
     * The root `package.json` is scanned for "import map only" deps. If found => recurse. Maybe they have more "import map only".
     * If not found => stop recursion.
     * 
     * From this recursive processing, a sort of linearization/merge is made. The elements `dependencies` and `vendorBundle` are collected
     * and merged into the root one. That means that if a dep of a dep "brings" e.g. `react`, is as if I would put `react` in `package.json`.
     * That means 1/ `react` will be bundled, 2/ it will receive it's own file in the bundle and 3/ an import map pointing to it.
     * 
     * W/o this processing: `react`, declared only by a dep (e.g. @famiprog/rtb-react), wouldn't be an entry of the bundle. At best it would be
     * bundled inside another package that imports it (e.g. `@mantine/core`), but w/o its own file & import map entry. So a file asking
     * `import "react"` would fail.
     * 
     * This mechanism allows us to have "normal" dependencies in `package.json`. In `node`/`npm` mode: they are installed and get entries
     * in `node_modules`: for direct and indirect deps. In browser mode: the deps "marked" / of type "import map only": their deps are bundled,
     * and they are added to import map and served as is.
     * 
     * The "serve as is" has also the advantage that: the files are not bundled; they are served as is. So our SW processes them. So `@keepSource`
     * is honored.
     * * caveat: npm deps served via esm.sh (option `cdn: "esmsh"`) => `@keepSource` doesn't work: esm.sh builds the file and bundles
     *   the package's other files into it, so the SW sees only built code. We use `?external=*` so that `"react"` stays a bare
     *   import (=> import map => 1 React). `?raw` isn't an option: only the 1st file is raw; the files it imports are built, w/
     *   `"react"` rewritten to an esm.sh URL => 2 Reacts. jsDelivr (the default) serves raw files => `@keepSource` works.
     * 
     * ## Remarks for clarity:
     * 
     * * **Third-party dependencies are not followed.** Their own dependencies are the bundler's job, through the CDN.
     * * **`@types/*` are ignored:** they contain only types, so there's nothing to bundle. So a package w/ `.tsx` sources (e.g. `@famiprog/rtb-react`)
     *   may have `@types/react` in its `dependencies`; then the projects that use it get the types as well (in the IDE).
     * * **Version conflicts:** when two packages ask for different ranges of the same dependency, the one declared closest to the app wins, and the other gives a warning. You get one React.
     * * **Import map only packages' own "import map only" dependencies:** they're also import map only, not bundled. Only their third-party dependencies are bundled.
     * 
     * ## Node mode
     * 
     * Useful during the dev for `famiprog-runtime-browser`. It uses `workspaces`, so there are links between them. We want to reproduce
     * the link behavior in the runtime as well. Hence the runtime follows the dirs on disk (via HTTP: the dev server must serve
     * `node_modules` and follow the symlinks; Live Server and `http-server` do).
     * 
     * It's opt in. We avoid auto discovery, which would imply a lot of trials/errors/404. Not OK for prod (which will be 99%+ of the time).
     * 
     * <details>
     * 
     * For setup:
     * * `famiprog-runtime-browser/packages`
     *   * `@famiprog/rtb-react`
     *   * `@famiprog/rtb-mantine` (references `@famiprog/rtb-react`)
     *   * `@famiprog/sample-app-react` (references `@famiprog/rtb-mantine`)
     * * `famiprog-runtime-browser/node_modules`
     *   * we have again the 3 dirs, linked
     * 
     * Opted in/ activate the mode w/ 1 arg: `nodeModules`, the root `node_modules` dir, relative to the app's dir:
     * * `nodeModules: "../../node_modules/"` => the workspace's one (here: `famiprog-runtime-browser/node_modules/`);
     * * `nodeModules: "./node_modules/"` => a standalone install (no workspace);
     * * not given => CDN mode.
     * 
     * The arg is in the app's `index.html` => an app that is both developed in a workspace and deployed needs a different `index.html` for each.
     * 
     * For each dep, it is looked for in 2 places: next to the dependent (not necessarily the app), then in the root `node_modules`.
     * E.g. `@famiprog/sample-app-react` -> dep `@famiprog/rtb-mantine`:
     * * `famiprog-runtime-browser/packages/sample-app-react/node_modules/@famiprog/rtb-mantine/package.json`
     *   * either no workspace or maybe it's there (and not in the workspace) because version conflict
     * * `famiprog-runtime-browser/node_modules/@famiprog/rtb-mantine/package.json`
     * 
     * One level deeper, `@famiprog/rtb-mantine` (reached via the root `node_modules`) -> dep `@famiprog/rtb-react`:
     * * `famiprog-runtime-browser/node_modules/@famiprog/rtb-mantine/node_modules/@famiprog/rtb-react/package.json`
     * * `famiprog-runtime-browser/node_modules/@famiprog/rtb-react/package.json`
     * 
     * Not found in either => error. No fallback to the CDN: it would hide a missing `yarn install`.
     * 
     * What comes from `node_modules`:
     * * the import map only packages (e.g. `rtb-*`) => imported from there, i.e. their local sources, via the symlinks;
     * * the third-party ones (e.g. `react`, `@mantine/core`) => only their version (the installed one, as in `yarn.lock`, not the
     *   range); they are still bundled from the CDN.
     * 
     * </details>
     * 
     * ## Demo
     * 
     * ```sh
     * yarn serve
     * # Go to /packages/sample-app-react/  (the app)
     * # Go to /packages/sample-app-react/?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource  (an example from rtb-mantine + its source)
     * ```
     */
    @Scenario
    feature_IMO_import_map_only_dependencies() {
        testedBy<typeof test_feature_IMO_e2e>();
        testedBy<typeof test_feature_IMO_npm_e2e>();
        testedBy<typeof test_resolvePackageJsonTree_npm>();
        testedBy<typeof test_resolvePackageJsonTree_order>();
        testedBy<typeof test_jsDelivrCdn_packageDirUrl>();
        testedBy<typeof test_esmShCdn_packageDirUrl>();
        testedBy<typeof test_resolvePackageJsonTree>();
        testedBy<typeof test_resolvePackageJsonTree_ranges>();
        testedBy<typeof test_resolvePackageJsonTree_unsupported>();
        testedBy<typeof test_resolvePackageJsonTree_types>();
        testedBy<typeof test_entryOf>();
        testedBy<typeof test_resolvePackageJsonTree_nodeModules>();
        testedBy<typeof test_resolvePackageJsonTree_nodeModules_optIn>();
    }

}
