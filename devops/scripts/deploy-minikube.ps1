# Deploy CampusGuard stack to local Minikube Kubernetes cluster
$ErrorActionPreference = "Stop"

Write-Host "=== CampusGuard Stage 8: Minikube Deployment ===" -ForegroundColor Cyan

kubectl apply -f devops/kubernetes/namespace.yaml
kubectl apply -f devops/kubernetes/configmap.yaml

# Create secret if it does not already exist (override values for your local environment!)
$secretExists = kubectl get secret campusguard-secrets -n campusguard --ignore-not-found
if (-not $secretExists) {
    Write-Host "Creating local campusguard-secrets in Minikube..." -ForegroundColor Yellow
    kubectl create secret generic campusguard-secrets `
        --namespace=campusguard `
        --from-literal=DB_PASSWORD="local_k8s_db_password" `
        --from-literal=MYSQL_ROOT_PASSWORD="local_k8s_root_password" `
        --from-literal=JWT_SECRET="local_k8s_jwt_secret_change_for_prod_32chars"
}

kubectl apply -f devops/kubernetes/mysql.yaml
kubectl apply -f devops/kubernetes/deployment.yaml
kubectl apply -f devops/kubernetes/service.yaml

Write-Host "`nWaiting for pods in namespace 'campusguard'..." -ForegroundColor Cyan
kubectl get pods -n campusguard
Write-Host "`nRun 'minikube service campusguard-frontend -n campusguard' to open the app." -ForegroundColor Green
