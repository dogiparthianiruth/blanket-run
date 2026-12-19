# Blanket Run

**Donate warmth. Deliver hope.** Blanket Run connects winter-supply donors, shelters and delivery volunteers through one role-based platform.

This is a hackathon-ready full-stack starter project using HTML/CSS/vanilla JavaScript on the frontend and AWS serverless services on the backend.

## Project structure

```text
blanket-run/
├── README.md
├── .gitignore
├── frontend/
│   ├── index.html
│   ├── donor.html
│   ├── shelter.html
│   ├── volunteer.html
│   ├── style.css
│   ├── config.js
│   ├── api.js
│   ├── auth-ui.js
│   ├── common.js
│   ├── donor.js
│   ├── shelter.js
│   ├── volunteer.js
│   └── README.md
└── backend/
    ├── template.yaml
    ├── requirements.txt
    ├── README.md
    ├── API_CONTRACT.md
    ├── .gitignore
    ├── src/
    │   ├── app.py
    │   ├── domain.py
    │   └── requirements.txt
    └── tests/
        ├── test_api_views.py
        └── test_domain.py
```

## Technology

- Frontend: HTML, CSS, JavaScript
- Hosting (planned): AWS Amplify Hosting
- Authentication: Amazon Cognito User Pools
- API: Amazon API Gateway HTTP API
- Compute: AWS Lambda, Python 3.13
- Database: Amazon DynamoDB (on-demand billing)
- Scheduled recovery: Amazon EventBridge schedule
- Infrastructure: AWS SAM / CloudFormation

## User journeys

**Donor:** register → create donation → view donation status → follow delivery progress.

**Shelter:** register with shelter profile → submit a supply request → view available supplies and request status.

**Volunteer:** register → view approximate delivery task details → claim one task → see exact route → update `picked_up` → `in_transit` → `delivered`.

Compatible donations and requests are automatically matched. A delivery task is created for each allocated portion. Partial quantities are supported.

## Important setup order

1. Open the project in VS Code and inspect the files.
2. Preview the frontend using Live Server. This shows the UI, but backend actions are not live yet.
3. Install Python, AWS CLI and AWS SAM CLI using the backend README.
4. Run the local Python tests and validate the SAM template.
5. Review your AWS billing alerts and choose the AWS region.
6. Deploy the backend only after the validation step.
7. Copy the API URL output into `frontend/config.js`.
8. Host the frontend (for example, with AWS Amplify Hosting) and update the backend CORS origin to the hosted URL.

**Default AWS region:** `ap-south-1` (Mumbai). This project does not create any cloud resources just by extracting the ZIP or running the local frontend/tests.

## Local backend tests (Windows PowerShell)

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python -m compileall src tests
```

If PowerShell blocks activation, run this in the current terminal session:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

## Security notes

- The frontend stores the Cognito ID token in `sessionStorage` for this demo.
- Cognito JWT validation is configured at API Gateway.
- The backend derives identity and role from verified JWT claims; it does not trust user IDs or roles supplied in request JSON.
- Role and ownership checks are enforced in the backend. Client-side dashboard guards are for navigation only.
- DynamoDB transactions protect allocation, claim and delivery-counter updates against competing requests.
- Volunteers see approximate pickup/destination information before claiming. Exact route details are returned only to the volunteer who successfully claims the task.
- The demo registration flow auto-verifies email accounts for ease of judging. Add real email verification, stronger password rules, abuse controls, pagination and token refresh before production use.

## Status

This repository contains the complete local project files. It has not been deployed to your AWS account. Passing local tests does not prove that cloud integration, permissions, Cognito configuration or live API flows are fully working; perform the cloud integration checks after deployment.
