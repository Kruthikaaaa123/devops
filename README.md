# CampusGuard — Smart Campus Incident Reporting and Management System

CampusGuard is an end-to-end full-stack web application and secure multi-stage DevOps CI/CD showcase built for campus issue reporting, QR-based location identification, role-based complaint resolution, Kubernetes orchestration, and Prometheus + Grafana observability.

---

## 1. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, JavaScript (ES6), Bootstrap 5, QRCode.js |
| **Backend** | Node.js, Express.js, REST APIs, Multer (file uploads), bcryptjs, JWT, prom-client |
| **Database** | MySQL Community Edition 8.0+, `mysql2` (parameterized queries), MySQL Workbench |
| **Testing** | Jest, Supertest, Postman (`postman/CampusGuard.postman_collection.json`) |
| **CI/CD & Security** | Git, GitHub, GitHub Actions, SonarQube Community Build, Trivy |
| **Containers & Orchestration** | Podman (Docker-compatible OCI images), Docker Hub, Minikube, Kubernetes (`kubectl`) |
| **Monitoring** | Prometheus, Grafana OSS, Node Exporter |

---

## 2. Architecture Diagrams

### 2.1 Multi-Stage CI/CD Pipeline Architecture

```text
Developer (VS Code / Antigravity IDE)
   |  (git add, git commit)
   v
Git Commit
   |  (git push origin main)
   v
GitHub Repository
   |  (Webhook trigger on push / pull_request to main)
   v
GitHub Actions (.github/workflows/ci-cd.yml)
   |
   v
Dependency Installation (Node.js 20 + npm ci + cache)
   |
   v
Automated Testing (Jest + Supertest + JUnit & Coverage reports)
   |
   v
SonarQube Code Quality (SonarQube Community Build + sonar-project.properties)
   |
   v
Trivy Security Scanning (FS/Dependency & Container Image CRITICAL/HIGH gate)
   |
   v
Podman Image Build (devops/Dockerfile & devops/Dockerfile.frontend, non-root user)
   |
   v
Docker Hub (Tagged & pushed via GitHub Secrets after checks pass)
   |
   v
Minikube / Kubernetes (devops/kubernetes/*.yaml -> Namespace, ConfigMap, Secret, MySQL, Services)
   |
   v
Prometheus (Scrapes backend /metrics + Node Exporter :9100)
   |
   v
Grafana Dashboard (Provisioned CampusGuard Application & System Dashboard)
```

### 2.2 Application & Monitoring Relationship Architecture

```text
+-----------------------------------------------------------------------+
|                           CAMPUS USERS                                |
|        Students (QR Scan)  |  Faculty  |  Administrators              |
+-----------------------------------------------------------------------+
                                  |
                                  v  HTTP / HTTPS (Port 8080 / 30080)
+-----------------------------------------------------------------------+
|  FRONTEND (HTML5 + CSS3 + JS + Bootstrap 5 + QRCode.js)               |
|  - Landing & QR Gallery     - Student / Faculty / Admin Dashboards    |
|  - Incident Report + Upload - Public Complaint Tracker                |
+-----------------------------------------------------------------------+
                                  |
                                  v  REST API + JWT + Multer (Port 5000)
+-----------------------------------------------------------------------+
|  BACKEND (Node.js + Express.js)                                       |
|  - /api/auth/*     - /api/incidents/*   - /api/departments            |
|  - /api/locations  - /api/admin/*       - /api/health                 |
|  - /metrics (prom-client Prometheus exporter)                         |
+-----------------------------------------------------------------------+
          |                                           ^
          v  mysql2 (Parameterized SQL, Port 3306)    |  Scrape /metrics (15s)
+---------------------------+             +-----------------------------+
|  MYSQL DATABASE           |             |  PROMETHEUS                 |
|  (campusguard schema)     |             |  (devops/prometheus/)       |
|  - departments            |             +-----------------------------+
|  - users                  |                         ^
|  - staff                  |                         |  Scrape :9100
|  - campus_locations       |             +-----------------------------+
|  - incidents              |             |  NODE EXPORTER              |
|  - incident_updates       |             |  (CPU, Memory, Host Metrics)|
+---------------------------+             +-----------------------------+
                                                      |
                                                      v
                                          +-----------------------------+
                                          |  GRAFANA OSS (Port 3000)    |
                                          |  Provisioned Dashboards     |
                                          +-----------------------------+
```

