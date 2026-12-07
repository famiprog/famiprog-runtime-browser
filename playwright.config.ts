import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "test",
    testMatch: "**/*.test.ts",
    use: { baseURL: "http://127.0.0.1:5180" },
    webServer: {
        command: "yarn serve",
        url: "http://127.0.0.1:5180/demo/",
        reuseExistingServer: true,
    },
});
