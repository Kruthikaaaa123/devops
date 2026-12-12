# Build CampusGuard container images using Podman (or Docker fallback)
$ErrorActionPreference = "Stop"

$engine = if (Get-Command podman -ErrorAction SilentlyContinue) { "podman" } elseif (Get-Command docker -ErrorAction SilentlyContinue) { "docker" } else { throw "Neither podman nor docker is installed." }

Write-Host "Building images using $engine..." -ForegroundColor Cyan
& $engine build -f devops/Dockerfile -t campusguard-backend:latest .
& $engine build -f devops/Dockerfile.frontend -t campusguard-frontend:latest .
& $engine images | Select-String "campusguard"
