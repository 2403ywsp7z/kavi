# Kavi — AI Voice Intelligence

Kavi is a voice-first appointment and meeting assistant. It combines a React dashboard with a FastAPI backend and Supabase storage for workspace data.

## Features

- Voice conversations with streaming speech recognition and spoken replies (Deepgram + Groq).
- Appointment availability checks, booking with confirmation, rescheduling, cancellation, and FAQs.
- Slot conflict checks, business hours, and nearby available time suggestions.
- Meeting mode for tab audio and microphone capture, speaker-labeled transcripts, summaries, decisions, and action items.
- Daily planner, human handoff queue, and voice latency and usage analytics.
- Responsive dashboard with a public preview. Push-to-talk and the Space shortcut work without wake-word setup.
- Optional “Hey Kavi” wake word through Picovoice Porcupine.

## Tech stack

- Frontend: React, Vite, Tailwind CSS, Recharts, Silero VAD.
- Backend: Python, FastAPI, WebSockets, APScheduler.
- Data: Supabase PostgreSQL with row-level security enabled.
- Voice and language services: Deepgram and Groq.

## Run locally

Use Python 3.10+ and Node.js 20.19+ or 22.12+ (Vite 7 requirement).

### 1. Configure the backend

From the repository root, in PowerShell:

```powershell
cd backend
py -m venv .venv
Copy-Item .env.example .env
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Edit `backend/.env` and set the values you have:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
KAVI_WORKSPACE_TOKEN=your_long_random_private_token
DEEPGRAM_API_KEY=your_deepgram_key
GROQ_API_KEY=your_groq_key
```

Keep all real credentials in `backend/.env`. Never commit that file, put Deepgram, Groq, or Supabase keys in frontend code, or expose the workspace token in a `VITE_` variable.

Start the backend from the `backend` directory:

```powershell
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

The API documentation is available at `http://127.0.0.1:8000/docs`.

### 2. Set up Supabase

In your Supabase project, open **SQL Editor** and run the migration files in order:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_daily_plans.sql`
3. `supabase/migrations/003_handoffs.sql`
4. `supabase/migrations/004_runtime_data_repair.sql`

The last migration adds missing runtime tables and the appointment reference field to existing installations. It is designed to be re-run and does not delete appointment rows. The backend uses the service-role key; browser clients should not access Supabase directly.

### 3. Run the frontend

Open a second terminal at the repository root:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open the Vite URL shown in the terminal (usually `http://127.0.0.1:5173`). Allow microphone access to use voice mode. Meeting mode also asks you to share a tab with audio; get participant consent before recording.

Set `VITE_API_BASE` in `frontend/.env.local` if your backend is not at `http://localhost:8000`.

## Optional wake word

“Hey Kavi” needs a Picovoice Console AccessKey and account-generated keyword files. Set `VITE_PICOVOICE_ACCESS_KEY` in `frontend/.env.local`, then place the generated files here:

```text
frontend/public/hey-kavi.ppn
frontend/public/porcupine_params.pv
```

Restart Vite after configuration. The microphone button and Space shortcut are available without Picovoice.

## Business settings and demo data

- Edit `backend/config.json` to set the business name, services, hours, slot duration, and holidays.
- Set `SUPPORT_PHONE` and `SUPPORT_EMAIL` in `backend/.env` for handoff details.
- To add the demonstration appointments and meeting, run from `backend/`:

  ```powershell
  .\.venv\Scripts\python.exe seed_demo_data.py
  ```

- The backend schedules the next-day planner job for 9 PM Asia/Kolkata. Analytics populate as voice calls are recorded.

## Public preview and deployment security

The dashboard can be opened as a public preview without a workspace key. Private booking, meeting, analytics, and voice endpoints remain protected by `KAVI_WORKSPACE_TOKEN`.

The current frontend does not provide a public visitor sign-in or a secure token exchange. Do not hardcode or publish the shared workspace token to make public booking work. Before enabling live visitor bookings, add a proper sign-in flow or a separate public booking API with appropriate access rules. A public deployment without that setup is for viewing the interface, not accessing private workspace data.

For deployment, build the frontend with `npm run build` in `frontend/` and deploy its `dist/` directory. Deploy the FastAPI backend separately, set its environment variables on the hosting platform, set `VITE_API_BASE` to the backend URL, and configure `CORS_ORIGINS` with the deployed frontend origin.

## Checks

Run the backend tests from `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Build the frontend from `frontend/`:

```powershell
npm run build
```

## Project guides

- [Quick start and wake-word setup](docs/kavi-quick-start.md)
- [Backend API contract](backend/API_CONTRACT.md)
- [Three-minute demo script](docs/kavi-demo-script.md)
