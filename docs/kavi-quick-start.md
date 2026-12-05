# Kavi quick start

## Keys

Put the Deepgram key in `backend/.env` as one line, without `Bearer`, `Token`, quotes, or spaces around `=`:

```dotenv
DEEPGRAM_API_KEY=your_deepgram_key_here
```

The backend adds Deepgram's `Token` authorization header itself. Groq is used for appointment conversation and meeting summaries:

```dotenv
GROQ_API_KEY=your_groq_key_here
GROQ_MODEL=openai/gpt-oss-20b
GROQ_STRONG_MODEL=openai/gpt-oss-120b
SUPPORT_PHONE=+91-your-support-number
SUPPORT_EMAIL=your-support-email@example.com
```

`GROQ_STRONG_MODEL` is optional. Set the support contact values above to the details supplied for this workspace. Keep `.env` private; never put API keys in a `VITE_` variable or browser code.

## Start the app

All installable dependencies are recorded in the project manifests: Python packages (including FastAPI, websockets for Deepgram streaming, and APScheduler) are in `backend/requirements.txt`; browser packages (Silero VAD, ONNX runtime, and Porcupine) are in `frontend/package.json` and pinned by `frontend/package-lock.json`. There is no separate Deepgram SDK to install because the backend connects over its WebSocket API. Silero's worker/model ship through the npm package.

In PowerShell, from the repository:

```powershell
cd backend
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

In another terminal:

```powershell
cd frontend
npm ci
npm run dev
```

Open the Vite URL (currently `http://127.0.0.1:5173`). Use Chrome/Edge and allow microphone access. Meeting mode also asks you to select a tab and share its audio; consent participants before recording.

## Optional “Hey Kavi”

Porcupine needs its own Picovoice Console AccessKey and a custom “Hey Kavi” keyword model; these two model files cannot be installed from npm because Picovoice generates them for your account/keyword. Copy the provided `.env.example` to `frontend/.env.local`, fill `VITE_PICOVOICE_ACCESS_KEY`, and put the generated `hey-kavi.ppn` and `porcupine_params.pv` under `frontend/public/`. Restart Vite after setting these values. The mic button and Space shortcut work without wake-word setup.

## Supabase setup

Run `supabase/migrations/001_initial_schema.sql`, then `002_daily_plans.sql`, then `003_handoffs.sql` in the Supabase SQL Editor. These create the booking, meeting, telemetry, daily plan, and handoff tables with RLS enabled. Use the backend service-role key only in `backend/.env`.

The backend also creates a long random `KAVI_WORKSPACE_TOKEN` in `backend/.env`. Copy that value into the app's private workspace key screen when opening the frontend. Do not put it in frontend environment variables or share it. The selected single-workspace key protects all Supabase-backed APIs and voice sessions.

Edit `backend/config.json` to set the real business name, services and durations, open hours, and closed dates. The supplied defaults are Monday–Saturday, 9 AM–6 PM IST, 30-minute slots, with Sunday closed. Support phone and email are read from `backend/.env`.

## Demo data and plan

From `backend/`, run `python seed_demo_data.py`. The 9 PM APScheduler job uses Asia/Kolkata time and saves the next-day plan in Supabase. Between 8 and 11 AM, opening the Voice page reads today's appointment plan once per day using browser speech. Estimated per-turn API cost is shown as an estimate.

## Optional “Hey Kavi” setup (Picovoice)

1. Create an account at the Picovoice Console and copy your AccessKey.
2. Open the Porcupine keyword tool, choose the browser/Web target, enter `Hey Kavi`, and download the generated `.ppn` keyword file.
3. Download the Porcupine model parameters (`porcupine_params.pv`) for the same target/platform shown by the generated keyword model.
4. Copy both files into `frontend/public/` with names `hey-kavi.ppn` and `porcupine_params.pv`.
5. Copy `frontend/.env.example` to `frontend/.env.local`, set `VITE_PICOVOICE_ACCESS_KEY=your_access_key`, then restart Vite.

The AccessKey and generated files are required because Picovoice issues account-specific browser models. Until then, the microphone button and Space shortcut remain available.
