import { expect, test, type Page } from "@playwright/test";
import { SW_ServiceWorkerTad } from "../src/featurebookTs/SW_ServiceWorkerTad";

export let test_feature_TR_transpile_TS_and_TSX: any;

/**
 * Waits until the page shows "Hello world!". Fails fast on the 1st error in the page, e.g. a `.tsx` not transpiled => "Failed to fetch
 * dynamically imported module" (the browser refuses the MIME type of the original file). W/o this, we'd wait for the timeout.
 */
async function expectHelloWorld(page: Page, firstPageError: Promise<never>) {
    // generous timeout: SWC WASM and React are downloaded from esm.sh
    await Promise.race([
        expect(page.getByTestId("hello")).toHaveText("Hello world!", { timeout: 30_000 }),
        firstPageError,
    ]);
}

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
    test_feature_TR_transpile_TS_and_TSX = test("feature_TR_transpile_TS_and_TSX", async ({ page }) => {
        new SW_ServiceWorkerTad().feature_TR_transpile_TS_and_TSX();
        new SW_ServiceWorkerTad().feature_BOOT();
        const consoleMessages: string[] = [];
        page.on("console", msg => consoleMessages.push(msg.text()));
        let navigations = 0;
        page.on("framenavigated", frame => { if (frame === page.mainFrame()) navigations++; });
        const firstPageError = new Promise<never>((_, reject) => page.on("pageerror", reject));
        firstPageError.catch(() => { /* reported by `expectHelloWorld()`; avoids "unhandled rejection" if there is no error */ });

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
});
