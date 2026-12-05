/** Frontend view models for the FastAPI and Supabase-backed Kavi services. */
import { api } from './kaviApi';

export const VOICE_STATES = {
  IDLE: 'IDLE',
  LISTENING: 'LISTENING',
  THINKING: 'THINKING',
  SPEAKING: 'SPEAKING',
};

export const VOICE_STATE_META = {
  IDLE: { label: 'Idle', statusText: 'Kavi is ready.', description: 'Ready when you are.' },
  LISTENING: { label: 'Listening', statusText: 'Listening...', description: 'Kavi is listening.' },
  THINKING: { label: 'Thinking', statusText: 'Thinking...', description: 'Kavi is preparing a response.' },
  SPEAKING: { label: 'Speaking', statusText: 'Kavi is speaking.', description: 'Kavi is responding.' },
};

export const SUPPORTED_LANGUAGES = [
  { id: 'en', label: 'English', nativeLabel: 'English', code: 'EN' },
  { id: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', code: 'HI' },
  { id: 'mr', label: 'Marathi', nativeLabel: 'मराठी', code: 'MR' },
];

export const ASSISTANT_MODES = [
  { id: 'assistant', label: 'Assistant Mode', shortLabel: 'Assistant', description: 'Appointments and day-to-day help.' },
  { id: 'meeting', label: 'Meeting Mode', shortLabel: 'Meeting', description: 'Transcription and meeting actions.' },
];

const toDate = (value) => new Date(value).toLocaleDateString('en-CA');
const toTime = (value) => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export function mapAppointment(row) {
  const start = new Date(row.start_time);
  const end = new Date(row.end_time);
  const status = row.status === 'cancelled' ? 'cancelled' : start.getTime() < Date.now() ? 'past' : 'upcoming';
  const isEmail = String(row.contact || '').includes('@');
  return {
    id: row.id,
    bookingRef: row.reference_code,
    customerName: row.customer_name,
    date: toDate(start),
    startTime: toTime(start),
    endTime: toTime(end),
    status,
    contactEmail: isEmail ? row.contact : null,
    contactPhone: isEmail ? null : row.contact,
    topic: row.notes || 'Appointment',
    notes: row.notes || '',
  };
}

export function mapMeeting(row) {
  const transcript = (row.transcript || []).map((item, index) => ({
    id: item.id || `${row.id}-${index}`,
    speaker: item.speaker || 'Speaker 1',
    role: item.role || 'user',
    timestamp: item.timestamp || '00:00:00',
    text: item.text || '',
  }));
  const actionItems = (row.action_items || []).map((item, index) => ({
    id: item.id || `${row.id}-task-${index}`,
    task: item.task,
    owner: item.owner || 'Unassigned',
    dueDate: item.due_date || null,
    priority: item.priority || 'medium',
    status: item.status || 'open',
  }));
  const summary = row.summary || {};
  const start = new Date(row.started_at);
  const duration = row.ended_at ? Math.max(0, Math.round((new Date(row.ended_at) - start) / 1000)) : 0;
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    date: toDate(start),
    language: row.language_detected || 'English',
    duration: `${String(Math.floor(duration / 3600)).padStart(2, '0')}:${String(Math.floor((duration % 3600) / 60)).padStart(2, '0')}:${String(duration % 60).padStart(2, '0')}`,
    participants: [...new Set(transcript.map((item) => item.speaker))],
    transcript,
    summary: {
      overview: summary.overview || (Array.isArray(summary.summary) ? summary.summary.join('\n') : ''),
      keyPoints: summary.key_points || summary.summary || [],
      decisions: row.decisions || [],
      actionItems,
      followUps: summary.follow_ups || [],
    },
  };
}

export function mapPlan(response) {
  return (response.items || []).map((item, index) => {
    const scheduled = item.scheduled_at ? new Date(item.scheduled_at) : null;
    return {
      id: `${item.entry_type}-${item.source_id}-${index}`,
      time: scheduled ? toTime(scheduled) : item.due_date || 'Flexible',
      title: item.title,
      category: item.entry_type === 'appointment' ? 'Appointment' : `Task${item.owner ? ` · ${item.owner}` : ''}`,
      priority: item.priority || 'medium',
      source: item.entry_type === 'appointment' ? 'Appointment' : 'Meeting task',
      sourceId: item.source_id,
      scheduledAt: item.scheduled_at,
      endTime: item.end_time,
      dueDate: item.due_date,
    };
  });
}

export const kaviService = api;