---

## 3. REST API Endpoints

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new student account |
| `POST` | `/api/auth/login` | Public | Login (Student / Faculty / Admin) and receive JWT |
| `GET` | `/api/auth/profile` | Authenticated | Get logged-in user profile |
| `POST` | `/api/incidents` | Authenticated | Create incident with optional image upload (`image` field) |
| `GET` | `/api/incidents` | Authenticated | List incidents (role-scoped: student own, faculty dept, admin all) |
| `GET` | `/api/incidents/track/:code` | Public | Track complaint & timeline by unique `CG-YYYY-XXXXXX` code |
| `GET` | `/api/incidents/:id` | Authenticated | Get full incident details + update history |
| `PUT` | `/api/incidents/:id` | Owner/Faculty/Admin | Update incident details |
| `DELETE` | `/api/incidents/:id` | Admin / Owner (Pending) | Delete incident |
| `PUT` | `/api/incidents/:id/assign` | Admin | Assign department and maintenance staff |
| `PUT` | `/api/incidents/:id/status` | Admin / Faculty | Update status (`Pending`, `In Progress`, `Resolved`, `Rejected`) & notes |
| `GET` | `/api/departments` | Public | List campus departments |
| `POST` | `/api/departments` | Admin | Create new department |
| `GET` | `/api/locations` | Public | List QR-coded campus locations |
| `GET` | `/api/admin/users` | Admin | List registered users |
| `PUT` | `/api/admin/users/:id` | Admin | Update user role or active status |
| `GET` | `/api/admin/staff` | Admin / Faculty | List support staff |
| `GET` | `/api/admin/analytics` | Admin / Faculty | Get summary KPIs, status, category, and department charts |
| `GET` | `/api/health` | Public | Service and MySQL connectivity health check |
| `GET` | `/metrics` | Public | Prometheus metrics (`campusguard_*` + Node.js metrics) |

---

## 4. Running Requirements (Windows PowerShell & GUI Steps)

> **Important Distinction:**
> - **Local Machine Commands** run in your Windows PowerShell terminal.
> - **GitHub Actions Commands** execute automatically on GitHub's Linux runners inside `.github/workflows/ci-cd.yml` when you push to `main`.

### A. Running the Database (Connecting MySQL)
1. Install **MySQL Community Server 8.0+** and **MySQL Workbench** (free Community Edition).
2. Create the database, user, schema, and sample data using **MySQL Workbench** (GUI) or PowerShell:
   - **GUI Steps (MySQL Workbench):**
     1. Open MySQL Workbench and connect to your local MySQL instance as `root`.
     2. Create a dedicated user (or use `File -> Open SQL Script`):
        ```sql
        CREATE USER IF NOT EXISTS 'campusguard_user'@'localhost' IDENTIFIED BY 'change_this_db_password';
        GRANT ALL PRIVILEGES ON campusguard.* TO 'campusguard_user'@'localhost';
        FLUSH PRIVILEGES;
        ```
     3. Open and execute `database/schema.sql`.
     4. Open and execute `database/sample-data.sql`.
   - **PowerShell CLI Alternative (if `mysql.exe` is in PATH):**
     ```powershell
     mysql -u root -p < database/schema.sql
     mysql -u root -p < database/sample-data.sql
     ```

### B. Running the Backend (Local Machine)
1. Copy `.env.example` to `backend\.env` and fill in your local MySQL password and JWT secret:
   ```powershell
   Copy-Item .env.example backend\.env
   notepad backend\.env
   ```
2. Install dependencies and start the Express server (use `npm.cmd` on PowerShell if script execution policy blocks `npm.ps1`):
   ```powershell
   cd backend
   npm.cmd install
   npm.cmd start
   ```
