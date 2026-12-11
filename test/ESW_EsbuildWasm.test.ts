// E2E (network!): the vendor bundle is built from the real CDNs, in Node or in the browser, then used by the demo app.
import { expect, test, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bundleVendorToDir, stopEsbuild } from "../src/esbuildWasm/node/bundleVendorToDir.ts";
import type { CdnName } from "../src/esbuildWasm/vendorPackageJson.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { expectHelloWorld, firstPageErrorOf } from "./testUtils";

export let test_feature_M_main_e2e: any;
export let test_feature_UBC_e2e: any;

const DEMO_DIR = fileURLToPath(new URL("../demo/", import.meta.url));

const CASES: { cdn: CdnName; html: string; cdnHost: RegExp }[] = [
    { cdn: "esmsh", html: "indexBundleNodeEsmsh.html", cdnHost: /^https:\/\/esm\.sh\// },
    { cdn: "jsDelivr", html: "indexBundleNodeJsDelivr.html", cdnHost: /^https:\/\/cdn\.jsdelivr\.net\// },
];

test.afterAll(() => stopEsbuild());

test.describe("ESW_EsbuildWasm", () => {

    for (const { cdn, html, cdnHost } of CASES) {

        /**
         * ## GWT
         *
         * * GIVEN `demo/package.json` (`react`, `react-dom` + `react/jsx-runtime`, `react-dom/client`); `demo/<html>`: like `demo/index.html`
         *   (same `App.tsx`), but its import map points to `demo/vendor-bundle-<cdn>/`
         * * WHEN1 bundling in Node, from <cdn>, into `demo/vendor-bundle-<cdn>/`
         * * THEN1 one file per specifier (e.g. `react-dom/client.js`) + chunks
         * * THEN2 no duplicates (e.g. 2 Reacts)
         * ---
         * * WHEN2 `demo/<html>` is opened
         * * THEN3 the page shows "Hello world!" => the bundle loaded and React rendered
         * * THEN4 a click on "+1" increments the counter => hooks work => one React instance
         * * THEN5 React was loaded from the bundle: its files were requested, and nothing React related from <cdn>
         */
        test_feature_M_main_e2e = test(`feature_M_main: bundle from ${cdn}, used by the app`, async ({ page, context, baseURL }) => {
            new ESW_EsbuildWasmTad().feature_M_main();
            new ESW_EsbuildWasmTad().feature_CDN_providers();
            test.setTimeout(120_000);
            const outDir = `${DEMO_DIR}vendor-bundle-${cdn}`;

            // WHEN1
            const { specifiers, files, duplicates } = await bundleVendorToDir({ packageJsonPath: `${DEMO_DIR}package.json`, outDir, cdn });

            // THEN1
            expect(specifiers).toEqual(["react", "react-dom", "react/jsx-runtime", "react-dom/client"]);
            for (const spec of specifiers) expect(existsSync(`${outDir}/${spec}.js`), `${spec}.js`).toBe(true);
            expect(files.some(f => f.path.startsWith("chunks/"))).toBe(true);
            // THEN2
            expect(duplicates).toEqual([]);

            // WHEN2
            const requests: string[] = [];
            context.on("request", r => requests.push(r.url())); // context => also the requests of the SW
            const firstPageError = firstPageErrorOf(page);
            await page.goto(`/demo/${html}`);

            // THEN3
            await expectHelloWorld(page, firstPageError);
            // THEN4
            await expectCounterWorks(page);
            // THEN5
            for (const spec of ["react", "react/jsx-runtime", "react-dom/client"]) {
                expect(requests).toContain(`${baseURL}/demo/vendor-bundle-${cdn}/${spec}.js`);
            }
            expect(requests.filter(url => cdnHost.test(url) && url.includes("react"))).toEqual([]);
        });
    }

    /**
     * ## GWT
     *
     * * GIVEN `demo/indexBundleInBrowserAndCache.html`: `vendorImportMap.js` (classic script: inserts the import map stored
     *   in localStorage), then `ensureSwInstalledAndDepsBundledAndRun()` w/ `demo/package.json`, then `App.tsx`.
     *   `demo/package.json` has an asset (`water.css/out/water.css`); the page has a `<script type="importmap-extra">`
     *   (`@demo/local-lib` => `demo/localLib.ts`)
     *   A new browser context => nothing in the Cache API, nor in localStorage
     * * WHEN1 the page is opened (1st visit)
     * * THEN1 a UI shows the number of downloaded files
     * * THEN2 the page shows "Hello world!" and the counter works (=> one React instance); the console says "bundled", then
     *   "import map stored => reload": 3 navigations (+1 for the SW install, +1 for the import map)
     * * THEN3 React was loaded from `demo/vendor-bundle-browser/` (virtual: served by the SW from the cache); the bundle was
     *   built from esm.sh, w/ esbuild-wasm
     * * THEN3b the CSS asset is served from `demo/vendor-bundle-browser/` and applied; `@demo/local-lib` was resolved by the
     *   import map (=> the extra entry was merged into the one of the bundle)
     * ---
     * * WHEN4 the page is reloaded (later visit)
     * * THEN4 the page works; the console says "from cache"; nothing fetched from esm.sh for the bundle (no React, no esbuild-wasm);
     *   no additional reload (the import map is already in the page)
     * ---
     * * WHEN5 the page is opened w/ `?rebundle`
     * * THEN5 the page works; the console says "bundled", and React is fetched from esm.sh again; no additional reload (same import map)
     */
    test_feature_UBC_e2e = test("feature_UBC_use_in_browser_with_cache", { tag: "@webkit" }, async ({ page, context, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        test.setTimeout(120_000);
        let requests: string[] = [];
        context.on("request", r => requests.push(r.url()));
        let consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        const firstPageError = firstPageErrorOf(page);
        const fromEsmShForBundle = () => requests.filter(url => /^https:\/\/esm\.sh\/.*(react|esbuild-wasm)/.test(url));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const reset = () => { requests = []; consoleMessages = []; navigations = 0; };
        // The status UI may live < 100 ms (fast CDN) => polling it would be flaky; so record all its texts.
        // In sessionStorage: the page reloads after bundling
        await page.addInitScript(() => {
            new MutationObserver(() => {
                const text = document.querySelector("[data-testid=vendor-bundle-status]")?.textContent;
                const texts: string[] = JSON.parse(sessionStorage.getItem("test-status-texts") ?? "[]");
                if (text && texts.at(-1) !== text) sessionStorage.setItem("test-status-texts", JSON.stringify([...texts, text]));
            }).observe(document, { childList: true, subtree: true, characterData: true });
        });
        const statusTexts = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("test-status-texts") ?? "[]") as string[]);

        // WHEN1
        await page.goto("/demo/indexBundleInBrowserAndCache.html");

        // THEN2 (1st: waits until done)
        await expectHelloWorld(page, firstPageError);
        // THEN1
        expect(await statusTexts()).toContainEqual(expect.stringMatching(/\d+ files downloaded/));
        // THEN2
        await expectCounterWorks(page);
        await expect(page.getByTestId("vendor-bundle-status")).toHaveCount(0);
        expect(consoleMessages.some(m => m.startsWith("vendor bundle: bundled"))).toBe(true);
        expect(consoleMessages).toContain("vendor bundle: import map stored => reload");
        expect(navigations).toBe(3);
        // THEN3
        for (const spec of ["react", "react/jsx-runtime", "react-dom/client"]) {
            expect(requests).toContain(`${baseURL}/demo/vendor-bundle-browser/${spec}.js`);
        }
        expect(fromEsmShForBundle()).toContainEqual(expect.stringContaining("esbuild-wasm"));
        expect(fromEsmShForBundle()).toContainEqual(expect.stringMatching(/esm\.sh\/react@/));
        // THEN3b
        await expectAssetAndImportMapExtra(page);
        expect(requests).toContain(`${baseURL}/demo/vendor-bundle-browser/water.css/out/water.css`);

        // WHEN4
        reset();
        await page.reload();

        // THEN4
        await expectHelloWorld(page, firstPageError);
        await expectCounterWorks(page);
        expect(consoleMessages.some(m => m.startsWith("vendor bundle: from cache"))).toBe(true);
        expect(requests).toContain(`${baseURL}/demo/vendor-bundle-browser/react.js`);
        expect(fromEsmShForBundle()).toEqual([]);
        expect(navigations).toBe(1);
        await expectAssetAndImportMapExtra(page);

        // WHEN5
        reset();
        await page.goto("/demo/indexBundleInBrowserAndCache.html?rebundle");

        // THEN5
        await expectHelloWorld(page, firstPageError);
        await expectCounterWorks(page);
        expect(consoleMessages.some(m => m.startsWith("vendor bundle: bundled"))).toBe(true);
        expect(fromEsmShForBundle()).toContainEqual(expect.stringMatching(/esm\.sh\/react@/));
        expect(navigations).toBe(1);
    });
});

/** `vendorBundle.assets` (water.css: `body { max-width: 800px }`) + `<script type="importmap-extra">` */
async function expectAssetAndImportMapExtra(page: Page) {
    await expect(page.locator("body")).toHaveCSS("max-width", "800px");
    await expect(page.getByTestId("local-lib")).toHaveText("Loaded from @demo/local-lib (importmap-extra)");
}

/** Hooks work => one React instance */
async function expectCounterWorks(page: Page) {
    const byOne = page.locator("span", { hasText: "By one:" });
    await expect(byOne).toHaveText("By one: 0");
    await page.getByRole("button", { name: "+1", exact: true }).click();
    await expect(byOne).toHaveText("By one: 1");
}
