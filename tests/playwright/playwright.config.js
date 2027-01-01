import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:4173";

export default defineConfig({
    testMatch: "**/*.e2e.ts",
    forbidOnly: true,
    reporter: [["list"], ["html", { open: "never" }]],
    use: { baseURL: url },
    webServer: { command: "node server.js", url },
    projects: [
        { name: "chromium", use: { ...devices["Desktop Chrome"] } },
        { name: "firefox", use: { ...devices["Desktop Firefox"] } },
        { name: "webkit", use: { ...devices["Desktop Safari"] } },
    ],
});
