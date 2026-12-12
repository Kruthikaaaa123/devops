# Run Trivy filesystem and container security scans on Windows PowerShell
$ErrorActionPreference = "Stop"

Write-Host "=== CampusGuard Stage 5: Trivy Security Scanning ===" -ForegroundColor Cyan

if (-not (Get-Command trivy -ErrorAction SilentlyContinue)) {
    Write-Error "Trivy is not installed. Install via: winget install AquaSecurity.Trivy"
}

Write-Host "`n[1/2] Scanning repository filesystem & dependencies (HIGH, CRITICAL)..." -ForegroundColor Yellow
trivy fs . --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --ignore-unfixed

if (Get-Command podman -ErrorAction SilentlyContinue) {
    Write-Host "`n[2/2] Scanning Podman image campusguard-backend:latest..." -ForegroundColor Yellow
    podman save -o trivy-backend.tar campusguard-backend:latest
    trivy image --input trivy-backend.tar --severity HIGH,CRITICAL --ignore-unfixed
    Remove-Item trivy-backend.tar -ErrorAction SilentlyContinue
} elseif (Get-Command docker -ErrorAction SilentlyContinue) {
    Write-Host "`n[2/2] Scanning Docker image campusguard-backend:latest..." -ForegroundColor Yellow
    trivy image campusguard-backend:latest --severity HIGH,CRITICAL --ignore-unfixed
} else {
    Write-Host "Skipping image scan: neither podman nor docker CLI found." -ForegroundColor Gray
}
