import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const visual = process.env.PW_VISUAL === "1";
const release = process.env.PW_RELEASE === "1";
const port = visual ? 3211 : 3210;
const baseURL = `http://127.0.0.1:${port}`;
for (const device of ["desktop","mobile","desktopA","desktopB","mobileA","mobileB"]) {
  process.env["PW_GUIDE_"+device]??=randomBytes(32).toString("base64url");
}
export default defineConfig({
  // Guide journeys share the server's intentional loopback network quota.
  workers: 1,
  testDir: visual ? "./tests/visual" : release ? "./tests/release-browser" : "./tests/e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL },
  webServer: {
    command: `node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/catalog.ts prepare-browser && npm run ${visual ? "dev" : "start"} -- -H 127.0.0.1 -p ${port}`,
    url: baseURL,
    env: { PW_CART_TEST:"1", PW_RELEASE:release?"1":"0", CART_ORIGIN:baseURL, CART_SECRET:randomBytes(32).toString("hex"), ASSISTANT_MODE:"fake" },
  },
  projects: visual ? [{ name: "visual" }] : [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: release?320:360, height: 800 }, isMobile: true, reducedMotion:release?"reduce":"no-preference" } },
  ],
});