3. Verify backend health:
   ```powershell
   Invoke-RestMethod http://localhost:5000/api/health
   ```

### C. Running the Frontend (Local Machine)
Keep the frontend completely separate from the backend:
```powershell
cd frontend
npx.cmd http-server -p 8080 -c-1
```
*(Alternatively, use the VS Code **Live Server** extension on port `8080`, or Python: `python -m http.server 8080` inside `frontend/`.)*
Open `http://localhost:8080` in your browser.

### D. Running API Tests Using Postman & Jest
- **Automated Jest + Supertest Suite (Local Machine):**
  ```powershell
  cd backend
  npm.cmd test
  ```
- **Postman (GUI):**
  1. Open Postman -> Click **Import** -> Select `postman/CampusGuard.postman_collection.json`.
  2. Set collection variable `baseUrl` = `http://localhost:5000`.
  3. Run `POST Student Login` or `POST Admin Login` (test scripts automatically store `token` / `adminToken`).
  4. Execute `POST Create Incident`, `GET List Incidents`, `PUT Assign Department & Staff`, and `GET Health Check`.

### E. Running SonarQube Locally
1. Start a local SonarQube Community Build container (requires Podman or Docker):
   ```powershell
   podman run -d --name sonarqube -p 9000:9000 sonarqube:community
   # Or with Docker:
   # docker run -d --name sonarqube -p 9000:9000 sonarqube:community
   ```
2. **GUI Steps:** Open `http://localhost:9000` (default login `admin` / `admin`, change password), create a project key `campusguard`, and generate a project token.
3. Run the scanner from project root (requires `sonar-scanner` CLI or container):
   ```powershell
   sonar-scanner -D"sonar.host.url=http://localhost:9000" -D"sonar.token=<YOUR_SONAR_TOKEN>"
   ```
4. For **GitHub Actions**, add repository secrets `SONAR_HOST_URL` and `SONAR_TOKEN` in **GitHub Repo -> Settings -> Secrets and variables -> Actions**.

### F. Running Trivy Scans (Local Machine)
```powershell
# Filesystem & dependency vulnerability scan
trivy fs . --scanners vuln,misconfig,secret --severity HIGH,CRITICAL --ignore-unfixed

# Or run the helper script (scans FS + container image if built):
.\devops\scripts\run-trivy.ps1
```

### G. Building the Container Images Using Podman
```powershell
# Using Podman (recommended in stack; if Podman is not installed on Windows, use podman.exe via WSL or Docker CLI)
podman build -f devops/Dockerfile -t campusguard-backend:latest .
podman build -f devops/Dockerfile.frontend -t campusguard-frontend:latest .

# Helper script (auto-detects Podman or Docker):
.\devops\scripts\build-podman.ps1
```

### H. Pushing the Images to Docker Hub
- **Local Machine:**
  ```powershell
  podman login docker.io
  podman tag campusguard-backend:latest docker.io/<DOCKERHUB_USERNAME>/campusguard-backend:latest
  podman push docker.io/<DOCKERHUB_USERNAME>/campusguard-backend:latest
  podman tag campusguard-frontend:latest docker.io/<DOCKERHUB_USERNAME>/campusguard-frontend:latest
  podman push docker.io/<DOCKERHUB_USERNAME>/campusguard-frontend:latest
  ```
