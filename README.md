# REACH — Recovery, Engagement, Adherence, Continuity & Health

Hackathon-ready post-discharge patient recovery, medication adherence, gamification, and care-coordination prototype built on **React + TypeScript + Vite + Tailwind CSS v4** and **Python FastAPI + SQLAlchemy + SQLite**.

> **Prototype Disclaimer:** REACH is a hackathon prototype using **fictional demo patients only** (`Sunita Patil`, `Ramesh Kulkarni`, `Ananya Deshmukh`). Role switching is a **simulated demonstration** (not production authentication), red-flag rules are **illustrative (not clinically validated)**, notifications are **in-app only**, rewards are **simulated**, and pharmacy referral cards (such as Tata 1mg) are **Demo / Unconfirmed Partnerships**.

---

## Architecture Overview

1. **REACH Care**
   - Patient & caregiver/family relationship profiles (supporting both Family and Non-Family Caregivers with separate linked family contacts).
   - 5-section hospitalization & discharge profiles.
   - Daily recovery & symptom check-ins, discharge-derived recovery tasks, and illustrative procedure-aware red-flag detection with immediate patient emergency guidance.
   - Follow-up appointment scheduling with automatic in-app pre-appointment and day-of reminders (date, time, hospital, doctor, location).
   - Comprehensive **Doctor Follow-Up Summary** consolidating longitudinal recovery, adherence, red flags, appointments, and care team observations.
2. **REACH Adhere**
   - Clinician-authored digital prescription lifecycle (`Draft` → `Pending Approval` → `Approved` / `Rejected` with mandatory reason, immutable approved plans with versioning, and approval history).
   - Daily medication schedules & in-app reminders generated **strictly from Approved plans**.
   - Patient actions (`Taken`, `Snooze`, `Unable to Take` with reason — never penalized), independent Caregiver confirmation (`Witnessed` / `Assisted` / `Not Witnessed` with preserved discrepancies), and missed-dose alerts routed strictly to Patient & Caregiver/Family (never Doctors).
   - Safety-bounded **Gamification & Reward Engine** (idempotent points, daily streaks, achievements, simulated reward catalogue).
3. **REACH Connect**
   - Fictional doctor, hospital, diagnostic centre, and clinic discovery.
   - Fictional pharmacy discovery and Approved-prescription medicine availability checker (no autonomous medication substitution).
   - Clearly labeled `Demo / Unconfirmed Partnership` example referral cards.

*(Note: REACH Cover / insurance has been permanently removed from project scope.)*

---

## Five Simulated Role Workspaces

- **Patient**: Welcome dashboard, recovery tasks, daily symptom check-in, immediate emergency guidance, medication schedule (`Taken` / `Snooze` / `Unable to Take`), adherence history, streaks/points/badges/simulated rewards, appointments, REACH Connect, and in-app notifications.
- **Caregiver**: Linked patient overview, Family vs. Non-Family Caregiver & separate family contact settings, independent medication confirmation (`Witnessed` / `Assisted` / `Not Witnessed`), missed-dose & red-flag alert feeds, appointments, and caregiver observations.
- **Doctor**: Clinic Dashboard (overview metrics, search & risk filters), 5-section Patient Profile, **Doctor Follow-Up Summary**, and REACH Adhere prescription creation, submission, approval, rejection, and versioning.
- **Duty Nurse**: Cohort overview, recovery check-ins, teach-back education status, escalation visibility, appointment coordination, and nurse notes.
- **Pharmacist**: Read-only view of **Approved** prescriptions only, allergy & existing condition safety highlights, adherence discrepancy check, pharmacy stock reference, and pharmacist counseling notes.

---

## Windows PowerShell Startup Instructions

Open **two** PowerShell terminals inside `E:\PostCareAI`:

### Terminal 1 — Start FastAPI Backend (`http://127.0.0.1:8000`)
```powershell
cd E:\PostCareAI\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
*(If setting up on a fresh machine, run `python -m venv .venv` and `.\.venv\Scripts\python.exe -m pip install -r requirements.txt` first.)*

### Terminal 2 — Start React / Vite Frontend (`http://localhost:5173`)
```powershell
cd E:\PostCareAI\frontend
npm.cmd run dev
```
*(If setting up on a fresh machine, run `npm.cmd install` first. `npm.cmd` is used on Windows systems where PowerShell execution policy restricts `npm.ps1`.)*

Open **`http://localhost:5173`** in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## API Documentation

With the backend running, open interactive Swagger / OpenAPI docs at:
- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **ReDoc:** `http://127.0.0.1:8000/redoc`

