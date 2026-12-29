$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')

if (!(Test-Path '.env.local') -or
    !(Test-Path '.next/BUILD_ID')) {
    throw 'Run release/setup.ps1 first.'
}

docker start novatech-release

if ($LASTEXITCODE -ne 0) {
    throw 'Start Docker Desktop and check the release container.'
}

$env:AI_ENABLED = 'false'
$env:ASSISTANT_MODE = 'disabled'
$env:OPENAI_API_KEY = ''

npm.cmd run start -- -H 127.0.0.1 -p 3410
exit $LASTEXITCODE