- **GitHub Actions (Automated Stage 7):** Add `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (Docker Hub Access Token) to **GitHub Repository Secrets**.

### I. Starting Minikube (Local Machine)
```powershell
minikube start --driver=docker
minikube status
```

### J. Deploying the Kubernetes Resources
1. Load locally built images into Minikube (or use your Docker Hub image in `devops/kubernetes/deployment.yaml`):
   ```powershell
   minikube image load campusguard-backend:latest
   minikube image load campusguard-frontend:latest
   ```
2. Apply manifests and create secrets:
   ```powershell
   .\devops\scripts\deploy-minikube.ps1
   ```
3. Initialize MySQL schema inside the Kubernetes MySQL pod (first time only):
   ```powershell
   $mysqlPod = kubectl get pod -n campusguard -l app=campusguard-mysql -o jsonpath="{.items[0].metadata.name}"
   Get-Content database/schema.sql | kubectl exec -i -n campusguard $mysqlPod -- mysql -u root -plocal_k8s_root_password
   Get-Content database/sample-data.sql | kubectl exec -i -n campusguard $mysqlPod -- mysql -u root -plocal_k8s_root_password
   ```
4. Access the application via Kubernetes Service:
   ```powershell
   minikube service campusguard-frontend -n campusguard
   ```

### K. Starting Prometheus and Grafana
Run the full containerized stack (MySQL + Backend + Frontend + Prometheus + Node Exporter + Grafana) with `podman-compose` or `docker compose`:
```powershell
cd devops
podman-compose up -d --build
# Or with Docker Compose:
# docker compose -f podman-compose.yml up -d --build
```
- **Prometheus:** `http://localhost:9090` -> Go to **Status -> Targets** to verify `campusguard-backend` (`UP`) and `node-exporter` (`UP`).
- **Grafana OSS:** `http://localhost:3000` (default login `admin` / `admin`) -> Open **Dashboards -> CampusGuard -> CampusGuard Application & System Monitoring**.

### L. Verifying the Complete Application
1. `http://localhost:8080` — CampusGuard Frontend + QR Gallery
2. `http://localhost:5000/api/health` — JSON `{ "status": "UP", "database": "connected" }`
3. `http://localhost:5000/metrics` — Prometheus exposition format
4. `http://localhost:9090/targets` — Prometheus scrape targets
5. `http://localhost:3000` — Grafana dashboard

---

## 5. FACULTY DEMONSTRATION GUIDE

### Local Demo Accounts (from `database/sample-data.sql`)
> **Security Note:** These sample accounts are strictly for local academic demonstration and should never be used in production.

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@campus.edu` | `Student@123` |
| **Faculty** | `faculty@campus.edu` | `Faculty@123` |
| **Administrator** | `admin@campus.edu` | `Admin@123` |

---

### DEMO 1: APPLICATION (End-to-End Full-Stack Workflow)
1. Open `http://localhost:8080` (`index.html`). Show the Campus Location QR Codes generated dynamically via `QRCode.js` (Computer Science Lab, Library, Canteen, etc.).
2. Click **Login** (`login.html`), select the Student demo account (`student@campus.edu` / `Student@123`), and sign in.
3. From the Student Dashboard, click **Report New Incident** (or click **Simulate QR Scan** on *Computer Science Lab* to demonstrate automatic location detection in `report-incident.html?location=computer-science-lab`).
4. Fill in title, select category (`IT & Network`) and priority (`High`), write a description, upload an incident photograph (`.jpg`/`.png`), and click **Submit Incident Report**.
5. **Expected Result (Student Submit):** A confirmation modal displays a unique Complaint ID (e.g. `CG-2026-A1B2C3`). Clicking **Track Complaint** shows status `Pending` in the stepper.
6. Log out and sign in as **Administrator** (`admin@campus.edu` / `Admin@123`) on `admin-dashboard.html`.
7. View the KPI cards and HTML5 Canvas charts, locate the newly reported complaint, click **Assign**, select `IT & Network Support` and staff member `Ramesh Verma`, and submit.
8. Click **Update**, change status to `Resolved`, enter resolution notes and an administrator comment, and save.
9. Log back in as the **Student** (`student@campus.edu`) and open the complaint details modal.
10. **Expected Result (Student Update View):** The complaint status now shows `Resolved`, assigned department/staff are visible, and the chronological timeline shows the administrator's assignment and resolution comments.

---

