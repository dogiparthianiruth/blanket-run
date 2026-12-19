# Blanket Run

**Donate warmth. Deliver hope.**

Blanket Run connects winter-supply donors, shelters and delivery volunteers on one platform. A donor lists items, a shelter posts a request, the system matches them automatically, and a volunteer claims and completes the delivery — with every status update visible to all three parties in real time.

Built for **WeMakeDevs Winter Hacks 2026**.

---

## Quick start (local development)

You need **Python 3.11+** and a modern browser. No AWS account, no Docker, no extra tooling.

### 1 — Set up the Python environment

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install flask flask-cors boto3
```

If PowerShell blocks the activation script, run this first (applies to the current terminal only):

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

### 2 — Start the backend

```powershell
# From the backend/ directory, with the venv active:
python local_server.py
```

You should see:

```
✅  Blanket Run local server starting on http://localhost:5000
   Database: ...\backend\blanket_run_local.db
   Press Ctrl+C to stop.
```

The SQLite database file is created automatically on first start. Leave the terminal open.

### 3 — Open the frontend

Open `frontend/index.html` in your browser. The simplest way is the **Live Server** extension in VS Code (right-click → *Open with Live Server*). You can also just double-click the file — it works as a plain `file://` URL because the backend serves CORS headers for `*`.

> `frontend/config.js` already points to `http://localhost:5000`. No changes needed for local dev.

### 4 — Create accounts and explore

1. Click **Create a free account** on the landing page.
2. Register as a **Donor** — log in and add a donation.
3. Register as a **Shelter** — log in and submit a request for the same item type.
4. The system matches them automatically within seconds.
5. Register as a **Volunteer** — log in and claim the delivery task.
6. Progress the task: Picked Up → In Transit → Delivered.
7. Refresh the donor and shelter dashboards to see the updated status.

---

## Project structure

```
blanket-run/
├── README.md
├── .gitignore
│
├── frontend/                     # Pure HTML/CSS/JS, no build step
│   ├── index.html                # Landing page + auth modal
│   ├── donor.html / donor.js     # Donor dashboard
│   ├── shelter.html / shelter.js # Shelter dashboard
│   ├── volunteer.html / volunteer.js  # Volunteer dashboard
│   ├── style.css                 # Design system (winter theme)
│   ├── config.js                 # ← set API_BASE here
│   ├── api.js                    # Thin fetch wrapper; all backend calls go here
│   ├── auth-ui.js                # Landing page auth modal + live stats
│   └── common.js                 # Shared UI helpers (badge, alert, guard…)
│
└── backend/
    ├── local_server.py           # ← LOCAL DEV: Flask + SQLite server
    ├── blanket_run_local.db      # SQLite database (created on first run)
    ├── src/
    │   ├── app.py                # AWS Lambda handler (production)
    │   └── domain.py             # Pure domain logic (shared by both)
    ├── tests/
    │   ├── test_domain.py        # Domain unit tests
    │   └── test_api_views.py     # Task privacy + claim idempotency tests
    ├── template.yaml             # AWS SAM / CloudFormation template
    └── requirements.txt          # boto3 (AWS runtime dependency)
```

---

## Running the tests

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m unittest discover -s tests -v
```

Expected output: **8 tests, 0 failures, 0 errors.**

The tests cover:

| Test file | What it checks |
|---|---|
| `test_domain.py` | Donation / request status transitions, quantity validation, pickup area privacy |
| `test_api_views.py` | Task address privacy before/after claim, idempotent retry, duplicate-claim rejection (409) |

---

## API reference

All endpoints are served at `http://localhost:5000` locally and at the API Gateway URL in production.

### Public (no token required)

| Method | Path | Description |
|---|---|---|
| `POST` | `/auth/register` | Create a donor, shelter or volunteer account |
| `POST` | `/auth/login` | Log in; returns `idToken` and user object |
| `GET` | `/stats` | Live platform statistics |

### Authenticated (Bearer token required)

