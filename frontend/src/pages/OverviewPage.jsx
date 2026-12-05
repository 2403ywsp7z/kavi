import React from 'react';
import {
  Activity,
  ArrowRight,
  AudioLines,
  CalendarClock,
  CalendarDays,
  Mic,
  Sparkles,
  Phone,
  Mail,
} from 'lucide-react';
import { useKavi } from '../context/KaviContext';
import { api } from '../services/kaviApi';
import { VOICE_STATES } from '../services/kaviAdapter';
import { Badge, Button, Card, EmptyState } from '../components/ui/Primitives';
import { KaviOrb } from '../components/voice/KaviOrb';

export function OverviewPage() {
  const {
    navigate,
    setAssistantMode,
    voiceState,
    appointments,
    meetings,
    planBlocks,
    language,
    handoffs,
    refreshData,
    addToast,
  } = useKavi();
  const [support, setSupport] = React.useState(null);
  const [metricsSummary, setMetricsSummary] = React.useState(null);
  React.useEffect(() => { api.businessConfig().then(setSupport).catch(() => {}); api.analyticsOverview().then(setMetricsSummary).catch(() => {}); }, []);

  const handleQuickStart = () => {
    setAssistantMode('assistant');
    navigate('voice');
  };

  const handleMeetingModeShortcut = () => {
    setAssistantMode('meeting');
    navigate('meetings');
  };

  const upcomingAppointments = appointments.filter((a) => a.status === 'upcoming');

  return (
    <div className="space-y-8 animate-kavi-page">
      {/* Editorial Hero Heading */}
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#E8602C]">
            Voice Intelligence Workspace
          </p>
          <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-[42px] leading-[1.12] tracking-tight text-[#F2F2F2]">
            Your conversations, intelligently managed.
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[#9A9A9A]">
            Meet Kavi, your AI-powered voice assistant.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="neutral">
            Language: {language === 'hi-en' ? 'Hinglish' : 'English'}
          </Badge>
          <Badge variant="success">Workspace</Badge>
        </div>
      </section>

      {/* Central Visual Highlight: Voice Assistant Stage */}
      <Card
        padding="p-6 sm:p-8 lg:p-10"
        className="relative overflow-hidden border-[#2A2A2A] bg-gradient-to-b from-[#141414] via-[#121212] to-[#0E0E0E]"
      >
        {/* Subtle ambient accent radial */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[340px] w-[340px] rounded-full bg-[#E8602C]/[0.06] blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 flex justify-center">
            <KaviOrb
              state={voiceState}
              size="hero"
              onClick={() => navigate('voice')}
            />
          </div>

          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E8602C]/30 bg-[#E8602C]/10 px-3 py-1 text-[11px] font-medium text-[#FF7A2E]">
                <Sparkles className="h-3 w-3" />
                <span>Central Voice Interface</span>
              </div>
              <h3 className="font-display text-2xl sm:text-3xl text-[#F2F2F2]">
                Ready to listen, summarize, and organize your day.
              </h3>
              <p className="text-sm leading-relaxed text-[#9A9A9A] max-w-xl mx-auto lg:mx-0">
                Talk to Kavi, manage appointments, review meeting notes, and organize your day.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <Button variant="primary" size="lg" onClick={handleQuickStart}>
                <Mic className="h-4 w-4" />
                <span>Open Voice Assistant</span>
              </Button>
              <Button variant="secondary" size="lg" onClick={handleMeetingModeShortcut}>
                <AudioLines className="h-4 w-4 text-[#E8602C]" />
                <span>Meeting Mode</span>
              </Button>
              <Button variant="ghost" size="lg" onClick={() => navigate('voice')}>
                <span>Open Voice Stage</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Supporting Workspace Previews (2x2 Grid, Honest Empty States) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Upcoming Appointments */}
        <Card interactive className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#161616] text-[#E8602C]">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#F2F2F2]">Upcoming Appointments</h3>
              <p className="text-[11px] text-[#9A9A9A]">Upcoming confirmed bookings</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('appointments')}>
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {upcomingAppointments.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarClock}
              title="No appointments yet."
              description="Confirmed appointments will appear here."
              action={
                <Button variant="secondary" size="sm" onClick={() => navigate('appointments')}>
                  Open Appointments
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingAppointments.slice(0, 2).map((apt) => (
                <div
                  key={apt.id}
                  className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-medium text-[#F2F2F2]">{apt.customerName}</p>
                    <p className="text-[11px] text-[#9A9A9A]">
                      {apt.date} • {apt.startTime} – {apt.endTime}
                    </p>
                  </div>
                  <Badge variant="success">Booked</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Meeting Summaries */}
        <Card interactive className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#161616] text-[#E8602C]">
                <AudioLines className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#F2F2F2]">Recent Meeting Summaries</h3>
                <p className="text-[11px] text-[#9A9A9A]">Decisions, owners, and key discussions</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('meetings')}>
              <span>Open</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {meetings.length === 0 ? (
            <EmptyState
              compact
              icon={AudioLines}
              title="Your meeting summaries will appear here."
              description="Start a meeting session to capture speaker-labeled transcripts and structured action items."
              action={
                <Button variant="secondary" size="sm" onClick={() => navigate('meetings')}>
                  Go to Meeting Intelligence
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {meetings.slice(0, 2).map((mtg) => (
                <div
                  key={mtg.id}
                  className="rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#F2F2F2] truncate">{mtg.title}</p>
                    <Badge variant="neutral">{mtg.status || 'Saved'}</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-[#9A9A9A] line-clamp-2">
                    {mtg.summary.overview}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Daily Plan */}
        <Card interactive className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#161616] text-[#E8602C]">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#F2F2F2]">Daily Plan</h3>
                <p className="text-[11px] text-[#9A9A9A]">Prioritized schedule & action timeline</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('planner')}>
              <span>Planner</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {planBlocks.length === 0 ? (
            <EmptyState
              compact
              icon={CalendarDays}
              title="Start your first conversation with Kavi."
              description="Your appointments and open meeting tasks will appear here."
              action={
                <Button variant="secondary" size="sm" onClick={() => navigate('planner')}>
                  Open Daily Planner
                </Button>
              }
            />
          ) : (
            <div className="space-y-2">
              {planBlocks.slice(0, 3).map((block) => (
                <div
                  key={block.id}
                  className="flex items-center justify-between rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#F2F2F2] truncate">{block.title}</p>
                    <p className="text-[11px] text-[#9A9A9A]">{block.time}</p>
                  </div>
                  <Badge variant="neutral">{block.source}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Performance Overview */}
        <Card interactive className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#262626] bg-[#161616] text-[#E8602C]">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#F2F2F2]">Performance Overview</h3>
                <p className="text-[11px] text-[#9A9A9A]">STT, LLM, TTS latency & token usage</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('analytics')}>
              <span>Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3">{[
            ['Turns', metricsSummary?.total_turns ?? 0],
            ['Sessions', metricsSummary?.total_sessions ?? 0],
            ['Avg. latency', metricsSummary?.avg_total_latency_ms == null ? '—' : `${metricsSummary.avg_total_latency_ms} ms`],
            ['API cost', `$${Number(metricsSummary?.total_estimated_cost_usd || 0).toFixed(4)}`],
          ].map(([label, value]) => <div key={label} className="rounded-xl border border-[#262626] bg-[#151515] p-3"><p className="text-[11px] text-[#9A9A9A]">{label}</p><p className="mt-1 font-display text-lg text-[#F2F2F2]">{value}</p></div>)}</div>
        </Card>
      </div>

      {(handoffs.length > 0 || support) && <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {handoffs.length > 0 && <Card padding="p-5" className="border-[#E8602C]/40">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-display text-lg text-[#F2F2F2]">Needs human</h3><Badge variant="accent">{handoffs.length} open</Badge></div>
          <div className="space-y-3">{handoffs.slice(0, 3).map((item) => <div key={item.id} className="rounded-xl border border-[#262626] bg-[#151515] p-3">
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-medium text-[#F2F2F2]">{item.reason}</p><Badge variant="neutral">{item.status}</Badge></div>
            <p className="mt-1 text-xs text-[#9A9A9A]">{item.summary}</p>
            {item.name && <p className="mt-2 text-xs text-[#D0D0D0]">{item.name}{item.phone ? ` · ${item.phone}` : ''}{item.preferred_time ? ` · ${item.preferred_time}` : ''}</p>}
            <Button variant="secondary" size="sm" className="mt-3" onClick={async () => { try { await api.updateHandoff(item.id, 'resolved'); await refreshData(); addToast({ title: 'Handoff marked resolved', variant: 'success' }); } catch (e) { addToast({ title: 'Could not update handoff', description: e.message, variant: 'error' }); } }}>Mark resolved</Button>
          </div>)}</div>
        </Card>}
        {support && <Card padding="p-5"><h3 className="font-display text-lg text-[#F2F2F2]">Contact the team</h3><p className="mt-1 text-xs text-[#9A9A9A]">Monday–Saturday, 9 AM–6 PM IST</p><div className="mt-4 flex flex-wrap gap-4 text-sm">{support.support_phone && <a className="inline-flex items-center gap-2 text-[#F2F2F2] hover:text-[#FF7A2E]" href={`tel:${support.support_phone}`}><Phone className="h-4 w-4 text-[#E8602C]"/>{support.support_phone}</a>}{support.support_email && <a className="inline-flex items-center gap-2 text-[#F2F2F2] hover:text-[#FF7A2E]" href={`mailto:${support.support_email}`}><Mail className="h-4 w-4 text-[#E8602C]"/>{support.support_email}</a>}</div></Card>}
      </div>}
    </div>
  );
}