### DEMO 2: DATABASE (MySQL Persistence Verification)
1. Open **MySQL Workbench** and connect to your local MySQL server.
2. Expand the `campusguard` schema in the left Navigator pane.
3. Run:
   ```sql
   USE campusguard;
   SELECT id, name, email, role FROM users;
   SELECT id, complaint_code, title, status, location_id, department_id, image_path, created_at FROM incidents ORDER BY id DESC;
   SELECT * FROM incident_updates ORDER BY created_at DESC LIMIT 10;
   ```
4. **Expected Result:** The newly submitted complaint from DEMO 1 appears in `incidents` with its unique `complaint_code`, uploaded `image_path`, `department_id`, and `Resolved` status, and every status transition is recorded in `incident_updates`.

---

### DEMO 3: DEVOPS PIPELINE (Automated GitHub Actions CI/CD)
1. Make a small, safe code or documentation change in VS Code (for example, updating a status label or adding a unit test).
2. Commit and push to GitHub:
   ```powershell
   git add .
   git commit -m "chore: demonstrate automated CampusGuard CI/CD pipeline"
   git push origin main
   ```
3. Open your GitHub repository in the browser -> click the **Actions** tab.
4. Click the running **CampusGuard Secure Multi-Stage CI/CD Pipeline** workflow.
5. Walk faculty through each job and stage:
   - **Stages 1–3 (`build-and-test`):** Checks out code, caches & installs Node dependencies (`npm ci`), runs all Jest + Supertest unit/API integration tests, and uploads `junit.xml` and `coverage/` artifacts.
   - **Stage 4 (`code-quality`):** Runs **SonarQube Community Build** analysis on `backend/` and `frontend/` (when `SONAR_HOST_URL` & `SONAR_TOKEN` secrets are configured).
   - **Stage 5 (`security-fs-scan`):** Runs **Trivy** filesystem & dependency scan failing on `CRITICAL,HIGH` vulnerabilities.
   - **Stages 6–7 (`container-build-scan-push`):** Installs Podman, builds multi-stage non-root container images (`devops/Dockerfile` & `devops/Dockerfile.frontend`), exports and scans the image with Trivy, and pushes tagged images to **Docker Hub** using GitHub Secrets.
   - **Stages 8–9 (`verify-k8s-and-monitoring`):** Validates all Kubernetes YAML manifests (`devops/kubernetes/*.yaml`) with `kubeconform`, checks Prometheus config with `promtool`, and validates the Grafana dashboard JSON.
6. Open **Docker Hub** in the browser to show the newly pushed `campusguard-backend` and `campusguard-frontend` tags.
7. Run `kubectl get all -n campusguard` in PowerShell to show the live **Minikube Kubernetes** deployment, pods, and services.
8. **Expected Result:** Every configured stage completes with green checkmarks, test/coverage artifacts are downloadable, Docker Hub displays the new image tag, and Kubernetes pods report `Running` (`1/1 Ready`).

---

### DEMO 4: MONITORING (Prometheus & Grafana OSS)
1. Start the monitoring stack (`cd devops; docker compose -f podman-compose.yml up -d` or `podman-compose up -d`).
2. Open **Prometheus** at `http://localhost:9090` -> click **Status -> Targets**.
   - **Expected Result:** Both `campusguard-backend` (`http://campusguard-backend:5000/metrics`) and `node-exporter` (`http://node-exporter:9100/metrics`) show State **`UP`**.
3. Run a few API requests (refresh dashboard or run Postman collection) and open `http://localhost:5000/metrics` to show live `campusguard_http_requests_total` and `campusguard_incidents_created_total` counters incrementing.
4. Open **Grafana OSS** at `http://localhost:3000` -> navigate to **Dashboards -> CampusGuard -> CampusGuard Application & System Monitoring**.
   - **Expected Result:** Panels display Backend Health (`UP`), API Request Rate, Incidents Created, Backend Resident Memory, HTTP Requests by Method & Status, p95 Latency, and Host CPU/Memory utilization from Node Exporter.
5. **Explanation for Faculty:** Explain how spike detection in p95 latency, sudden `5xx` error rate jumps, memory leaks (`campusguard_process_resident_memory_bytes`), or host CPU saturation allow engineers to detect and mitigate outages before users are impacted.
