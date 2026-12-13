import { expect, type Page } from "@playwright/test";

/**
 * Rejects on the 1st error in the page, e.g. a `.tsx` not transpiled => "Failed to fetch dynamically imported module"
 * (the browser refuses the MIME type of the original file). To race w/ an expectation => fail fast, not at the timeout.
 */
export function firstPageErrorOf(page: Page): Promise<never> {
    const firstPageError = new Promise<never>((_, reject) => page.on("pageerror", reject));
    firstPageError.catch(() => { /* reported by `expectHelloWorld()`; avoids "unhandled rejection" if there is no error */ });
    return firstPageError;
}

/** Waits until the page (`demo/src/App.tsx`) shows "Hello world!". Fails fast on the 1st error in the page. */
export async function expectHelloWorld(page: Page, firstPageError: Promise<never>) {
    // generous timeout: SWC WASM (from esm.sh) and maybe React (from jsDelivr) are downloaded
    await Promise.race([
        expect(page.getByTestId("hello")).toHaveText("Hello world!", { timeout: 30_000 }),
        firstPageError,
    ]);
}
