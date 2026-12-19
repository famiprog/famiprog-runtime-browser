import { defineConfig, devices } from "@playwright/test";

/** Unit tests (Node only) + e2e tests on `packages/sample-app-react` (served from the repo root, like in `packages/runtime-browser`) */
export default defineConfig({
    testDir: "test",
    testMatch: "**/*.test.ts",
    use: { baseURL: "http://127.0.0.1:5180" },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ],
    webServer: {
        // `serve` is a script of the repo root
        command: "yarn serve",
        cwd: "../..",
        url: "http://127.0.0.1:5180/packages/sample-app-react/",
        reuseExistingServer: true,
    },
});
