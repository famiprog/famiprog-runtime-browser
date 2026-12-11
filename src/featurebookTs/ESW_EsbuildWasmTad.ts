import type { test_feature_M_main_e2e, test_feature_UBC_e2e } from "../../test/ESW_EsbuildWasm.test";
import type { test_assetsOf, test_importMapOf, test_importMapOf_dirUrl_without_slash, test_specifiersOf } from "../../test/vendorPackageJson.test";
import type { test_bundleVendor_cjs, test_bundleVendor_duplicates, test_bundleVendor_layout, test_bundleVendor_redirect, test_bundleVendor_retry, test_bundleVendor_esbuildOptions } from "../../test/bundleVendor.test";
import type { test_cacheKeyOf } from "../../test/vendorBundleCache.test";
import type { test_vendorImportMap, test_vendorImportMap_nothing_stored } from "../../test/vendorImportMap.test";
import type { test_jsDelivrCdn_assetUrl, test_jsDelivrCdn_moduleUrl, test_jsDelivrCdn_moduleUrl_no_version } from "../../test/cdnJsDelivr.test";
import { Scenario, testedBy } from "./dummyTadAnnotations";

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
     * "react-dom": "./vendor-bundle-esmsh/react-dom.js",
     * "react-dom/client": "./vendor-bundle-esmsh/react-dom/client.js"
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
     * # Go to indexBundleNodeEsmsh.html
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
     * The CDN specific part is isolated in a `CdnProvider`. Implemented: esm.sh (default), jsDelivr (its `+esm` endpoint).
     * One CDN per bundle: mixing them would bundle e.g. React twice.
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

}
