import { expect, test } from "@playwright/test";
import { SW_ServiceWorkerTad } from "../src/featurebookTs/SW_ServiceWorkerTad";
import { expectHelloWorld, firstPageErrorOf } from "./testUtils";

export let test_feature_TR_transpile_TS_and_TSX: any;
export let test_feature_BOOT_stale_SW: any;

test.describe("SW_ServiceWorker", () => {

    /**
     * ## GWT
     *
     * * GIVEN `demo/`: `index.html` boots the SW, then imports `App.tsx`, which imports `hello.ts`. The SW is not installed yet (new browser context)
     * * WHEN1 `demo/` is opened (1st visit)
     * * THEN1 the page shows "Hello world!", computed by `hello.ts` and rendered by `App.tsx` => both were transpiled and ran
     * * THEN2 `hello.ts` printed "Hello world!" in the console
     * * THEN3 (BOOT) the SW was installed => the page was reloaded once (2 navigations), and now the SW controls it
     * ---
     * * WHEN4 the page fetches `App.tsx` (i.e. via the SW)
     * * THEN4 it receives JavaScript: content type `application/javascript`, w/o TS types
     * ---
     * * WHEN5 the page is reloaded (later visit: the SW is already installed)
     * * THEN5 the page shows "Hello world!" again
     * * THEN6 (BOOT) w/o an additional reload: only the navigation of WHEN5
     */
    test_feature_TR_transpile_TS_and_TSX = test("feature_TR_transpile_TS_and_TSX", { tag: "@webkit" }, async ({ page }) => {
        new SW_ServiceWorkerTad().feature_TR_transpile_TS_and_TSX();
        new SW_ServiceWorkerTad().feature_BOOT();
        const consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const firstPageError = firstPageErrorOf(page);

        // WHEN1
        await page.goto("/demo/");

        // THEN1
        await expectHelloWorld(page, firstPageError);
        // THEN2
        expect(consoleMessages).toContain("Hello world!");
        // THEN3
        expect(navigations).toBe(2);
        expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/demo\/sw\.js$/);

        // WHEN4
        const response = await page.evaluate(async () => {
            const r = await fetch("./App.tsx");
            return { contentType: r.headers.get("Content-Type"), text: await r.text() };
        });
        // THEN4
        expect(response.contentType).toBe("application/javascript");
        expect(response.text).not.toContain("interface CounterProps");
        expect(response.text).not.toContain("step?: number");

        // WHEN5
        await page.reload();

        // THEN5
        await expectHelloWorld(page, firstPageError);
        // THEN6
        expect(navigations).toBe(3);
    });

    /**
     * ## GWT
     *
     * * GIVEN `demo/`, and an old version of its SW: it doesn't transpile, and doesn't take over (no `skipWaiting()`)
     *   (served instead of `demo/sw.js` by the test). The page was opened => the old SW was installed and controls the page
     *   => `App.tsx` doesn't run (not transpiled)
     * * WHEN `demo/sw.js` is the current version again (as after a deploy), and the page is reloaded
     * * THEN1 the browser detects the change (the page is still served by the old SW), installs the new version, which takes
     *   over at once => the page reloads by itself: "new SW version => reload" (2 navigations: the reload + this one)
     * * THEN2 the page shows "Hello world!" => served by the new version (it transpiles); the user did nothing
     */
    test_feature_BOOT_stale_SW = test("feature_BOOT: stale SW => the new version takes over, the page reloads", { tag: "@webkit" }, async ({ page, context }) => {
        new SW_ServiceWorkerTad().feature_BOOT();
        const consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const OLD_SW = "// old version: no fetch handler (=> no transpiling), no skipWaiting()\nconsole.log('old SW');";
        await context.route("**/demo/sw.js", route => route.fulfill({ contentType: "application/javascript", body: OLD_SW }));
        // GIVEN
        await page.goto("/demo/");
        await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
        await expect(page.getByTestId("hello")).toHaveCount(0);

        // WHEN
        await context.unroute("**/demo/sw.js");
        consoleMessages.length = 0;
        navigations = 0;
        await page.reload();

        // THEN2 (1st: waits until done)
        await expect(page.getByTestId("hello")).toHaveText("Hello world!", { timeout: 30_000 });
        // THEN1
        expect(consoleMessages).toContain("serviceWorkerBoot: new SW version => reload");
        expect(navigations).toBe(2);
    });
});
