import { expect, test } from "@playwright/test";
import { assetsOf, importMapOf, specifiersOf, type VendorPackageJson } from "../src/esbuildWasm/vendorPackageJson.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";

export let test_specifiersOf: any;
export let test_assetsOf: any;
export let test_importMapOf: any;
export let test_importMapOf_dirUrl_without_slash: any;

const PACKAGE_JSON: VendorPackageJson = {
    dependencies: { "react": "^19.3.1", "@mantine/core": "^9.5.2" },
    vendorBundle: { extraSpecifiers: ["react/jsx-runtime"], assets: ["@mantine/core/styles.css"] },
};

test.describe("vendorPackageJson", () => {

    test_specifiersOf = test("specifiersOf(): dependencies + extraSpecifiers", () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        expect(specifiersOf(PACKAGE_JSON)).toEqual(["react", "@mantine/core", "react/jsx-runtime"]);
        expect(specifiersOf({ dependencies: { react: "^19" } })).toEqual(["react"]);
        // types only => nothing to bundle
        expect(specifiersOf({ dependencies: { "react": "^19", "@types/react": "^19" } })).toEqual(["react"]);
    });

    test_assetsOf = test("assetsOf()", () => {
        new ESW_EsbuildWasmTad().feature_M_main();
        expect(assetsOf(PACKAGE_JSON)).toEqual(["@mantine/core/styles.css"]);
        expect(assetsOf({ dependencies: {} })).toEqual([]);
    });

    test_importMapOf = test("importMapOf(): one file per specifier, incl. scoped packages and subpaths", () => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        expect(importMapOf(PACKAGE_JSON, "http://host/demo/vendor-bundle-browser/")).toEqual({
            imports: {
                "react": "http://host/demo/vendor-bundle-browser/react.js",
                "@mantine/core": "http://host/demo/vendor-bundle-browser/@mantine/core.js",
                "react/jsx-runtime": "http://host/demo/vendor-bundle-browser/react/jsx-runtime.js",
            },
        });
    });

    test_importMapOf_dirUrl_without_slash = test("importMapOf(): dirUrl w/o trailing / => error", () => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        expect(() => importMapOf(PACKAGE_JSON, "http://host/demo/vendor-bundle-browser")).toThrow(`dirUrl should end w/ "/"`);
    });
});
