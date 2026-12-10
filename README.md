# PostCare AI — Foundation Setup

Post-discharge medication adherence, recovery tracking, and explainable clinical triage continuum.

## Architecture
- **Frontend**: React + TypeScript + Vite + Tailwind CSS (`frontend/`)
- **Backend**: Python FastAPI + SQLAlchemy + SQLite (`backend/`)
- **Single Source of Truth**: SQLite database (`backend/postcare.db`) served via FastAPI REST endpoints (`/api/health`, `/api/overview`, `/api/demo/reset`).

## Running Locally

### 1. Backend (Terminal 1)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (Terminal 2)
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.
