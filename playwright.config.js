import { defineConfig } from "@playwright/test";
export default defineConfig({
    testDir: "./tests/browser",
    fullyParallel: false,
    workers: 1,
    use: {
        baseURL: process.env.CLUB_TEST_URL || "http://127.0.0.1:8000",
        browserName: "chromium",
        channel: "chrome",
        trace: "retain-on-failure",
    },
    reporter: "list",
});
