import config from "../../../playwright.config";
import path from "node:path";
export default {...config,timeout:0,webServer:{...config.webServer,cwd:path.resolve(__dirname,"../../..")},
  testDir:__dirname,testMatch:"preview.spec.cjs",projects:[{name:"desktop",use:{viewport:{width:1440,height:900}}}],
  outputDir:__dirname+"/local-preview"};
