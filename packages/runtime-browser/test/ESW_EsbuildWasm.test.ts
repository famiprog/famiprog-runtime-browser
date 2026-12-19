// E2E (network!): the vendor bundle is built from the real CDNs, in Node or in the browser, then used by the demo app.
import { expect, test, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bundleVendorToDir, stopEsbuild } from "../src/esbuildWasm/node/bundleVendorToDir.ts";
import type { CdnName } from "../src/esbuildWasm/vendorPackageJson.ts";
import { ESW_EsbuildWasmTad } from "../src/featurebookTs/ESW_EsbuildWasmTad";
import { expectHelloWorld, firstPageErrorOf } from "./testUtils";

export let test_feature_M_main_e2e: any;
export let test_feature_UBC_e2e: any;
export let test_feature_IMO_e2e: any;
export let test_feature_IMO_npm_e2e: any;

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
            await page.goto(`/packages/runtime-browser/demo/${html}`);

            // THEN3
            await expectHelloWorld(page, firstPageError);
            // THEN4
            await expectCounterWorks(page);
            // THEN5
            for (const spec of ["react", "react/jsx-runtime", "react-dom/client"]) {
                expect(requests).toContain(`${baseURL}/packages/runtime-browser/demo/vendor-bundle-${cdn}/${spec}.js`);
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
     *   (`@demo/local-lib` => `demo/src/localLib.ts`)
     *   A new browser context => nothing in the Cache API, nor in localStorage
     * * WHEN1 the page is opened (1st visit)
     * * THEN1 a UI shows the number of downloaded files
     * * THEN2 the page shows "Hello world!" and the counter works (=> one React instance); the console says "bundled", then
     *   "import map stored => reload": 3 navigations (+1 for the SW install, +1 for the import map)
     * * THEN3 React was loaded from `demo/vendor-bundle-browser/` (virtual: served by the SW from the cache); the bundle was
     *   built from jsDelivr (the default CDN), w/ esbuild-wasm (from esm.sh)
     * * THEN3b the CSS asset is served from `demo/vendor-bundle-browser/` and applied; `@demo/local-lib` was resolved by the
     *   import map (=> the extra entry was merged into the one of the bundle)
     * ---
     * * WHEN4 the page is reloaded (later visit)
     * * THEN4 the page works; the console says "from cache"; nothing fetched for the bundle (no React from jsDelivr, no esbuild-wasm);
     *   no additional reload (the import map is already in the page)
     * ---
     * * WHEN5 the page is opened w/ `?rebundle`
     * * THEN5 the page works; the console says "bundled", and React is fetched from jsDelivr again; no additional reload (same import map)
     */
    test_feature_UBC_e2e = test("feature_UBC_use_in_browser_with_cache", { tag: "@webkit" }, async ({ page, context, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_UBC_use_in_browser_with_cache();
        test.setTimeout(120_000);
        let requests: string[] = [];
        context.on("request", r => requests.push(r.url()));
        let consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        const firstPageError = firstPageErrorOf(page);
        // The bundler: esbuild-wasm (from esm.sh) + the "+esm" modules of jsDelivr. Not the package.json files (nor the data API):
        // read at each load, for the tree of the deps (see packageJsonTree.ts)
        const fromCdnForBundle = () => requests.filter(url => /^https:\/\/esm\.sh\/esbuild-wasm/.test(url) || /^https:\/\/cdn\.jsdelivr\.net\/.*\/\+esm$/.test(url));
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
        await page.goto("/packages/runtime-browser/demo/indexBundleInBrowserAndCache.html");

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
            expect(requests).toContain(`${baseURL}/packages/runtime-browser/demo/vendor-bundle-browser/${spec}.js`);
        }
        expect(fromCdnForBundle()).toContainEqual(expect.stringContaining("esbuild-wasm"));
        expect(fromCdnForBundle()).toContainEqual(expect.stringMatching(/cdn\.jsdelivr\.net\/npm\/react@/));
        // THEN3b
        await expectAssetAndImportMapExtra(page);
        expect(requests).toContain(`${baseURL}/packages/runtime-browser/demo/vendor-bundle-browser/water.css/out/water.css`);

        // WHEN4
        reset();
        await page.reload();

        // THEN4
        await expectHelloWorld(page, firstPageError);
        await expectCounterWorks(page);
        expect(consoleMessages.some(m => m.startsWith("vendor bundle: from cache"))).toBe(true);
        expect(requests).toContain(`${baseURL}/packages/runtime-browser/demo/vendor-bundle-browser/react.js`);
        expect(fromCdnForBundle()).toEqual([]);
        expect(navigations).toBe(1);
        await expectAssetAndImportMapExtra(page);

        // WHEN5
        reset();
        await page.goto("/packages/runtime-browser/demo/indexBundleInBrowserAndCache.html?rebundle");

        // THEN5
        await expectHelloWorld(page, firstPageError);
        await expectCounterWorks(page);
        expect(consoleMessages.some(m => m.startsWith("vendor bundle: bundled"))).toBe(true);
        expect(fromCdnForBundle()).toContainEqual(expect.stringMatching(/cdn\.jsdelivr\.net\/npm\/react@/));
        expect(navigations).toBe(1);
    });

    /**
     * ## GWT
     *
     * * GIVEN `packages/sample-app-react`: its package.json declares only `"@famiprog/rtb-mantine": "^0.1.0"` (a
     *   workspace), which declares `@mantine/core` + `"@famiprog/rtb-react": "^0.1.0"` (a workspace), which declares `react`, `react-dom` + their
     *   `extraSpecifiers`; no `importmap-extra` in its index.html. Its `src/DemoKeepSource.tsx` shows one example (`Button_Basic`)
     *   + its source (`sourceOf()`, i.e. "@keepSource")
     * * WHEN the page is opened in editor mode, on that screen (`?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource`)
     * * THEN the example is rendered w/ Mantine (=> the deps of the whole tree were bundled and are in the import map;
     *   `RuntimeBrowserMantine` added the `MantineProvider`)
     * * THEN its source is shown (=> `@famiprog/rtb-mantine` is not bundled: imported via the import map, transpiled by the SW)
     * * THEN node_modules mode (its index.html opts in: `nodeModules: "../../node_modules/"`, the workspace's): the deps are read from the root node_modules (the
     *   symlinks to packages/*), not from the CDN
     */
    test_feature_IMO_e2e = test("feature_IMO_import_map_only_dependencies: sample-app-react", async ({ page, context, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        test.setTimeout(120_000);
        const requests: string[] = [];
        context.on("request", r => requests.push(r.url()));
        const firstPageError = firstPageErrorOf(page);

        // WHEN
        await page.goto("/packages/sample-app-react/index.html?editScreenFile=src/DemoKeepSource.tsx&editScreenComp=DemoKeepSource");

        // THEN
        await Promise.race([
            expect(page.getByRole("button", { name: "Push me!" })).toBeVisible({ timeout: 90_000 }),
            firstPageError,
        ]);
        await expect(page.locator(".mantine-Button-root").first()).toBeVisible();
        // THEN
        await expect(page.locator("pre").filter({ hasText: "export function Button_Basic()" })).toHaveCount(1);
        expect(requests).toContain(`${baseURL}/node_modules/@famiprog/rtb-mantine/src/ButtonExamples.tsx`);
        // THEN
        expect(requests).toContain(`${baseURL}/packages/sample-app-react/package.json`);
        for (const p of ["@famiprog/rtb-mantine", "@famiprog/rtb-react", "@mantine/core", "react"]) {
            expect(requests).toContain(`${baseURL}/node_modules/${p}/package.json`);
        }
        expect(requests.filter(url => url.includes("cdn.jsdelivr.net/npm/@famiprog/rtb-"))).toEqual([]);
    });

    /**
     * ## GWT
     *
     * * GIVEN the demo (`demo/indexBundleInBrowserAndCache.html`), w/ `"rtb-fake": "^1.0.0"` (i.e. from npm) added to its
     *   package.json. rtb-fake has a `vendorBundle` section => import map only; its `greet.ts` is "@keepSource". The test
     *   serves the package.json, and jsDelivr (+ its data API: ^1.0.0 => 1.0.0) for rtb-fake
     * * WHEN the page is opened, then the test imports "rtb-fake"
     * * THEN `greet()` runs and has its source => rtb-fake was NOT bundled: imported via the import map, from the CDN
     *   (exact version), its .ts files transpiled by the SW, as for a local dep
     */
    test_feature_IMO_npm_e2e = test("feature_IMO_import_map_only_dependencies: an npm dep w/ vendorBundle => as a local one", async ({ page, context, baseURL }) => {
        new ESW_EsbuildWasmTad().feature_IMO_import_map_only_dependencies();
        test.setTimeout(120_000);
        const demoPackageJson = JSON.parse(readFileSync(`${DEMO_DIR}package.json`, "utf-8"));
        await context.route(`${baseURL}/packages/runtime-browser/demo/package.json`, route => route.fulfill({
            json: { ...demoPackageJson, dependencies: { ...demoPackageJson.dependencies, "rtb-fake": "^1.0.0" } },
        }));
        await context.route("https://data.jsdelivr.com/v1/packages/npm/rtb-fake/resolved?specifier=%5E1.0.0", route => route.fulfill({ json: { version: "1.0.0" } }));
        const rtbFake: Record<string, string> = {
            "package.json": JSON.stringify({ name: "rtb-fake", version: "1.0.0", type: "module", exports: { ".": "./src/index.ts" }, vendorBundle: {} }),
            "src/index.ts": `export * from "./greet.ts";`,
            "src/greet.ts": `"@keepSource";\n\nexport function greet(who: string): string {\n    return \`Hello \${who}, from rtb-fake!\`;\n}\n`,
        };
        // context => also the requests of the SW
        await context.route("https://cdn.jsdelivr.net/npm/rtb-fake@1.0.0/**", route => route.fulfill({
            body: rtbFake[new URL(route.request().url()).pathname.replace("/npm/rtb-fake@1.0.0/", "")],
            headers: { "Access-Control-Allow-Origin": "*", "Content-Type": "text/plain" },
        }));
        const requests: string[] = [];
        context.on("request", r => requests.push(r.url()));
        const firstPageError = firstPageErrorOf(page);

        // WHEN
        await page.goto("/packages/runtime-browser/demo/indexBundleInBrowserAndCache.html");
        await expectHelloWorld(page, firstPageError);
        const { greeting, source } = await page.evaluate(async () => {
            const { greet } = await import("rtb-fake" as string);
            const { sourceOf } = await import("/packages/runtime-browser/src/serviceWorker/keepSource.js" as string);
            return { greeting: greet("npm") as string, source: sourceOf(greet)?.text as string | undefined };
        });

        // THEN
        expect(greeting).toBe("Hello npm, from rtb-fake!");
        expect(source).toContain("export function greet(who: string): string {");
        expect(requests).toContain("https://cdn.jsdelivr.net/npm/rtb-fake@1.0.0/src/greet.ts");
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
