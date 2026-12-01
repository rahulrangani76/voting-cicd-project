#!/usr/bin/env bash
set -e

echo "========================================="
echo "  CloudVote Argo CD Setup Script (GitOps) "
echo "========================================="

# 1. Check if kubectl is available and connected
echo -e "\n[1/5] Checking Kubernetes cluster connection..."
if ! kubectl cluster-info > /dev/null 2>&1; then
    echo "Error: Cannot connect to a Kubernetes cluster."
    echo "Make sure Docker Desktop (Kubernetes enabled), Minikube, or Kind is running."
    exit 1
fi
echo "Connected to Kubernetes cluster."

# 2. Create argocd namespace if not exists
echo -e "\n[2/5] Creating 'argocd' namespace..."
kubectl create namespace argocd --dry-run=client -o yaml | kubectl apply -f -

# 3. Install Argo CD manifests
echo -e "\n[3/5] Installing Argo CD into 'argocd' namespace..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "${SCRIPT_DIR}/install.yaml" ]; then
    kubectl apply -n argocd -f "${SCRIPT_DIR}/install.yaml" --server-side --force-conflicts
else
    kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml --server-side --force-conflicts
fi

echo "Waiting for Argo CD server to be ready (this may take 1-2 minutes)..."
kubectl wait --for=condition=available deployment -l app.kubernetes.io/name=argocd-server -n argocd --timeout=300s

# 4. Ensure application secret exists in default namespace
echo -e "\n[4/5] Checking/applying application secret (cloudvote-secret)..."
if ! kubectl get secret cloudvote-secret -n default > /dev/null 2>&1; then
    SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
    echo "Creating cloudvote-secret from k8s/secret.example.yaml..."
    kubectl apply -f "${SCRIPT_DIR}/../k8s/secret.example.yaml" -n default
else
    echo "cloudvote-secret already exists in namespace 'default'."
fi

# 5. Apply the CloudVote Argo CD Application
echo -e "\n[5/5] Deploying CloudVote Argo CD Application..."
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
kubectl apply -f "${SCRIPT_DIR}/application.yaml"

# Retrieve admin password
ADMIN_PASS=$(kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" 2>/dev/null | base64 -d 2>/dev/null || echo "")

echo -e "\n========================================================"
echo "  Argo CD Setup Complete!"
echo "========================================================"
echo -e "\nNext Steps to Access Argo CD:"
echo "1. Port-forward the Argo CD UI:"
echo "   kubectl port-forward svc/argocd-server -n argocd 8080:443"
echo -e "\n2. Open your browser:"
echo "   https://localhost:8080"
echo "   (Accept self-signed certificate warning)"
echo -e "\n3. Login Credentials:"
echo "   Username: admin"
if [ -n "$ADMIN_PASS" ]; then
    echo "   Password: $ADMIN_PASS"
else
    echo "   Password command: kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath='{.data.password}' | base64 -d"
fi
echo -e "\n4. Access CloudVote Application:"
echo "   http://localhost:30080"
echo "========================================================"
