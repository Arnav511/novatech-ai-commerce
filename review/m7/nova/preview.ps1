# Use a fresh PowerShell session from the frontend workspace.
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Resolve-Path (Join-Path $PSScriptRoot "../../.."))
$env:AI_ENABLED="false"
$env:ASSISTANT_MODE="disabled"
$env:OPENAI_API_KEY=""
$env:NEXT_TELEMETRY_DISABLED="1"
$env:PW_RELEASE="1"
$env:PW_GUIDE_HTTP=""
$env:PW_VISUAL=""
if (!$env:TEST_DATABASE_URL) {
  $env:TEST_DATABASE_URL=node --env-file=.env.local -e "const u=new URL(process.env.DATABASE_URL);if(u.hostname!=='127.0.0.1'||u.pathname!=='/shopping_dev')process.exit(1);u.pathname='/shopping_test';process.stdout.write(u.href)"
}
if (!$env:TEST_DATABASE_URL) { throw "Set the isolated loopback TEST_DATABASE_URL first." }
if (!(Test-Path .next/BUILD_ID)) {
  npm.cmd run build
  if ($LASTEXITCODE) {throw "Build failed"}
}
if ($env:NOVA_SMOKE) {
  npm.cmd run test:e2e -- --config review/m7/nova/preview.config.ts
} else {
  npm.cmd run test:e2e -- --config review/m7/nova/preview.config.ts --headed
}
exit $LASTEXITCODE
