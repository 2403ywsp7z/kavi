import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { VOICE_STATES } from '../services/kaviAdapter';
import { api } from '../services/kaviApi';
import { mapAppointment, mapMeeting, mapPlan } from '../services/kaviAdapter';

const KaviContext = createContext(null);

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', breadcrumb: 'Overview' },
  { id: 'voice', label: 'Voice Assistant', breadcrumb: 'Voice Assistant' },
  { id: 'appointments', label: 'Appointments', breadcrumb: 'Appointments' },
  { id: 'meetings', label: 'Meeting Intelligence', breadcrumb: 'Meeting Intelligence' },
  { id: 'planner', label: 'Daily Planner', breadcrumb: 'Daily Planner' },
  { id: 'analytics', label: 'Analytics', breadcrumb: 'Analytics' },
];

const INITIAL_SETTINGS = {
  // Assistant
  assistantTone: 'Balanced & Executive',
  responseConciseness: 'Concise',
  proactiveFollowUps: true,
  // Language
  preferredLanguage: 'en',
  autoDetectCodeSwitching: true,
  // Voice
  voiceProfile: 'Kavi Warm Neutral',
  speakingRate: 1.0,
  naturalPauses: true,
  // Conversation
  autoListenOnStart: true,
  vadSensitivity: 'Medium',
  autoScrollTranscript: true,
  // Meeting
  autoSpeakerDiarization: true,
  summaryDepth: 'Structured Executive',
  extractDueDates: true,
  // Audio
  inputDevice: 'System Default Microphone',
  outputDevice: 'System Default Speaker',
  noiseSuppression: true,
  echoCancellation: true,
  // Privacy
  retainTranscriptsLocally: false,
  anonymizeAnalytics: true,
};

export function KaviProvider({ children }) {
  const [activePage, setActivePage] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState([]);
  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, description, variant = 'info', duration = 3400 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  // Voice Assistant frontend state
  const [voiceState, setVoiceState] = useState(VOICE_STATES.IDLE);
  const [sessionActive, setSessionActive] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [language, setLanguage] = useState('en');
  const [assistantMode, setAssistantMode] = useState('assistant');
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [transcript, setTranscript] = useState([]);

  useEffect(() => {
    if (!sessionActive) return undefined;
    const interval = setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [sessionActive]);

  // Persist assistant preferences in this browser.
  const [settings, setSettings] = useState(() => {
    try { return { ...INITIAL_SETTINGS, ...JSON.parse(localStorage.getItem('kavi-settings') || '{}') }; }
    catch { return INITIAL_SETTINGS; }
  });
  useEffect(() => {
    try { localStorage.setItem('kavi-settings', JSON.stringify(settings)); } catch { /* browser storage can be disabled */ }
  }, [settings]);
  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    if (key === 'preferredLanguage') {
      setLanguage(value);
    }
  }, []);

  const [appointments, setAppointments] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [planBlocks, setPlanBlocks] = useState([]);
  const [plannerMeta, setPlannerMeta] = useState({ free_slots: [], clash_warnings: [] });
  const [handoffs, setHandoffs] = useState([]);
  const [dataError, setDataError] = useState('');
  const refreshData = useCallback(async (day = 'today') => {
    const [appointmentResult, meetingResult, planResult, handoffResult] = await Promise.allSettled([
      api.appointments({ limit: 100 }),
      api.meetings({ limit: 100 }),
      api.plannerPreview(day).catch(() => api.planner(day)),
      api.handoffs('open'),
    ]);
    if (appointmentResult.status === 'fulfilled') setAppointments((appointmentResult.value.items || []).map(mapAppointment));
    if (meetingResult.status === 'fulfilled') setMeetings((meetingResult.value.items || []).map(mapMeeting));
    if (planResult.status === 'fulfilled') {
      setPlanBlocks(mapPlan(planResult.value));
      setPlannerMeta({ free_slots: planResult.value.free_slots || [], clash_warnings: planResult.value.clash_warnings || [] });
    }
    if (handoffResult.status === 'fulfilled') setHandoffs(handoffResult.value || []);

    const anyFailed = [appointmentResult, meetingResult, planResult, handoffResult].some((result) => result.status === 'rejected');
    setDataError(anyFailed ? 'Some workspace information is temporarily unavailable.' : '');
    if (appointmentResult.status === 'rejected') throw new Error('Appointments could not be refreshed.');
    return {
      appointments: appointmentResult.value.items || [],
      meetings: meetingResult.status === 'fulfilled' ? meetingResult.value.items || [] : [],
      plan: planResult.status === 'fulfilled' ? planResult.value : null,
    };
  }, []);
  useEffect(() => { refreshData().catch(() => {}); }, [refreshData]);
  useEffect(() => {
    const timer = setInterval(() => api.handoffs('open').then(setHandoffs).catch(() => {}), 12000);
    return () => clearInterval(timer);
  }, []);

  const navigate = useCallback((pageId) => {
    setActivePage(pageId);
    setMobileMenuOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      activePage,
      navigate,
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileMenuOpen,
      setMobileMenuOpen,
      helpOpen,
      setHelpOpen,
      toasts,
      addToast,
      dismissToast,
      voiceState,
      setVoiceState,
      sessionActive,
      setSessionActive,
      micEnabled,
      setMicEnabled,
      speakerMuted,
      setSpeakerMuted,
      language,
      setLanguage,
      assistantMode,
      setAssistantMode,
      sessionSeconds,
      setSessionSeconds,
      transcript,
      setTranscript,
      settings,
      updateSetting,
      appointments,
      setAppointments,
      meetings,
      setMeetings,
      planBlocks,
      setPlanBlocks,
      plannerMeta,
      handoffs,
      refreshData,
      dataError,
    }),
    [
      activePage,
      navigate,
      sidebarCollapsed,
      mobileMenuOpen,
      helpOpen,
      toasts,
      addToast,
      dismissToast,
      voiceState,
      sessionActive,
      micEnabled,
      speakerMuted,
      language,
      assistantMode,
      sessionSeconds,
      transcript,
      settings,
      updateSetting,
      appointments,
      meetings,
      planBlocks,
      plannerMeta,
      handoffs,
      refreshData,
      dataError,
    ]
  );

  return <KaviContext.Provider value={value}>{children}</KaviContext.Provider>;
}

export function useKavi() {
  const ctx = useContext(KaviContext);
  if (!ctx) {
    throw new Error('useKavi must be used within a KaviProvider');
  }
  return ctx;
}
