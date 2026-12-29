# NovaTech competition release setup
# Run from PowerShell 7 on a fresh checkout.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '..')

function Run {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed: $Command $Arguments"
    }
}

function New-Secret {
    param([int]$Bytes = 24)
    [Convert]::ToHexString(
        [System.Security.Cryptography.RandomNumberGenerator]::GetBytes($Bytes)
    ).ToLowerInvariant()
}

$container = 'novatech-release'
$port = 55481

if ((Test-Path '.env.local') -or
    (Test-Path '.env.m10-test')) {
    throw 'Existing configuration found. Use a fresh checkout.'
}

Run 'git' @('check-ignore', '.env.local', '.env.m10-test')
Run 'docker' @('info', '--format', '{{.ServerVersion}}')

$existing = docker ps -a --filter "name=^/$container$" --format '{{.Names}}'

if ($LASTEXITCODE -ne 0 -or $existing) {
    throw 'Docker unavailable or release container already exists.'
}

if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $port is occupied."
}

$admin = New-Secret
$dev = New-Secret
$test = New-Secret
$cart = New-Secret 32

$env:POSTGRES_PASSWORD = $admin

try {
    Run 'docker' @(
        'run', '-d',
        '--name', $container,
        '-p', "127.0.0.1:${port}:5432",
        '-e', 'POSTGRES_PASSWORD',
        'postgres:17'
    )
}
finally {
    Remove-Item Env:POSTGRES_PASSWORD -ErrorAction SilentlyContinue
}

$ready = $false

for ($i = 0; $i -lt 60; $i++) {
    docker exec $container pg_isready -U postgres -h 127.0.0.1 |
        Out-Null

    if ($LASTEXITCODE -eq 0) {
        $ready = $true
        break
    }

    Start-Sleep -Seconds 2
}

if (!$ready) {
    throw 'PostgreSQL startup timed out.'
}

@"
CREATE ROLE shopping_dev_user LOGIN PASSWORD '$dev';
CREATE ROLE shopping_test_user LOGIN PASSWORD '$test';
CREATE DATABASE shopping_dev OWNER shopping_dev_user;
CREATE DATABASE shopping_test OWNER shopping_test_user;
CREATE DATABASE shopping_release_test OWNER shopping_test_user;
"@ | docker exec -i $container psql -U postgres -d postgres -v ON_ERROR_STOP=1

if ($LASTEXITCODE -ne 0) {
    throw 'Database initialization failed.'
}

@"
AI_ENABLED=false
ASSISTANT_MODE=disabled
OPENAI_API_KEY=
CART_ORIGIN=http://127.0.0.1:3410
CART_SECRET=$cart
DATABASE_URL=postgresql://shopping_dev_user:${dev}@127.0.0.1:${port}/shopping_dev
NEXT_TELEMETRY_DISABLED=1
"@ | Set-Content '.env.local' -Encoding utf8

$env:TEST_DATABASE_URL = "postgresql://shopping_test_user:${test}@127.0.0.1:${port}/shopping_test"

"TEST_DATABASE_URL=$env:TEST_DATABASE_URL" |
    Set-Content '.env.m10-test' -Encoding utf8

$env:DATABASE_URL = "postgresql://shopping_dev_user:${dev}@127.0.0.1:${port}/shopping_dev"
$env:CART_SECRET = $cart
$env:CART_ORIGIN = 'http://127.0.0.1:3410'
$env:AI_ENABLED = 'false'
$env:ASSISTANT_MODE = 'disabled'
$env:OPENAI_API_KEY = ''
$env:NEXT_TELEMETRY_DISABLED = '1'

Run 'npm.cmd' @('ci')
Run 'npx.cmd' @('playwright', 'install', 'chromium')
Run 'npm.cmd' @('run', 'db:migrate')
Run 'npm.cmd' @('run', 'db:seed')
Run 'npm.cmd' @('run', 'db:publish-release')
Run 'npm.cmd' @('run', 'build')

Write-Host ''
Write-Host 'NovaTech setup complete.'
Write-Host 'Launch: pwsh -File release/start.ps1'
Write-Host 'Storefront: http://127.0.0.1:3410'
