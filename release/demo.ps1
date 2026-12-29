$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')

if (!(Test-Path '.env.m10-test')) {
    throw 'Run release/setup.ps1 first.'
}

$env:TEST_DATABASE_URL = (
    Get-Content -LiteralPath '.env.m10-test'
) -replace '^TEST_DATABASE_URL=', ''

pwsh -NoProfile -File .\review\m7\nova\preview.ps1
exit $LASTEXITCODE