| Method | Path | Roles | Description |
|---|---|---|---|
| `GET` | `/me` | all | Current user profile |
| `GET` | `/donations` | donor, shelter | Donor: own donations. Shelter: available (unmatched) supply listings |
| `POST` | `/donations` | donor | Create a donation |
| `GET` | `/donations/{id}` | donor, shelter | Get one donation |
| `PATCH` | `/donations/{id}/status` | donor | Cancel an unmatched donation (`{"status":"cancelled"}`) |
| `GET` | `/requests` | shelter | List own requests |
| `POST` | `/requests` | shelter | Create a supply request |
| `GET` | `/requests/{id}` | shelter | Get one request |
| `PATCH` | `/requests/{id}/status` | shelter | Cancel an unmatched request |
| `GET` | `/tasks/available` | volunteer | List unclaimed tasks (approximate locations) |
| `GET` | `/tasks/mine` | volunteer | List own claimed/completed tasks (full addresses) |
| `POST` | `/tasks/{id}/claim` | volunteer | Atomically claim a task |
| `PATCH` | `/tasks/{id}/status` | volunteer | Advance: `picked_up` → `in_transit` → `delivered` |

### Status progressions

```
Donation:  available → claimed → in_transit → delivered  (or cancelled)
Request:   pending   → matched → in_transit → fulfilled  (or cancelled)
Task:      available → assigned → picked_up → in_transit → delivered
```

---

## Architecture

### Local development

```
Browser (file:// or Live Server)
    │  fetch()  │  Bearer JWT
    ▼
Flask (local_server.py : 5000)
    │  sqlite3
    ▼
blanket_run_local.db  (single file, persists across restarts)
```

**Authentication:** HS256 JWT signed with a secret generated on first `init_db()` and stored in the `config` table. PBKDF2-HMAC-SHA256 (260 000 iterations) for password storage. No external auth service required.

**Duplicate-claim prevention:** `_db_lock` (a `threading.Lock`) combined with an `UPDATE … WHERE status='available' AND volunteer_id IS NULL` and a `changes()` check ensures exactly one volunteer can claim each task, even under concurrent requests.

**Automatic matching:** When a donation or request is created, the server immediately tries to pair it with compatible open records of the opposite type, ordered by urgency. Partial quantities are supported — a donation of 10 can match a request of 5, leaving 5 still available.

### Production (AWS — deploy when ready)

```
Browser
    │  HTTPS  │  Cognito JWT
    ▼
API Gateway HTTP API
    │  Lambda proxy
    ▼
Lambda (src/app.py)  ←── same domain logic as local
    ├── DynamoDB (four tables)
    └── Cognito User Pool (auth)
```

The production Lambda handler (`src/app.py`) and the local Flask server (`local_server.py`) both import from `src/domain.py` and implement the same API contract. Switching from local to production requires only updating `API_BASE` in `frontend/config.js`.

---

## Deploying to AWS

Prerequisites: AWS CLI configured, AWS SAM CLI installed, an AWS account with billing alerts set.

```powershell
cd backend
sam build
sam deploy --guided
```

`sam deploy --guided` will ask for a stack name and region (default `ap-south-1`). After deployment it prints:

```
ApiBaseUrl = https://xxxx.execute-api.ap-south-1.amazonaws.com
```

Paste that URL into `frontend/config.js`:

```js
window.BLANKET_CONFIG = {
  API_BASE: "https://xxxx.execute-api.ap-south-1.amazonaws.com",
  LOCAL_MODE: false,
};
```

Then host the `frontend/` folder via AWS Amplify Hosting, Netlify, or any static host, and update the `AllowedOrigin` SAM parameter to match the hosted URL.

---

## Security notes

- Passwords are hashed with PBKDF2-HMAC-SHA256 (260 000 iterations). Plaintext passwords are never stored or logged.
- JWTs are signed HS256 locally and RS256 (Cognito) in production. The backend validates every token server-side; the frontend role guard is navigation-only.
- Role and ownership checks are enforced per-request on the backend. A donor cannot see another donor's pickup address; a volunteer cannot advance another volunteer's task.
- Exact pickup and delivery addresses are returned only to the volunteer who successfully claimed the task (`reveal_address=True`). All other callers receive only the coarse locality.
- The local JWT secret is stored in the SQLite `config` table and is never written to source code or logs.
- For production use: add email verification, rate limiting, token refresh, pagination, and tighten the Cognito password policy before public launch.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Cannot reach the server` in the browser | Start the backend: `python local_server.py` |
| `API_BASE is not set` | Check `frontend/config.js` — `API_BASE` must be non-empty |
| Landing page stats show an info banner | Backend not running; start it and reload |
| `Please log in to continue` on a dashboard | Session expired or wrong role; log out and log in again |
| PowerShell blocks `.ps1` activation | Run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first |
| Port 5000 already in use | `$env:PORT=5001; python local_server.py` and update `config.js` |
| Want a fresh database | Stop the server, delete `backend/blanket_run_local.db`, restart |
