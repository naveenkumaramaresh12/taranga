$ErrorActionPreference = "Stop"

Write-Host "1. Building Next.js standalone bundle..."
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$standaloneDir = ".next\standalone"
if (-not (Test-Path "$standaloneDir\server.js")) {
  throw "Standalone server.js not found!"
}

Write-Host "2. Copying .next/static and public assets into standalone..."
New-Item -ItemType Directory -Force -Path "$standaloneDir\.next\static" | Out-Null
Copy-Item -Recurse -Force ".next\static\*" "$standaloneDir\.next\static\"

New-Item -ItemType Directory -Force -Path "$standaloneDir\public" | Out-Null
Copy-Item -Recurse -Force "public\*" "$standaloneDir\public\"

Write-Host "3. Ensuring Prisma client & Windows query engine are in standalone..."
if (Test-Path "node_modules\.prisma") {
  New-Item -ItemType Directory -Force -Path "$standaloneDir\node_modules\.prisma" | Out-Null
  Copy-Item -Recurse -Force "node_modules\.prisma\*" "$standaloneDir\node_modules\.prisma\"
}

Write-Host "4. Dereferencing symlinks in standalone for 7-Zip / electron-builder..."
Get-ChildItem -Path $standaloneDir -Recurse -Force | Where-Object { $_.LinkType } | ForEach-Object {
  $linkPath = $_.FullName
  $target = $_.Target
  if ($target -is [array]) { $target = $target[0] }
  $resolved = Join-Path (Split-Path -Parent $linkPath) $target
  if (Test-Path $resolved) {
    cmd /c rmdir "$linkPath" 2>$null
    if (Test-Path $linkPath) { Remove-Item -Force -Recurse $linkPath }
    New-Item -ItemType Directory -Force -Path $linkPath | Out-Null
    Copy-Item -Recurse -Force "$resolved\*" "$linkPath\"
  } else {
    cmd /c rmdir "$linkPath" 2>$null
    if (Test-Path $linkPath) { Remove-Item -Force $linkPath }
  }
}

Write-Host "Standalone bundle prepared successfully."
