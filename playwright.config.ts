import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

const visual = process.env.PW_VISUAL === "1";
const selection=process.env.PW_GUIDE_HTTP==="selection";
const advice=process.env.PW_GUIDE_HTTP==="advice";
const pilot=process.env.PW_GUIDE_HTTP==="pilot";
const phase=["A","B","C"].includes(process.env.PW_GUIDE_HTTP??"");
const http = phase || pilot || selection || advice || process.env.PW_GUIDE_HTTP==="1";
const disabled = process.env.PW_GUIDE_OFF==="1";
if (disabled && (http || visual || process.env.PW_RELEASE==="1")) throw new Error("Conflicting browser fixtures");
const release = http || process.env.PW_RELEASE === "1";
const operator="node --env-file-if-exists=.env.local --conditions=react-server --import tsx";
if (http) process.env.PW_HTTP_INVITE??=randomBytes(32).toString("base64url");
const port = visual ? 3211 : 3210;
const baseURL = `http://127.0.0.1:${port}`;
for (const device of ["desktop","mobile","desktopA","desktopB","mobileA","mobileB"]) {
  process.env["PW_GUIDE_"+device]??=randomBytes(32).toString("base64url");
}
export default defineConfig({
  // Guide journeys share the server's intentional loopback network quota.
  workers: 1,
  testDir: disabled ? "./tests/guide-disabled" : advice ? "./tests/advice-http" : phase ? "./tests/phase-http" : pilot ? "./tests/pilot-http" : selection ? "./tests/selection-http" : http ? "./tests/guide-http" : visual ? "./tests/visual" : release ? "./tests/release-browser" : "./tests/e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL },
  webServer: {
    command: `${operator} scripts/catalog.ts prepare-browser && `+(http?`${operator} tests/guide-http/control.ts start`:
      `npm run ${visual ? "dev" : "start"} -- -H 127.0.0.1 -p ${port}`),
    url: baseURL,
    env: { AI_ENABLED:"false", OPENAI_API_KEY:"", EVALUATION_DATABASE_URL:"", AI_LEDGER_ID:"", PW_CART_TEST:"1", PW_RELEASE:release?"1":"0", CART_ORIGIN:baseURL, CART_SECRET:randomBytes(32).toString("hex"), ASSISTANT_MODE:disabled?"disabled":"fake" },
  },
  projects: http ? [{name:"guide-http"}] : visual ? [{ name: "visual" }] : [
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { viewport: { width: release?320:360, height: 800 }, isMobile: true, reducedMotion:release?"reduce":"no-preference" } },
  ],
});
