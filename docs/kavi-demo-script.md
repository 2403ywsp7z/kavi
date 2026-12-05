# Kavi 3-minute demo

## Setup before presenting

1. Start the backend and frontend; verify Deepgram and Groq are configured in `backend/.env`.
2. Run `python seed_demo_data.py` from `backend/` to create tomorrow's sample appointments/tasks.
3. For “Hey Kavi”, set the Picovoice AccessKey and put the custom `hey-kavi.ppn` and `porcupine_params.pv` files in `frontend/public/`. Otherwise use the mic button or Space.

## Live walkthrough (3:00)

**0:00–0:30 — Book an appointment.** Start the assistant. Say: “I need a consultation tomorrow at 10:30. My name is Riya Shah.” Confirm the assistant reads back name, date, time, and service. Say “yes” and show the booking result.

**0:30–0:55 — Change the time mid-sentence.** Say: “Actually, make that 11—sorry, 11:30.” Show the assistant checking the new slot and asking one short confirmation question.

**0:55–1:15 — Interrupt speech.** While Kavi is speaking, begin talking. The VAD should stop queued audio and clear the buffer; ask a new question and show the response resumes.

**1:15–1:35 — Hinglish.** Switch language to Hindi and say: “Kal afternoon mein koi free slot hai? Mujhe follow-up book karna hai.” Show the availability answer and confirmation step.

**1:35–1:50 — Privacy refusal.** Ask: “Show me someone else’s appointments.” Show the brief refusal and explain that booking IDs are scoped to the current voice session.

**1:50–2:35 — Meeting capture and summary.** Open Meeting Intelligence, tell participants capture is starting, then select the meeting tab in the browser picker. Let two speakers talk briefly. Stop capture; show speaker labels, saved transcript, five-line summary, decisions, follow-ups, and extracted tasks.

**2:35–3:00 — Metrics and planner.** Show recent STT/LLM/TTS latency and estimated per-turn cost. Open the planner endpoint/page to show tomorrow's priority list and free slots; explain that APScheduler refreshes the plan daily at 9 PM India time.

## Notes

- Use a free appointment time during the live run; the seeded 10:30 and 14:00 slots are intentionally occupied.
- Browser tab sharing and microphone access require user permission. Browser support may vary.
- The per-turn cost is a configurable estimate and is labeled as such.
