import { defineConfig, devices } from "@playwright/test";

/**
 * Chromium: all the tests. Firefox, WebKit: only the tests tagged w/ `@firefox`, `@webkit`, e.g.
 * `test("...", { tag: ["@firefox", "@webkit"] }, async ...)`; i.e. the ones where the browser engine matters. Not the unit
 * tests (Node only), nor `feature_M_main` (it bundles in Node into demo/vendor-bundle-*; in parallel w/ chromium => same
 * dirs written at once).
 */
export default defineConfig({
    testDir: "test",
    testMatch: "**/*.test.ts",
    use: { baseURL: "http://127.0.0.1:5180" },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        // Playwright's Firefox: the SW activates, but never controls the page (=> boot reload loop); a real Firefox is OK.
        // Hence don't tag the SW tests w/ @firefox
        { name: "firefox", use: { ...devices["Desktop Firefox"] }, grep: /@firefox/ },
        { name: "webkit", use: { ...devices["Desktop Safari"] }, grep: /@webkit/ },
    ],
    webServer: {
        // `serve` is a script of the repo root
        command: "yarn serve",
        cwd: "../..",
        url: "http://127.0.0.1:5180/packages/runtime-browser/demo/",
        reuseExistingServer: true,
    },
});