Key endpoint groups:
- Foundation & Patients: `GET /api/health`, `GET /api/overview`, `POST /api/demo/reset`, `GET /api/patients`, `GET /api/patients/{id}`
- REACH Adhere Prescriptions: `POST/GET /api/medications/plans`, `PUT /api/medications/plans/{id}`, `POST .../submit`, `POST .../approve`, `POST .../reject`, `GET /api/patients/{id}/medications`
- Adherence & Caregiver: `GET /api/patients/{id}/medication-schedule`, `POST /api/adherence/patient-action`, `POST /api/adherence/caregiver-confirm`, `POST /api/adherence/check-missed`, `GET /api/patients/{id}/adherence-history`, `GET/PUT /api/patients/{id}/caregiver-link`
- Gamification: `GET /api/gamification/{id}`, `POST /api/gamification/{id}/tasks/{task_id}/complete`, `POST /api/gamification/{id}/redeem`
- REACH Care & Follow-Up Summary: `GET/POST /api/patients/{id}/recovery-logs`, `GET /api/patients/{id}/red-flags`, `GET/POST /api/patients/{id}/appointments`, `PATCH /api/appointments/{id}`, `GET/POST /api/patients/{id}/observations`, `GET /api/patients/{id}/follow-up-summary`
- Notifications: `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/mark-all-read`
- REACH Connect: `GET /api/connect/services`, `GET /api/connect/pharmacies`, `GET /api/connect/patients/{id}/medicine-availability`

---

## Hackathon Demo Script (End-to-End Walkthrough)

1. **Reset Baseline:** Click **Reset Demo Data** in the top bar to start cleanly with the 3 fictional patients (`Sunita Patil`, `Ramesh Kulkarni`, `Ananya Deshmukh`).
2. **Doctor — Profile & Prescription Approval:**
   - In **Doctor** workspace, click **Sunita Patil** to inspect her 5-section profile (and confirm **6. Active Medications** shows no approved prescriptions yet).
   - Click **Create Medication Plan** (or **New Draft Plan** in REACH Adhere), enter a medicine (e.g., `Cefixime`, `200 mg`, `1 tablet`, `Oral`, `Twice daily`, `After meals`, `5 days`, today's start/end dates), and save as **Draft**.
   - Click **Submit for Approval**, then **Approve Plan** with a doctor name.
3. **Patient — Reminders, Adherence & Gamification:**
   - Switch role to **Patient** (`Sunita Patil`).
   - Open **REACH Adhere & Rewards**: verify the approved medication appears in today's schedule, click **Mark Taken** on the first slot (+10 points) and optionally test **Simulate Missed-Dose Alert Check** or **Unable to Take** on the second slot.
   - Complete a recovery task and check **Streaks / Points / Achievements / Simulated Rewards**.
4. **Caregiver — Independent Confirmation & Alerts:**
   - Switch role to **Caregiver**. Confirm the witnessed/assisted dose (or test **Not Witnessed** to demonstrate discrepancy preservation), view missed-dose notifications, and add a caregiver observation. Also switch to **Ramesh Kulkarni** to see a **Non-Family Caregiver** with a separately linked Family Contact.
5. **Patient — Daily Check-In & Immediate Red-Flag Guidance:**
   - Back in **Patient** → **REACH Care & Recovery**, submit a check-in selecting a serious symptom (e.g., `Heavy bleeding` or `Chest pain`). Observe the **immediate emergency guidance** displayed directly to the patient and verify **Caregiver** receives the red-flag alert while **Doctor** does not receive noisy real-time alerts.
6. **Doctor — Comprehensive Follow-Up Summary:**
   - Switch to **Doctor** → click **Sunita Patil** → **Doctor Follow-Up Summary**. Review all 8 consolidated sections (history, discharge, prescriptions, adherence & discrepancies, gamification, recovery logs, red flags, appointments, observations).
7. **Pharmacist & REACH Connect:**
   - Switch to **Pharmacist** to view read-only approved prescriptions, allergies, and counseling notes.
   - In **Patient** → **REACH Connect**, browse fictional doctors/services and check approved prescription availability (including the `Demo / Unconfirmed Partnership` Tata 1mg example card).

---

## Known Limitations & Simulated Integrations

- **No Production Authentication:** Role switching is simulated for hackathon demonstration; real JWT/OAuth login and backend RBAC enforcement are future production steps.
- **In-App Notifications Only:** No SMS, WhatsApp, email, or browser push providers are connected.
- **Non-Diagnostic Red-Flag Rules:** Symptom warning rules are illustrative demo checks, not clinically validated diagnostic algorithms.
- **Unconfirmed External Partners:** Reward catalogue items and pharmacy referral cards (e.g., Tata 1mg) are simulated placeholders with no active commercial partnerships.
- **Pending Clinical Translation Review:** Hindi and Marathi UI scaffolding carries `pending_clinical_review` status until verified by bilingual clinicians.
