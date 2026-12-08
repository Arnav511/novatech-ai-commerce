import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3210";
export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL },
  webServer: { command: "npm run start -- -H 127.0.0.1 -p 3210", url: baseURL },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 800 }, isMobile: true } },
  ],
});
