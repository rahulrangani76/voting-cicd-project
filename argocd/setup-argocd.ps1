# Setup script for Argo CD on local Kubernetes (Docker Desktop / Minikube / Kind)
$ErrorActionPreference = "Stop"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  CloudVote Argo CD Setup Script (GitOps) " -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan

# 1. Check if kubectl is available and connected
Write-Host "`n[1/5] Checking Kubernetes cluster connection..." -ForegroundColor Yellow
$null = kubectl cluster-info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "`n[ERROR] Kubernetes is NOT running or not reachable!" -ForegroundColor Red
    Write-Host "To fix this:" -ForegroundColor Yellow
    Write-Host "  1. Open Docker Desktop on your PC" -ForegroundColor White
    Write-Host "  2. Go to Settings (gear icon ⚙️) -> 'Kubernetes'" -ForegroundColor White
    Write-Host "  3. Check 'Enable Kubernetes' and click 'Apply & restart'" -ForegroundColor White
    Write-Host "  4. Wait for Docker Desktop to show the green Kubernetes icon, then re-run this script.`n" -ForegroundColor White
    exit 1
}
Write-Host "Connected to Kubernetes cluster." -ForegroundColor Green

# 2. Create argocd namespace if not exists
Write-Host "`n[2/5] Creating 'argocd' namespace..." -ForegroundColor Yellow
kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -

# 3. Install Argo CD manifests
Write-Host "`n[3/5] Installing Argo CD into 'argocd' namespace..." -ForegroundColor Yellow
$manifestPath = Join-Path $PSScriptRoot "install.yaml"
if (Test-Path $manifestPath) {
    kubectl apply -n argocd -f $manifestPath --server-side --force-conflicts
} else {
    try {
        Write-Host "Downloading Argo CD manifests..." -ForegroundColor DarkGray
        curl.exe -4 -s -L -o $manifestPath https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
        kubectl apply -n argocd -f $manifestPath --server-side --force-conflicts
    } catch {
        kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml --server-side --force-conflicts
    }
}

Write-Host "Waiting for Argo CD server to be ready (this may take 1-2 minutes)..." -ForegroundColor Yellow
kubectl wait --for=condition=available deployment -l app.kubernetes.io/name=argocd-server -n argocd --timeout=300s

# 4. Ensure application secret exists in default namespace
Write-Host "`n[4/5] Checking/applying application secret (cloudvote-secret)..." -ForegroundColor Yellow
$secretExists = kubectl get secret cloudvote-secret -n default --ignore-not-found
if (-not $secretExists) {
    Write-Host "Creating cloudvote-secret from k8s/secret.example.yaml..." -ForegroundColor Yellow
    kubectl apply -f (Join-Path $PSScriptRoot "..\k8s\secret.example.yaml") -n default
} else {
    Write-Host "cloudvote-secret already exists in namespace 'default'." -ForegroundColor Green
}

# 5. Apply the CloudVote Argo CD Application
Write-Host "`n[5/5] Deploying CloudVote Argo CD Application..." -ForegroundColor Yellow
kubectl apply -f (Join-Path $PSScriptRoot "application.yaml")

# Retrieve admin password
$rawPassword = kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" 2>$null
$adminPassword = ""
if ($rawPassword) {
    $adminPassword = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($rawPassword))
}

Write-Host "`n========================================================" -ForegroundColor Green
Write-Host "  Argo CD Setup Complete!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Green
Write-Host "`nNext Steps to Access Argo CD:" -ForegroundColor Cyan
Write-Host "1. Port-forward the Argo CD UI:" -ForegroundColor White
Write-Host "   kubectl port-forward svc/argocd-server -n argocd 8080:443" -ForegroundColor Yellow
Write-Host "`n2. Open your browser:" -ForegroundColor White
Write-Host "   https://localhost:8080" -ForegroundColor Yellow
Write-Host "   (Accept self-signed certificate warning)" -ForegroundColor DarkGray
Write-Host "`n3. Login Credentials:" -ForegroundColor White
Write-Host "   Username: admin" -ForegroundColor White
if ($adminPassword) {
    Write-Host "   Password: $adminPassword" -ForegroundColor Green
} else {
    Write-Host "   Password command: kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}'" -ForegroundColor Yellow
}
Write-Host "`n4. Access CloudVote Application:" -ForegroundColor White
Write-Host "   http://localhost:30080" -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Green
