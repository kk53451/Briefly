import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./test/browser",
  timeout: 45_000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:8780",
    viewport: { width: 375, height: 812 },
    colorScheme: "light",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node tools/serve.cjs",
    url: "http://127.0.0.1:8780",
    reuseExistingServer: true,
  },
  reporter: [
    ["list"],
    ["json", { outputFile: "verification/browser-results.json" }],
  ],
});
