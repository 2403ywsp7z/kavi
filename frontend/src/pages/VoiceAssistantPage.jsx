import { useEffect, useState } from "react";
import { Mic, MicOff, Calendar, Clock } from "lucide-react";
import { useKaviVoice } from "../hooks/useKaviVoice";
import { useKavi } from "../context/KaviContext";
import { api } from "../services/kaviApi";
import { PorcupineWorker } from "@picovoice/porcupine-web";
import { WebVoiceProcessor } from "@picovoice/web-voice-processor";

export function VoiceAssistantPage() {
  const [language, setLanguage] = useState("en");
  const [mode, setMode] = useState("assistant");
  const [planMessage, setPlanMessage] = useState("");
  const voice = useKaviVoice(language, mode);
  const { appointments, refreshData, addToast } = useKavi();
  const activeState = voice.state;
  const isActive = activeState !== "idle";
  const isTransitioning = activeState === "starting" || activeState === "saving";
  const transcript = voice.lines;
  const interimText = voice.interim;
  const bookings = appointments.filter((item) => item.status === 'upcoming').map((item) => ({
    id: item.bookingRef, name: item.customerName, service: item.topic, date: item.date, time: item.startTime, status: 'Booked',
  }));

  useEffect(() => {
    const handleBooked = (event) => {
      refreshData().then(() => addToast({
        title: 'Appointment booked',
        description: `${event.detail?.name || 'The new booking'} was added to your appointments.`,
        variant: 'success',
      })).catch(() => {});
    };
    window.addEventListener('kavi:appointment-booked', handleBooked);
    return () => window.removeEventListener('kavi:appointment-booked', handleBooked);
  }, [refreshData, addToast]);

  useEffect(() => {
    const accessKey = import.meta.env.VITE_PICOVOICE_ACCESS_KEY;
    const keywordPath = import.meta.env.VITE_PORCUPINE_KEYWORD_PATH || "/hey-kavi.ppn";
    const modelPath = import.meta.env.VITE_PORCUPINE_MODEL_PATH || "/porcupine_params.pv";
    if (isActive || mode !== "assistant" || !accessKey) return undefined;
    let cancelled = false;
    let engine;
    (async () => {
      try {
        engine = await PorcupineWorker.create(accessKey, { publicPath: keywordPath, label: "Hey Kavi", sensitivity: 0.62 }, async () => {
          await WebVoiceProcessor.unsubscribe(engine);
          if (cancelled) return;
          const audio = new AudioContext();
          const oscillator = audio.createOscillator();
          oscillator.frequency.value = 880;
          oscillator.connect(audio.destination);
          oscillator.start(); oscillator.stop(audio.currentTime + 0.12);
          setTimeout(() => audio.close(), 220);
          voice.start();
        }, { publicPath: modelPath });
        if (!cancelled) await WebVoiceProcessor.subscribe(engine);
      } catch (error) {
        if (!cancelled) console.warn("Wake word unavailable; use microphone button or Space.", error);
      }
    })();
    return () => {
      cancelled = true;
      if (engine) WebVoiceProcessor.unsubscribe(engine).catch(() => {});
    };
  }, [isActive, mode, voice.start]);

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 8 || hour >= 11 || localStorage.getItem("kavi-plan-greeting") === new Date().toLocaleDateString()) return;
    api.plannerPreview('today')
      .then((plan) => {
        const todaysBookings = (plan.items || []).filter((item) => item.entry_type === "appointment");
        const firstAt = todaysBookings[0]?.scheduled_at ? new Date(todaysBookings[0].scheduled_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
        const greeting = language === 'hi'
          ? (todaysBookings.length ? `सुप्रभात। आज आपकी ${todaysBookings.length} अपॉइंटमेंट हैं। पहली अपॉइंटमेंट ${firstAt} बजे है।` : 'सुप्रभात। आज आपकी कोई अपॉइंटमेंट नहीं है।')
          : language === 'mr'
            ? (todaysBookings.length ? `शुभ सकाळ. आज तुमच्या ${todaysBookings.length} अपॉइंटमेंट्स आहेत. पहिली ${firstAt} वाजता आहे.` : 'शुभ सकाळ. आज तुमची कोणतीही अपॉइंटमेंट नाही.')
            : (todaysBookings.length ? `Good morning. You have ${todaysBookings.length} appointments today. Your first is at ${firstAt}.` : 'Good morning. You have no appointments scheduled today.');
        setPlanMessage(greeting);
        window.speechSynthesis?.speak(new SpeechSynthesisUtterance(greeting));
        localStorage.setItem("kavi-plan-greeting", new Date().toLocaleDateString());
      }).catch(() => {});
  }, [language]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.code !== "Space" || event.repeat || isTransitioning || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName)) return;
      event.preventDefault();
      if (activeState === "idle") voice.start(); else voice.stop();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeState, isTransitioning, voice.start, voice.stop]);

  return (
    <div className="w-full space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Center: Glowing Concentric-Ring Orb + Mic Pill Button */}
        <section className="lg:col-span-7 kavi-card p-6 sm:p-8 flex flex-col items-center justify-between min-h-[420px]">
          <div className="w-full flex items-center justify-between">
            <h1 className="font-display text-2xl text-[#F2F2F2]">KAVI Voice</h1>
            <div className="flex items-center gap-2">
              <select aria-label="Voice language" value={language} disabled={isActive} onChange={(event) => setLanguage(event.target.value)} className="kavi-pill bg-[#171717] text-[#F2F2F2] border border-[#262626] px-3 py-1 text-xs">
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="mr">Marathi</option>
              </select>
              <select aria-label="Voice mode" value={mode} disabled={isActive} onChange={(event) => setMode(event.target.value)} className="kavi-pill bg-[#171717] text-[#F2F2F2] border border-[#262626] px-3 py-1 text-xs">
                <option value="assistant">Assistant</option><option value="meeting">Meeting</option>
              </select>
              <span className="kavi-pill px-3.5 py-1 text-xs font-medium bg-[#171717] text-[#9A9A9A] border border-[#262626] capitalize">
                {activeState}
              </span>
            </div>
          </div>

          <div className="relative flex items-center justify-center my-8">
            {activeState === "listening" && (
              <>
                <span
                  className="absolute w-44 h-44 rounded-full border border-[#FF7A2E]/50 orb-ripple"
                  style={{ animationDelay: "0s" }}
                />
                <span
                  className="absolute w-44 h-44 rounded-full border border-[#E8602C]/40 orb-ripple"
                  style={{ animationDelay: "0.95s" }}
                />
              </>
            )}

            <div className="w-40 h-40 rounded-full border border-[#262626] flex items-center justify-center bg-[#121212]">
              <div
                className={`w-28 h-28 rounded-full border border-[#FF7A2E]/60 flex items-center justify-center ${activeState === "idle" ? "orb-idle" : ""
                  } ${activeState === "speaking" ? "orb-speaking" : ""}`}
                style={{
                  background:
                    "radial-gradient(circle at 35% 30%, #FF7A2E 0%, #E8602C 58%, #171717 100%)",
                  boxShadow: "0 0 42px -8px rgba(255, 122, 46, 0.45)",
                }}
              >
                <div className="w-16 h-16 rounded-full bg-[#0A0A0A]/75 border border-[#F2F2F2]/15 flex items-center justify-center">
                  <span className="text-xs tracking-wide uppercase text-[#F2F2F2]">
                    {activeState}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={activeState === "idle" ? voice.start : voice.stop}
            disabled={isTransitioning}
            className="kavi-pill px-6 py-3 bg-[#E8602C] hover:bg-[#FF7A2E] text-[#F2F2F2] font-medium text-sm transition-colors duration-200 inline-flex items-center gap-2.5"
          >
            {isActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{isActive ? "Stop Microphone" : "Start Microphone"}</span>
          </button>
          {voice.error && <p role="alert" className="mt-3 max-w-md text-center text-sm text-red-400">{voice.error}</p>}
          <p className="mt-2 text-center text-xs text-[#9A9A9A]">Space toggles mic. {mode === "meeting" && <span className="text-amber-300">Recording captures your mic and the selected tab. Get everyone’s consent before starting.</span>}</p>
          {mode === "meeting" && isActive && <p role="status" className="mt-2 text-xs text-red-400">● Recording meeting • Kavi responds only after “Hey Kavi”</p>}
        </section>

        {/* Right: Live Transcript */}
        <aside className="lg:col-span-5 kavi-card p-6 flex flex-col justify-between min-h-[420px]">
          <div>
            <h2 className="font-display text-lg text-[#F2F2F2] mb-4">Live Transcript</h2>
            <div className="space-y-3 max-h-[310px] overflow-y-auto pr-1">
              {transcript.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-[#171717] border border-[#262626]"
                  style={{ borderRadius: "16px" }}
                >
                  <p className="text-xs font-medium text-[#9A9A9A] mb-1">{item.speaker}</p>
                  <p className="text-sm text-[#F2F2F2] leading-relaxed">{item.text}</p>
                </div>
              ))}
              {!transcript.length && !interimText && (
                <p className="text-sm text-[#777]">Start the microphone to begin a live conversation.</p>
              )}
              {interimText && (
                <div
                  className="p-3.5 bg-[#121212] border border-[#262626] text-sm text-[#9A9A9A]"
                  style={{ borderRadius: "16px" }}
                >
                  {interimText}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Booked Appointments Card List with Mint "Booked" Badges */}
      <section className="space-y-3">
        <h2 className="font-display text-xl text-[#F2F2F2]">Booked Appointments</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {bookings.map((appt) => (
            <article
              key={appt.id}
              className="kavi-card p-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs text-[#9A9A9A]">{appt.id}</p>
                <h3 className="text-base font-medium text-[#F2F2F2] truncate">{appt.name}</h3>
                <p className="text-sm text-[#9A9A9A] truncate">{appt.service}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[#9A9A9A]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#E8602C]" />
                    {appt.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#E8602C]" />
                    {appt.time}
                  </span>
                </div>
              </div>

              <span
                className="kavi-pill px-3 py-1 text-xs font-medium shrink-0"
                style={{
                  backgroundColor: "rgba(143, 227, 176, 0.14)",
                  color: "var(--kavi-success)",
                  border: "1px solid rgba(143, 227, 176, 0.35)",
                }}
              >
                {appt.status}
              </span>
            </article>
          ))}
        </div>
      </section>
      {!!voice.metrics.length && <section className="kavi-card p-5"><h2 className="font-display text-lg text-[#F2F2F2] mb-3">Recent voice metrics</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">{["stt_ms", "llm_ms", "tts_ms", "estimated_cost_usd"].map((key) => <div key={key} className="rounded-xl border border-[#262626] p-3"><p className="text-xs text-[#9A9A9A]">{key.replaceAll("_", " ")}</p><p className="mt-1 text-[#F2F2F2]">{voice.metrics.at(-1)?.[key]}{key.endsWith("_ms") ? " ms" : " USD (est.)"}</p></div>)}</div></section>}
      {planMessage && <div role="status" className="kavi-card p-4 text-sm text-[#F2F2F2]">{planMessage}</div>}
    </div>
  );
}

export default VoiceAssistantPage;
