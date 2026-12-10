import { defineConfig } from "@playwright/test";

const visual = process.env.PW_VISUAL === "1";
const port = visual ? 3211 : 3210;
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: visual ? "./tests/visual" : "./tests/e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL },
  webServer: { command: `npm run ${visual ? "dev" : "start"} -- -H 127.0.0.1 -p ${port}`, url: baseURL },
  projects: visual ? [{ name: "visual" }] : [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: 360, height: 800 }, isMobile: true } },
  ],
});
