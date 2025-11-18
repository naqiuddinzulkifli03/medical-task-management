# Function to check if a port is in use
function Test-PortInUse {
    param($port)
    $listener = $null
    try {
        $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
        $listener.Start()
        return $false
    } catch {
        return $true
    } finally {
        if ($listener) {
            $listener.Stop()
        }
    }
}

Write-Host "Starting development servers..." -ForegroundColor Green

# Determine ports from .env files (fallback to defaults)
$backendEnvPath = ".\backend\.env"
$frontendEnvPath = ".\frontend\.env"

$backendPort = 5000
if (Test-Path $backendEnvPath) {
    $backendPortLine = Get-Content $backendEnvPath | Where-Object { $_ -match '^PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($backendPortLine -and ($backendPortLine -match '^PORT\s*=\s*(\d+)')) {
        $backendPort = [int]$Matches[1]
    }
}

$frontendPort = 3000
if (Test-Path $frontendEnvPath) {
    $frontendPortLine = Get-Content $frontendEnvPath | Where-Object { $_ -match '^PORT\s*=\s*(\d+)' } | Select-Object -First 1
    if ($frontendPortLine -and ($frontendPortLine -match '^PORT\s*=\s*(\d+)')) {
        $frontendPort = [int]$Matches[1]
    }
}

# Check if ports are available
if (Test-PortInUse $backendPort) {
    Write-Host "Port $backendPort is already in use. Please stop any running backend servers." -ForegroundColor Red
    exit 1
}

if (Test-PortInUse $frontendPort) {
    Write-Host "Port $frontendPort is already in use. Please stop any running frontend servers." -ForegroundColor Red
    exit 1
}

# Start backend server
Write-Host "Starting backend server..." -ForegroundColor Yellow
Set-Location -Path ".\backend"
Start-Process powershell -ArgumentList "npm run dev" -NoNewWindow

# Wait a moment for the backend to start
Start-Sleep -Seconds 3
Write-Host "Backend server started on port $backendPort" -ForegroundColor Green

# Start frontend server
Write-Host "Starting frontend server..." -ForegroundColor Yellow
Set-Location -Path "..\frontend"
$env:PORT = "$frontendPort"
Start-Process powershell -ArgumentList "npm start" -NoNewWindow

Write-Host "`nServers are starting up..." -ForegroundColor Green
Write-Host "Frontend will be available at: http://localhost:$frontendPort" -ForegroundColor Cyan
Write-Host "Backend will be available at: http://localhost:$backendPort" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C to stop both servers" -ForegroundColor Yellow