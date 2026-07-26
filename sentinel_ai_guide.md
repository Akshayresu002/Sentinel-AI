# SentinelAI - Complete Installation & User Guide
*Enterprise Cybersecurity Command Deck & Local AI Co-Pilot*

---

## Cover Page

**Product Name:** SentinelAI  
**Document Version:** 1.0.0-release  
**Purpose:** Client Installation, Configuration, and Daily Operations Guide  
**Target Audience:** Non-Technical Security Operations Center (SOC) Admins / Managers  
**Status:** Certified Production Ready  

> [!NOTE]
> This guide is designed for users with zero technical background. You do not need experience with command terminals, programming languages, or advanced database management. Following these step-by-step instructions will get your cybersecurity engine running in under 20 minutes.

---

## Table of Contents
1. [Section 1: Welcome](#section-1-welcome)
2. [Section 2: Before You Begin](#section-2-before-you-begin)
3. [Section 3: Downloading the Project](#section-3-downloading-the-project)
4. [Section 4: Installing Docker Desktop](#section-4-installing-docker-desktop)
5. [Section 5: Installing Ollama](#section-5-installing-ollama)
6. [Section 6: First Launch](#section-6-first-launch)
7. [Section 7: Automatic AI Setup](#section-7-automatic-ai-setup)
8. [Section 8: Opening SentinelAI](#section-8-opening-sentinelai)
9. [Section 9: How to Use SentinelAI (Practical Scenarios)](#section-9-how-to-use-sentinelai-practical-scenarios)
10. [Section 10: Daily Operational Workflow](#section-10-daily-operational-workflow)
11. [Section 11: Troubleshooting Playbooks](#section-11-troubleshooting-playbooks)
12. [Section 12: Frequently Asked Questions (50 FAQs)](#section-12-frequently-asked-questions-50-faqs)
13. [Section 13: Simple English Glossary](#section-13-simple-english-glossary)
14. [Section 14: Technical Appendix](#section-14-technical-appendix)

---

## Section 1: Welcome

### What is SentinelAI?
SentinelAI is an all-in-one local cybersecurity monitoring station. Think of it as a security guard for your network. It ingests activity reports (logs) from your servers, uses automated intelligence (Machine Learning) to flag suspicious anomalies, raises alert tickets, and leverages a built-in Local AI Copilot to guide you on how to resolve network attacks.

### What it Does for You:
1. **Monitors Activity**: Listens to server logs (logins, system processes, network connections) in real-time.
2. **Flags Anomaly Signatures**: Automatically separates normal work patterns from hacking attempts.
3. **Explains Threats**: Uses a local AI engine to write clear, plain-English summaries of what went wrong and how to fix it.
4. **Triggers Defenses**: Automatically recommends actions like blocking malicious IP addresses or isolating compromised systems.

### Who it is For:
*   Security Operations Center (SOC) managers and analysts.
*   System administrators seeking automated anomaly alerting.
*   Business executives requiring clean, compliance-ready PDF reporting of system threats.

### System Architecture Overview
```mermaid
graph TD
    UI[SOC Analyst Web UI] <-->|Real-time Data & Chats| API[FastAPI Gateway]
    API -->|Queue Jobs| Redis[(Redis Broker)]
    API -->|Save Events| DB[(PostgreSQL Database)]
    API <-->|AI Requests| Ollama[Ollama LLM Engine]
```

---

## Section 2: Before You Begin

Verify that your system meets the specifications below before launching installation.

### System Requirements Table

| Parameter | Minimum Requirement | Recommended Specification |
| :--- | :--- | :--- |
| **Operating System** | Windows 10 (64-bit) Home/Pro | Windows 11 Pro (64-bit) |
| **Processor (CPU)** | Intel Core i5 or AMD Ryzen 5 | Intel Core i7 / Apple M-series equivalent |
| **Memory (RAM)** | 8 GB RAM | 16 GB RAM or higher |
| **Available Storage** | 10 GB free space on SSD | 20 GB free space on NVMe SSD |
| **Internet Connection** | 10 Mbps (required for first-time downloads) | 50+ Mbps broadband |
| **Permissions** | Administrator Privileges on the host PC | Full Administrator Access |

> [!WARNING]
> Running SentinelAI on a computer with less than 8 GB of RAM will cause significant lag, and the AI Copilot features may fail to load due to high system load.

---

## Section 3: Downloading the Project

To download and extract the SentinelAI files to your system, follow this guide:

```text
Step 1: Open GitHub Link in Browser ➔ Step 2: Click Green "Code" Button ➔ Step 3: Choose "Download ZIP" ➔ Step 4: Extract Contents to Desktop
```

1. **Access the Repository**: Open your browser and navigate to the GitHub repository URL provided by your engineer.
2. **Download Code**: Locate the green **`Code`** button on the right-hand side of the page, click it, and select **`Download ZIP`**.
3. **Locate Download**: Find the downloaded file named `sentinel-ai-main.zip` in your system's `Downloads` folder.
4. **Extract ZIP File**: 
    *   Right-click `sentinel-ai-main.zip`.
    *   Select **`Extract All...`**.
    *   Set the extraction path to your Desktop or a dedicated workspace folder (e.g., `C:\Sentinel AI\`).
    *   Click **`Extract`**.

---

## Section 4: Installing Docker Desktop

Docker Desktop is the engine that runs SentinelAI inside small, isolated digital capsules called "containers". You do not need to install databases or web servers on your PC because Docker packages them automatically.

### Step-by-Step Installation:
1. **Download Installer**: Visit the [Docker Desktop Official Download Page](https://www.docker.com/products/docker-desktop/) and click **`Download for Windows`**.
2. **Run Installer**: Double-click the downloaded file (usually named `Docker Desktop Installer.exe`).
3. **Configure Installation Options**:
    *   Ensure **`Use WSL 2 instead of Hyper-V (recommended)`** is checked.
    *   Ensure **`Add shortcut to desktop`** is checked.
    *   Click **`OK`**.
4. **Wait for Package Unpacking**: The installer will unpack files. This process takes 3–5 minutes.
5. **Restart Computer**: Once the installation completes, click **`Close and restart`**.
6. **Accept Terms**: Upon reboot, launch Docker Desktop from your desktop shortcut, and click **`Accept`** on the Service Agreement window.
7. **Verify Run State**: Look at the bottom-left corner of the Docker Desktop window. You should see a green bar indicating **`Engine Running`**.

---

## Section 5: Installing Ollama

Ollama is the local AI engine. It hosts and runs the artificial intelligence model on your PC, ensuring no corporate data or logs ever leave your local network.

### Step-by-Step Installation:
1. **Download Installer**: Visit the [Ollama Official Website](https://ollama.com/) and click **`Download`**, then select the Windows version.
2. **Run Installer**: Open the downloaded `OllamaSetup.exe` file.
3. **Launch Setup**: Click the **`Install`** button. The installation completes in under 30 seconds.
4. **Launch Application**: Click **`Finish`**. An Ollama icon (looks like a stylized llama face) will appear in your Windows taskbar system tray (bottom-right corner of your screen next to the clock).
5. **Verify Status**: Open your web browser and go to: `http://localhost:11434`. You should see the message: **`Ollama is running`**.

---

## Section 6: First Launch

Now we will launch the entire system.

1. **Open Command Terminal**:
    *   Press the `Windows Key` on your keyboard.
    *   Type `cmd` and press `Enter` to open the Command Prompt.
2. **Navigate to the Project Folder**:
    *   Type the following command (replace with your actual folder path) and press `Enter`:
        ```cmd
        cd "C:\Sentinel AI"
        ```
3. **Launch the Container Network**:
    *   Type this exact command and press `Enter`:
        ```cmd
        docker compose up --build
        ```

### Expected Output Log Breakdown:
*   `Building backend`: Docker is compiling the Python/FastAPI backend files.
*   `Building frontend`: Docker is compiling the React/TypeScript frontend files.
*   `sentinel_db | database system is ready`: The PostgreSQL database has successfully started.
*   `sentinel_redis | Ready to accept connections`: The Redis queue broker is live.
*   `sentinel_backend | Application startup complete`: The backend server is fully operational.

> [!TIP]
> The initial build downloads about 1.5 GB of system components. Depending on your internet speed, this process may take 5–10 minutes. Subsequent launches will load in under 10 seconds.

---

## Section 7: Automatic AI Setup

SentinelAI manages the local AI model automatically. You do not need to download models manually.

### How it Works:
1. When the backend container finishes loading, it automatically ping-tests the Ollama service running on your host machine.
2. If it detects that the model `qwen2.5:1.5b` is missing, it contacts the Ollama registry and starts pulling it down:
   ```text
   sentinel_backend | [INFO] sentinel_ai: Local AI model 'qwen2.5:1.5b' not found. Starting download...
   sentinel_backend | [INFO] Ollama Pulling: pulling manifest - 12.5%
   sentinel_backend | [INFO] Ollama Pulling: pulling layer - 45.2%
   ```
3. **Size & Network**: The model size is ~986 MB.
4. **Estimated Wait Time**: 1–3 minutes on standard broadband.
5. **Verification**: Once finished, you will see this log:
   ```text
   sentinel_backend | [INFO] sentinel_ai: Local AI model 'qwen2.5:1.5b' verified. Ready to use immediately.
   ```

---

## Section 8: Opening SentinelAI

Open your web browser (Google Chrome or Microsoft Edge recommended) and navigate to:
```text
http://localhost:5173
```

### Account Credentials

To access the system, you must log in:

*   **First-Time Use (Self-Registration)**: Click **`Register`** on the login page. Enter your details. The very first user to register on a clean database is automatically granted the **`Admin`** role.
*   **Subsequent Users**: Any subsequent user registration defaults to a read-only **`Viewer`** role for safety. Admins must promote them from the policy settings.

---

## Section 9: How to Use SentinelAI (Practical Scenarios)

### Scenario 1: Investigating Suspicious Logins
*   **Problem**: You notice a red badge count on the **`Incidents DB`** tab.
*   **Action**: Click the **`Incidents DB`** tab.
*   **Resolution**: Look at the incident table. If you see an entry titled `Threat Detected: Brute Force`, click **`Advise Me`**. The Local AI Copilot will read the auth log history, explain which username was targeted, and write a mitigation checklist.

### Scenario 2: Block Malicious IP Addresses
*   **Problem**: The log stream flags continuous connection failures from a foreign IP address.
*   **Action**: Select the incident from the database.
*   **Resolution**: Click **`Block IP`** or check the automated action column. SentinelAI triggers an API call that blocks the IP and saves the action in the **`Audit Log`**.

### Scenario 3: Registering a New Network Asset
*   **Action**: 
    1. Navigate to the **`Asset Matrix`** tab.
    2. Fill out the "Register Asset" form with the Asset Name, IP Address, OS, and Criticality.
    3. Click **`Register Asset`**.
*   **Outcome**: The asset is added to the system and monitored for future log patterns.

### Scenario 4: Seeding Simulation Data for Training
*   **Action**: Go to **`SOC Simulation Deck`** and click **`Seed Database Environment`**.
*   **Outcome**: The database immediately populates sample servers, user activity profiles, and triggers incident templates for practice.

### Scenario 5: Running a Threat Log Simulation
*   **Action**: Under **`SOC Simulation Deck`**, choose `auth` log type, select severity `critical`, input an IP, and click **`Inject Simulation Log`**.
*   **Outcome**: Watch the live terminal feed trigger alerts, and check the dashboard as metrics update dynamically.

### Scenario 6: Generating an Incident PDF Report
*   **Action**: Select any active incident in the database, view details, and click **`Print PDF Report`**.
*   **Outcome**: A printable, clean document containing the threat vector, risk metrics, and AI advisory notes opens in your PDF viewer.

### Scenario 7: Consulting the AI Copilot Chat
*   **Action**: Click **`Cognitive Copilot`** in the sidebar. Type: *"How do I secure port 22 on my Domain Controller?"* and hit Send.
*   **Outcome**: The Copilot responds with custom system instructions, commands, and security playbooks.

### Scenario 8: Exporting CSV Compliance Data
*   **Action**: Go to the incident list or assets matrix, and click **`Export to CSV`**.
*   **Outcome**: A spreadsheet-ready `.csv` file downloads immediately for external audit logging.

---

## Section 10: Daily Operational Workflow

Ensure stable operations by executing these checklists.

### Morning Checklists (09:00 AM)
*   [ ] Open Docker Desktop and verify the status bar is green.
*   [ ] Access the Dashboard at `http://localhost:5173`.
*   [ ] Confirm the header shows **`STREAM: CONNECTED`** and **`DB: POSTGRES`**.
*   [ ] Review the total active incident count.

### Afternoon Checklists (02:00 PM)
*   [ ] Inspect the Live Log Stream terminal for any sudden spike in traffic.
*   [ ] Run `Export CSV` for the previous 24 hours of log telemetry.
*   [ ] Verify the Local AI model status in the header (**`AI CLUSTERS: QWEN2.5`**).

### Incident Response Flowchart
```text
[Detection Triggered] ➔ [View Incident DB] ➔ [Click "Advise Me"] ➔ [Execute AI Checklist] ➔ [Change Status to Resolved]
```

---

## Section 11: Troubleshooting Playbooks

### Problem 1: Docker Desktop Won't Start
*   **Symptom**: Docker Desktop window is stuck on "Starting the Docker Engine..." or shows a red status bar.
*   **Cause**: WSL 2 (Windows Subsystem for Linux) is not updated or virtualization is disabled in your PC's BIOS.
*   **Solution**: Open command prompt as Administrator and run `wsl --update`. Restart your PC.

### Problem 2: Port Already in Use (Error: 8000 or 5173)
*   **Symptom**: Command prompt returns `port already in use` error when running `docker compose up`.
*   **Cause**: Another application (like Skype or an older backend run) is using the port.
*   **Solution**: Run `docker compose down` first, or restart Docker Desktop to close lingering container port mappings.

### Problem 3: AI Copilot shows "Offline" Warning
*   **Symptom**: Chat window shows: *"Error: Local AI Copilot is currently offline..."*
*   **Cause**: Ollama is not running in the Windows taskbar tray, or the port `11434` is blocked.
*   **Solution**: Double-click the Ollama icon on your desktop to launch it. Refresh the web page.

### Problem 4: Model Download Fails or Hangs
*   **Symptom**: Backend console outputs: `Failed to download AI model from Ollama` repeatedly.
*   **Cause**: Internet connection dropped, or disk space is full.
*   **Solution**: Verify you have at least 2 GB of free disk space and a stable network. The download will resume automatically.

### Problem 5: WebSocket Disconnected Error
*   **Symptom**: Sidebar console prints: `WEBSOCKET TUNNEL: Instantiating link...` indefinitely.
*   **Cause**: Backend server is restarting or building.
*   **Solution**: Wait 30 seconds for the backend rebuild to complete, then refresh your browser.

---

## Section 12: Frequently Asked Questions (50 FAQs)

#### 1. What does the "Sentinel" prefix mean?
It stands for guarding and monitoring system telemetry logs 24/7.

#### 2. Do I need an internet connection to use SentinelAI?
Only during the first-time setup to download the containers and model weights. Once installed, it runs 100% offline.

#### 3. Where is my security data stored?
All logs, assets, and incidents are stored locally on your own machine inside the PostgreSQL container. No data goes to the cloud.

#### 4. Why is the first load so slow?
Docker must download system packages and build the React frontend bundle. Subsequent launches are cached and run instantly.

#### 5. How do I stop the application?
In your command terminal, press `Ctrl + C` to shut down the containers.

#### 6. Will stopping the containers delete my incidents data?
No. The database uses persistent volumes (`postgres_data`), so your data is saved safely when you stop the services.

#### 7. How do I delete all data and start fresh?
Run `docker compose down -v`. This stops the containers and deletes the database volume.

#### 8. Can I change my role from Viewer to Admin?
Only another Admin can promote users by navigating to the "Users & Audits" panel and changing the role drop-down.

#### 9. Why does registration default to "Viewer"?
This prevents self-registered guest accounts from accessing, tampering with, or deleting security metrics.

#### 10. Does the AI Copilot send my data to OpenAI or Google?
No. The AI runs locally on your computer via Ollama. It does not send any telemetry data to external servers.

#### 11. Can I use a model other than qwen2.5:1.5b?
Yes, but the application is pre-configured and optimized for Qwen2.5's parameter size to save storage space.

#### 12. How much storage space does this project need?
Around 3.5 GB for Docker base containers and ~986 MB for the AI model weights.

#### 13. How do I back up my database?
Run the database backup script listed in the Appendix.

#### 14. What ports does SentinelAI use?
Port `8000` for the backend API gateway, and port `5173` for the frontend user dashboard.

#### 15. Can I run this on macOS or Linux?
Yes. The Docker setup is cross-platform.

#### 16. What is the "MITRE ATT&CK Matrix"?
It is a globally recognized database of hacking techniques. SentinelAI maps every threat to a specific MITRE code.

#### 17. How does the anomaly detector work?
It uses Isolation Forest machine learning to flag logs that look different from your average system logs.

#### 18. What is the difference between "Analyst" and "Admin" roles?
Analysts can manage incidents, view assets, and chat with the AI. Admins can do all that, plus modify user permissions and view audit trails.

#### 19. Can a "Viewer" run simulations?
No, the simulation deck is blocked for Viewers to avoid flooding the database.

#### 20. What database does SentinelAI use?
PostgreSQL 15-alpine.

#### 21. What queue manager is used?
Redis 7-alpine.

#### 22. What happens if the Redis container stops?
The log ingestion queue stops processing, and dashboard graphs will pause updates.

#### 23. How do I check if my GPU is being used by Ollama?
Right-click your Windows Taskbar, open Task Manager, and check if your dedicated GPU usage goes up when the AI responds.

#### 24. What is a "WebSocket"?
A continuous, open connection that pushes server data to the frontend browser instantly without reloading.

#### 25. Can I ingest real logs?
Yes, simply configure your servers to send HTTP POST JSON requests to the `/api/logs/ingest` endpoint.

#### 26. Why do I see a Passlib warning during tests?
It is a third-party Python library warning regarding future Python 3.13 changes and does not affect operation.

#### 27. What is JWT?
JSON Web Token. It is the secure digital ticket issued to you upon log in to verify your identity.

#### 28. How long does a log in session last?
60 minutes. You will need to log in again after it expires.

#### 29. Can I change the session expiration time?
Yes, by modifying the `ACCESS_TOKEN_EXPIRE_MINUTES` setting in the `.env` configuration file.

#### 30. How does the AI know how to explain an incident?
It reads the title, category, severity, logs, and asset criticality, then outputs an analysis.

#### 31. What is the "Risk Score"?
A composite rating from 0 to 100 based on threat severity, ML prediction confidence, and asset criticality.

#### 32. Can I run simulations concurrently?
Yes, the Redis queue processes concurrent simulation runs asynchronously.

#### 33. Why did the web page show "Network Error"?
The backend container is likely down or restarting. Run `docker compose ps` to check.

#### 34. Where can I find the API documentation?
Open `http://localhost:8000/docs` in your browser.

#### 35. Can I use the Swagger UI as a Viewer?
Yes, but you will only be allowed to trigger read-only API routes.

#### 36. How do I uninstall the project?
Follow the uninstall instructions in the Appendix.

#### 37. What is a "Playbook"?
A step-by-step containment check sheet used to mitigate incident escalation.

#### 38. How is the database initialized?
FastAPI automatically creates the PostgreSQL schema on startup.

#### 39. What version of Python is used?
Python 3.11-slim.

#### 40. What version of Node is used?
Node 20-slim.

#### 41. Can I run the project without Docker?
Yes, but it requires installing Python, Node, PostgreSQL, and Redis manually on your host machine.

#### 42. How does the system handle massive spikes in logs?
The Redis message broker queues incoming requests to prevent server memory crashes.

#### 43. Why is my AI Chat output cutting off?
Verify that your CPU isn't running at 100% capacity. Ollama output speed can throttle on limited hardware resources.

#### 44. Can I customize the warning sounds?
Warning sounds are built using web audio synthesizers and can be enabled or disabled in the UI.

#### 45. What is the "Isolation Forest" algorithm?
An unsupervised machine learning algorithm designed to identify anomalies by isolating outlier points.

#### 46. What is the "Random Forest" algorithm?
A supervised classifier that categorizes log sources into threat models.

#### 47. Why is my log stream showing generic actions?
The ingestion logs contain custom headers that default to generic status if uncategorized.

#### 48. How do I promote a user?
Log in as Admin, open "Users & Audits", select the user, choose "Admin" or "Analyst" in the dropdown, and save.

#### 49. Does the system support light mode?
No, the SOC deck uses a dark Cyber-Noir UI theme designed for long night-watch operations.

#### 50. Who do I contact for enterprise support?
Contact your designated integration partner or SentinelAI systems engineer.

---

## Section 13: Simple English Glossary

*   **Docker**: A program that packages applications into clean, self-contained boxes so they run the same on every PC.
*   **Container**: The virtual box created by Docker that runs a specific program (like a database).
*   **PostgreSQL**: A structured, local database system that stores security incidents and user accounts.
*   **Redis**: A message coordinator that queues log files in order, ensuring the system doesn't drop messages.
*   **WebSocket**: A constant communication bridge that lets the backend push data directly to your browser tab.
*   **Incident**: An alert ticket raised when a log event is categorized as anomalous or malicious.
*   **Threat**: Any suspicious pattern (such as dictionary login attacks) that poses a risk to server assets.
*   **Asset**: Any server, workstation, or system gateway registered on the network.
*   **Machine Learning (ML)**: Computer intelligence that learns from normal data and alerts on outliers.
*   **Random Forest**: An AI decision tree that categorizes threats into categories like Brute Force or Reconnaissance.
*   **Isolation Forest**: A machine learning model used to detect structural anomalies in network logs.
*   **Ollama**: A system that hosts local Large Language Models (LLMs) on your computer.
*   **LLM**: Large Language Model. An AI trained to read, write, and chat.
*   **Qwen**: The specific local AI model weights developed by Alibaba, optimized for resource-constrained systems.
*   **MITRE ATT&CK**: A global database cataloging real-world hacking styles and tactics.
*   **JWT**: JSON Web Token. A digital entry key proving you are logged in.
*   **RBAC**: Role-Based Access Control. Rules restricting views based on user levels (Admin, Analyst, Viewer).

---

## Section 14: Technical Appendix

### Terminal Commands Summary
*   **Start Application**: `docker compose up --build`
*   **Start in Background (Detach Mode)**: `docker compose up -d`
*   **Stop Application**: `docker compose down`
*   **Clean Database & Volumes**: `docker compose down -v`
*   **View Active Container Statuses**: `docker compose ps`
*   **View Container Log Streams**: `docker compose logs -f`

### Network Ports & Access Map
*   **Frontend Dashboard UI**: `http://localhost:5173`
*   **Backend Gateway API**: `http://localhost:8000`
*   **Swagger API Docs**: `http://localhost:8000/docs`
*   **Local Ollama Server**: `http://localhost:11434`
*   **PostgreSQL Database**: Port `5432`
*   **Redis Message Broker**: Port `6379`

### Database Backup Procedure
To export a copy of the database to your host machine:
```cmd
docker exec -t sentinel_db pg_dumpall -c -U postgres > C:\Sentinel_AI_Backups\backup.sql
```

### Database Restore Procedure
To restore a database backup:
```cmd
docker exec -i sentinel_db psql -U postgres < C:\Sentinel_AI_Backups\backup.sql
```
