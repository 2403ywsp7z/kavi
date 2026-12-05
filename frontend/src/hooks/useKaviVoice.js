import { useCallback, useEffect, useRef, useState } from "react";
import { MicVAD } from "@ricky0123/vad-web";
import vadWorkletUrl from "@ricky0123/vad-web/dist/vad.worklet.bundle.min.js?url";
import vadModelUrl from "@ricky0123/vad-web/dist/silero_vad.onnx?url";

const LANGUAGES = { en: "en-US", hi: "hi-IN", mr: "mr-IN" };
const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";
const TARGET_SAMPLE_RATE = 16000;

function toPcm16(samples, sourceRate) {
  const targetLength = Math.max(1, Math.round(samples.length * TARGET_SAMPLE_RATE / sourceRate));
  const pcm = new Int16Array(targetLength);
  for (let index = 0; index < targetLength; index++) {
    const position = index * sourceRate / TARGET_SAMPLE_RATE;
    const left = Math.min(samples.length - 1, Math.floor(position));
    const right = Math.min(samples.length - 1, left + 1);
    const fraction = position - left;
    const sample = Math.max(-1, Math.min(1, samples[left] * (1 - fraction) + samples[right] * fraction));
    pcm[index] = sample < 0 ? sample * 32768 : sample * 32767;
  }
  return pcm;
}

