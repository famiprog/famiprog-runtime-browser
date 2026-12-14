import { expect, test } from "@playwright/test";
import { DEFAULT_ESBUILD_OPTIONS } from "../src/esbuildWasm/bundleVendor.ts";
import { cacheKeyOf } from "../src/esbuildWasm/vendorBundleCache.ts";
import type { VendorPackageJson } from "../src/esbuildWasm/vendorPackageJson.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";

export let test_cacheKeyOf: any;

const PACKAGE_JSON: VendorPackageJson = { dependencies: { react: "^19.3.1" } };

test.describe("vendorBundleCache", () => {

    test_cacheKeyOf = test("cacheKeyOf(): changes w/ the input, incl. esbuildOptions", async () => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        const key = await cacheKeyOf({ packageJson: PACKAGE_JSON, cdn: "jsDelivr" });

        expect(await cacheKeyOf({ packageJson: { dependencies: { react: "^19.3.1" } }, cdn: "jsDelivr" })).toBe(key);
        // explicit defaults = same output => same key
        expect(await cacheKeyOf({ packageJson: PACKAGE_JSON, cdn: "jsDelivr", esbuildOptions: { minify: DEFAULT_ESBUILD_OPTIONS.minify } })).toBe(key);

        expect(await cacheKeyOf({ packageJson: PACKAGE_JSON, cdn: "jsDelivr", esbuildOptions: { sourcemap: true } })).not.toBe(key);
        expect(await cacheKeyOf({ packageJson: PACKAGE_JSON, cdn: "jsDelivr", esbuildOptions: { minify: false } })).not.toBe(key);
        expect(await cacheKeyOf({ packageJson: PACKAGE_JSON, cdn: "esmsh" })).not.toBe(key);
        expect(await cacheKeyOf({ packageJson: { dependencies: { react: "^19.4.0" } }, cdn: "jsDelivr" })).not.toBe(key);
        expect(await cacheKeyOf({ packageJson: { ...PACKAGE_JSON, vendorBundle: { extraSpecifiers: ["react/jsx-runtime"] } }, cdn: "jsDelivr" })).not.toBe(key);
    });
});
