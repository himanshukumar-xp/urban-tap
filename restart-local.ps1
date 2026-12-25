# Urban Tap — one-command local restart (run from repo root:  powershell -ExecutionPolicy Bypass -File .\restart-local.ps1)
# Starts: embedded Postgres (persistent, %LOCALAPPDATA%\urban-tap-pg) + backend + admin + Expo/Metro.
$ErrorActionPreference = "Continue"
$repo = $PSScriptRoot
$pgDir = Join-Path $env:LOCALAPPDATA "urban-tap-pg"

# 1) Refresh mobile/.env with the current Wi-Fi IP (DHCP can change it)
$wifi = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notmatch '127\.0\.0\.1|169\.254' -and $_.InterfaceAlias -match 'Wi-Fi' } | Select-Object -First 1
if (-not $wifi) { $wifi = Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notmatch '127\.0\.0\.1|169\.254' -and $_.IPAddress -notlike '192.168.56.*' } | Select-Object -First 1 }
if ($wifi) {
  Set-Content -Path (Join-Path $repo "mobile\.env") -Value "EXPO_PUBLIC_API_URL=http://$($wifi.IPAddress):4000/api" -Encoding ascii
  Write-Host "Wi-Fi IP: $($wifi.IPAddress)  ->  mobile/.env updated"
}

# 2) Postgres (only if not already listening on 5433)
if (-not (Test-NetConnection -ComputerName localhost -Port 5433 -WarningAction SilentlyContinue).TcpTestSucceeded) {
  Write-Host "Starting embedded Postgres (persistent data in $pgDir)..."
  Start-Process node -ArgumentList "start.mjs" -WorkingDirectory $pgDir -WindowStyle Minimized
} else { Write-Host "Postgres already running on 5433." }

# 3) Backend / Admin / Expo (each in its own minimized window)
Write-Host "Starting backend (4000), admin (3000), Expo (8081)..."
Start-Process powershell -ArgumentList "-NoExit","-Command","npm run dev" -WorkingDirectory (Join-Path $repo "backend") -WindowStyle Minimized
Start-Process powershell -ArgumentList "-NoExit","-Command","npm run dev" -WorkingDirectory (Join-Path $repo "admin") -WindowStyle Minimized
Start-Process powershell -ArgumentList "-NoExit","-Command","npx expo start --port 8081" -WorkingDirectory (Join-Path $repo "mobile") -WindowStyle Minimized

Write-Host ""
Write-Host "Expo URL for phones:  exp://$($wifi.IPAddress):8081"
Write-Host "Admin panel:          http://localhost:3000"