function socketUrl() {
  const url = new URL("/api/v1/voice/ws", API_BASE);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export function useKaviVoice(language = "en", mode = "assistant") {
  const [state, setState] = useState("idle");
  const [lines, setLines] = useState([]);
  const linesRef = useRef([]);
  const [interim, setInterim] = useState("");
  const [notes, setNotes] = useState(null);
  const [metrics, setMetrics] = useState([]);
  const [error, setError] = useState("");
  const wsRef = useRef(null);
  const vadRef = useRef(null);
  const streamRef = useRef(null);
  const tabStreamRef = useRef(null);
  const contextRef = useRef(null);
  const processorRef = useRef(null);
  const sourcesRef = useRef(new Set());
  const playAtRef = useRef(0);
  const activeRef = useRef(false);
  const speakingRef = useRef(false);
  const sessionRef = useRef("");
  const fallbackUtteranceRef = useRef(null);

  const stopAudioAndClearBuffer = useCallback(() => {
    for (const source of sourcesRef.current) {
      try { source.stop(); } catch { /* already ended */ }
    }
    sourcesRef.current.clear();
    playAtRef.current = contextRef.current?.currentTime || 0;
    speakingRef.current = false;
  }, []);

  const sendInterrupt = useCallback(() => {
    stopAudioAndClearBuffer();
    window.speechSynthesis?.cancel();
    fallbackUtteranceRef.current = null;
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "interrupt" }));
    }
    if (activeRef.current) setState("listening");
  }, [stopAudioAndClearBuffer]);

  const playPcm = useCallback((encoded, sampleRate) => {
    const context = contextRef.current;
    if (!context || context.state === "closed") return;
    if (context.state === "suspended") context.resume().catch(() => {});
    const raw = atob(encoded);
    if (!raw.length || raw.length % 2) return;
    const pcm = new Int16Array(raw.length / 2);
    for (let i = 0; i < pcm.length; i++) pcm[i] = (raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8));
    const audio = context.createBuffer(1, pcm.length, sampleRate);
    const channel = audio.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    const source = context.createBufferSource();
    source.buffer = audio;
    source.connect(context.destination);
    const startAt = Math.max(context.currentTime, playAtRef.current);
    playAtRef.current = startAt + audio.duration;
    speakingRef.current = true;
    setState("speaking");
    sourcesRef.current.add(source);
    source.onended = () => {
      sourcesRef.current.delete(source);
      if (!sourcesRef.current.size && activeRef.current) {
        speakingRef.current = false;
        setState("listening");
      }
    };
    source.start(startAt);
  }, []);

  const startVad = useCallback(async () => {
    if (vadRef.current) return;
    const vad = await MicVAD.new({
      workletURL: vadWorkletUrl,
      modelURL: vadModelUrl,
      ortConfig: (ort) => {
        ort.env.wasm.wasmPaths = `${window.location.origin}/ort/`;
        ort.env.wasm.numThreads = 1;
      },
      positiveSpeechThreshold: 0.8,
      negativeSpeechThreshold: 0.65,
      minSpeechFrames: 3,
      onSpeechStart: () => {
        if (speakingRef.current || sourcesRef.current.size) sendInterrupt();
      },
    });
    vadRef.current = vad;
    vad.start();
  }, [sendInterrupt]);

  const stopVad = useCallback(() => {
    const vad = vadRef.current;
    vadRef.current = null;
    if (vad) {
      try { vad.pause(); } catch { /* already stopped */ }
      vad.destroy();
    }
  }, []);

  const stopCapture = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    tabStreamRef.current?.getTracks().forEach((track) => track.stop());
    tabStreamRef.current = null;
  }, []);

  const start = useCallback(async () => {
    if (activeRef.current) return;
    setError("");
    setNotes(null);
    setLines([]);
    linesRef.current = [];
    setInterim("");
    setState("starting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is unavailable in this browser context.");
      }
      const context = new AudioContext({ sampleRate: 16000 });
      await context.resume();
      contextRef.current = context;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
      streamRef.current = stream;
      const mix = context.createGain();
      context.createMediaStreamSource(stream).connect(mix);
      if (mode === "meeting") {
        if (!navigator.mediaDevices.getDisplayMedia) throw new Error("Tab audio capture requires a supported desktop browser.");
        const tabStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        tabStreamRef.current = tabStream;
        if (tabStream.getAudioTracks().length) context.createMediaStreamSource(new MediaStream(tabStream.getAudioTracks())).connect(mix);
        tabStream.getVideoTracks().forEach((track) => { track.onended = () => setError("Tab sharing ended. Stop the meeting capture when ready."); });
      }
      const source = mix;
      const processor = context.createScriptProcessor(4096, 1, 1);
      const mute = context.createGain();
      mute.gain.value = 0;
      source.connect(processor);
      processor.connect(mute);
      mute.connect(context.destination);
      processor.onaudioprocess = (event) => {
        const ws = wsRef.current;
        if (!activeRef.current || ws?.readyState !== WebSocket.OPEN) return;
        const pcm = toPcm16(event.inputBuffer.getChannelData(0), context.sampleRate);
        ws.send(pcm.buffer);
      };
      processorRef.current = processor;

      const ws = new WebSocket(socketUrl());
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;
      ws.onmessage = (message) => {
        let event;
        try { event = JSON.parse(message.data); } catch { return; }
        if (event.type === "transcript") {
          setInterim(event.final ? "" : event.text);
          if (event.final && event.text) {
            setLines((items) => { const next = [...items, { speaker: event.speaker || "You", role: "user", text: event.text }]; linesRef.current = next; return next; });
            setState("thinking");
          }
        } else if (event.type === "assistant_text") {
          setLines((items) => { const next = [...items, { speaker: "Kavi", role: "assistant", text: event.text }]; linesRef.current = next; return next; });
        } else if (event.type === "appointment_booked") {
          window.dispatchEvent(new CustomEvent("kavi:appointment-booked", { detail: event.appointment }));
        } else if (event.type === "metrics") {
          setMetrics((items) => [...items, event].slice(-20));
        } else if (event.type === "tts_audio_start") {
          window.speechSynthesis?.cancel();
          speakingRef.current = true;
          setState("speaking");
        } else if (event.type === "tts_audio") {
          playPcm(event.audio, event.sample_rate || 24000);
        } else if (event.type === "tts_fallback") {
          stopAudioAndClearBuffer();
          if (!window.speechSynthesis || !event.text) {
            setError("Kavi received a reply, but speech audio is unavailable. Check your browser audio output.");
            setState("listening");
            return;
          }
          const utterance = new SpeechSynthesisUtterance(event.text);
          utterance.lang = LANGUAGES[language] || "en-US";
          utterance.onend = utterance.onerror = () => {
            fallbackUtteranceRef.current = null;
            speakingRef.current = false;
            if (activeRef.current) setState("listening");
          };
          fallbackUtteranceRef.current = utterance;
          speakingRef.current = true;
          setState("speaking");
          window.speechSynthesis.speak(utterance);
        } else if (event.type === "tts_done") {
          if (!sourcesRef.current.size && !fallbackUtteranceRef.current) setState("listening");
        } else if (event.type === "tts_cancelled") {
          stopAudioAndClearBuffer();
          window.speechSynthesis?.cancel();
          fallbackUtteranceRef.current = null;
        } else if (event.type === "error" || event.type === "handoff") {
          setError(event.message || "Voice session failed.");
        }
      };
      ws.onclose = () => {
        if (!activeRef.current) return;
        activeRef.current = false;
        stopVad();
        stopCapture();
        stopAudioAndClearBuffer();
        window.speechSynthesis?.cancel();
        fallbackUtteranceRef.current = null;
        contextRef.current?.close().catch(() => {});
        contextRef.current = null;
        setError((current) => current || "Voice connection closed. Tap Start Microphone to reconnect.");
        setState("idle");
      };
      await new Promise((resolve, reject) => {
        ws.onopen = resolve;
        ws.onerror = () => reject(new Error("Could not connect to the voice backend."));
      });
      sessionRef.current = crypto.randomUUID();
      ws.send(JSON.stringify({ type: "config", workspace_token: localStorage.getItem('kavi-workspace-token') || '', session_id: sessionRef.current, language: LANGUAGES[language] ? language : "en", mode }));
      activeRef.current = true;
      await startVad();
      setState("listening");
    } catch (err) {
      activeRef.current = false;
      setError(err?.message || "Failed to start voice session.");
      stopVad();
      stopCapture();
      wsRef.current?.close();
      wsRef.current = null;
      setState("idle");
    }
  }, [language, mode, playPcm, startVad, stopCapture, stopVad, stopAudioAndClearBuffer]);

  const stop = useCallback(async () => {
    activeRef.current = false;
    window.speechSynthesis?.cancel();
    fallbackUtteranceRef.current = null;
    setState("saving");
    stopVad();
    stopCapture();
    stopAudioAndClearBuffer();
    const activeSocket = wsRef.current;
    if (activeSocket?.readyState === WebSocket.OPEN) {
      activeSocket.send(JSON.stringify({ type: "close" }));
      await Promise.race([new Promise((resolve) => activeSocket.addEventListener("close", resolve, { once: true })), new Promise((resolve) => setTimeout(resolve, 1800))]);
    }
    if (mode === "meeting" && linesRef.current.some((line) => line.role === "user")) {
        try {
          const response = await fetch(`${API_BASE}/api/v1/voice/meeting/finalize`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem('kavi-workspace-token') || ''}` }, body: JSON.stringify({ title: `Meeting ${new Date().toLocaleString()}`, session_id: sessionRef.current, transcript: linesRef.current.filter((line) => line.role === "user") }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Could not save meeting transcript.");
        setNotes(data);
      } catch (error) { setError(error?.message || "Meeting summary could not be saved."); }
    }
    if (activeSocket?.readyState < WebSocket.CLOSING) activeSocket.close();
    wsRef.current = null;
    await contextRef.current?.close().catch(() => {});
    contextRef.current = null;
    setState("idle");
  }, [mode, stopAudioAndClearBuffer, stopCapture, stopVad]);

  useEffect(() => () => {
    activeRef.current = false;
    window.speechSynthesis?.cancel();
    fallbackUtteranceRef.current = null;
    stopVad();
    stopCapture();
    stopAudioAndClearBuffer();
    wsRef.current?.close();
    contextRef.current?.close().catch(() => {});
  }, [stopAudioAndClearBuffer, stopCapture, stopVad]);

  return { start, stop, state, lines, interim, error, notes, metrics, sendInterrupt };
}
