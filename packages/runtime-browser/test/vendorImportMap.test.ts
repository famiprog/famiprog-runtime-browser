// vendorImportMap.js is a classic script => tested in a page (all the browser engines: that's why it exists; e.g. Firefox: 1 import map).
import { expect, test, type Page } from "@playwright/test";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { IMPORT_MAP_STORAGE_PREFIX } from "../src/esbuildWasm/vendorBundleCache.ts";

export let test_vendorImportMap: any;
export let test_vendorImportMap_nothing_stored: any;

const PAGE = "/packages/runtime-browser/test/fixtures/vendorImportMap.html";

async function results(page: Page) {
    await page.waitForFunction(() => (window as any).results);
    return {
        results: await page.evaluate(() => (window as any).results),
        importMaps: await page.locator('script[type="importmap"]').count(),
        inPage: await page.evaluate(() => (window as any).__vendorImportMap),
    };
}

test.describe("vendorImportMap", () => {

    test_vendorImportMap = test("vendorImportMap.js: stored import map + importmap-extra => 1 import map", { tag: ["@firefox", "@webkit"] }, async ({ page, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        const dirUrl = `${baseURL}/packages/runtime-browser/test/fixtures/vendor-bundle-browser/`;
        await page.addInitScript(({ key, value }) => localStorage.setItem(key, value), {
            key: IMPORT_MAP_STORAGE_PREFIX + dirUrl,
            value: JSON.stringify({
                key: "key1",
                importMap: { imports: { stored: "data:text/javascript,export default 'stored'", both: "data:text/javascript,export default 'both from stored'" } },
            }),
        });

        await page.goto(PAGE);

        expect(await results(page)).toEqual({
            results: { stored: "stored", extra: "extra", both: "both from extra" },
            importMaps: 1,
            inPage: { dirUrl, key: "key1" },
        });
    });

    test_vendorImportMap_nothing_stored = test("vendorImportMap.js: nothing stored => only importmap-extra; no key", { tag: ["@firefox", "@webkit"] }, async ({ page, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();

        await page.goto(PAGE);

        expect(await results(page)).toEqual({
            results: { stored: "ERROR", extra: "extra", both: "both from extra" },
            importMaps: 1,
            inPage: { dirUrl: `${baseURL}/packages/runtime-browser/test/fixtures/vendor-bundle-browser/` },
        });
    });
});
