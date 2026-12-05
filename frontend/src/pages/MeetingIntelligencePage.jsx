import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  CheckSquare,
  Clock,
  Copy,
  FileText,
  GitCommitHorizontal,
  Play,
  Square,
  Users,
} from 'lucide-react';
import { useKavi } from '../context/KaviContext';
import { useKaviVoice } from '../hooks/useKaviVoice';
import { Badge, Button, Card, EmptyState, cn } from '../components/ui/Primitives';

const INSIGHT_TABS = [
  { id: 'summary', label: 'Summary', icon: FileText },
  { id: 'decisions', label: 'Decisions', icon: GitCommitHorizontal },
  { id: 'actions', label: 'Action Items', icon: CheckSquare },
];

function formatMeetingClock(seconds) {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function MeetingIntelligencePage() {
  const { meetings, refreshData, addToast } = useKavi();
  const voice = useKaviVoice('en', 'meeting');

  const [meetingActive, setMeetingActive] = useState(false);
  const [meetingSeconds, setMeetingSeconds] = useState(0);
  const [activeMeetingId, setActiveMeetingId] = useState(null);
  const [insightTab, setInsightTab] = useState('summary');

  useEffect(() => {
    if (!meetingActive) return undefined;
    const id = setInterval(() => setMeetingSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [meetingActive]);

  useEffect(() => {
    if (meetings.length > 0 && !activeMeetingId) {
      setActiveMeetingId(meetings[0].id);
    } else if (meetings.length === 0) {
      setActiveMeetingId(null);
    }
  }, [meetings, activeMeetingId]);

  const activeMeeting = meetings.find((m) => m.id === activeMeetingId) || meetings[0] || null;

  const handleStartMeeting = async () => {
    try { await voice.start(); } catch { return; }
    setMeetingActive(true);
    setMeetingSeconds(0);
    addToast({ title: 'Meeting recording started', description: 'Your mic and selected tab audio are being captured. Make sure everyone has consented.', variant: 'info' });
  };

  const handleStopMeeting = async () => {
    await voice.stop();
    setMeetingActive(false);
    await refreshData().catch(() => {});
    addToast({ title: 'Meeting saved', description: `Transcript and summary saved. Duration ${formatMeetingClock(meetingSeconds)}.`, variant: 'success' });
  };

  const handleCopySummary = async () => {
    if (!activeMeeting) return;
    const { summary } = activeMeeting;
    const formatted = [
      `# ${activeMeeting.title}`,
      `Date: ${activeMeeting.date} | Duration: ${activeMeeting.duration}`,
      '',
      '## 1. Meeting Overview',
      summary.overview,
      '',
      '## 2. Key Discussion Points',
      ...summary.keyPoints.map((p) => `- ${p}`),
      '',
      '## 3. Important Decisions',
      ...summary.decisions.map((d) => `- ${d}`),
      '',
      '## 4. Action Items, Owners & Due Dates',
      ...summary.actionItems.map(
        (a) => `- ${a.task} | Owner: ${a.owner} | Due: ${a.dueDate || 'Not specified'}`
      ),
    ].join('\n');

    try {
      await navigator.clipboard.writeText(formatted);
      addToast({ title: 'Structured summary copied', variant: 'success' });
    } catch {
      addToast({ title: 'Clipboard copy unavailable', variant: 'error' });
    }
  };

  return (
    <div className="space-y-6 animate-kavi-page">
      {/* Header & Session Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F2F2F2]">
            Meeting Intelligence
          </h2>
          <p className="mt-1 text-sm text-[#9A9A9A]">
            Speaker-diarized live transcripts, structured decisions, and assigned action items.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#262626] bg-[#121212] px-3 py-2 text-xs">
            <Clock className="h-3.5 w-3.5 text-[#E8602C]" />
            <span className="font-mono text-[#F2F2F2]">
              {meetingActive
                ? formatMeetingClock(meetingSeconds)
                : activeMeeting?.duration || '00:00:00'}
            </span>
          </div>

          {!meetingActive ? (
            <Button variant="primary" onClick={handleStartMeeting}>
              <Play className="h-3.5 w-3.5" />
              <span>Start Meeting</span>
            </Button>
          ) : (
            <Button variant="danger" onClick={handleStopMeeting}>
              <Square className="h-3.5 w-3.5" />
              <span>Stop Meeting</span>
            </Button>
          )}

        </div>
      </div>

      <div role="note" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">Recording captures your microphone and the browser tab you select. Tell participants and get consent before recording. Kavi only responds after “Hey Kavi”.{meetingActive && <span className="ml-2 text-red-300">● Recording</span>}</div>
      {voice.error && <p role="alert" className="text-sm text-red-400">{voice.error}</p>}
      {voice.notes && <Card padding="p-5"><h3 className="font-display text-lg text-[#F2F2F2]">Saved meeting summary</h3><ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-[#D0D0D0]">{voice.notes.summary?.filter(Boolean).map((line, index) => <li key={index}>{line}</li>)}</ol><div className="mt-4 grid gap-4 md:grid-cols-3"><div><h4 className="text-xs uppercase tracking-wider text-[#9A9A9A]">Decisions</h4>{voice.notes.decisions?.map((item, index) => <p key={index} className="mt-2 text-sm text-[#F2F2F2]">{item}</p>)}</div><div><h4 className="text-xs uppercase tracking-wider text-[#9A9A9A]">Action items</h4>{voice.notes.action_items?.map((item, index) => <p key={index} className="mt-2 text-sm text-[#F2F2F2]">{item.task} · {item.owner} · {item.deadline || "No deadline"}</p>)}</div><div><h4 className="text-xs uppercase tracking-wider text-[#9A9A9A]">Follow-ups</h4>{voice.notes.follow_ups?.map((item, index) => <p key={index} className="mt-2 text-sm text-[#F2F2F2]">{item}</p>)}</div></div></Card>}


      {/* Main Split Workspace: History + Transcript + Insights */}
      {!activeMeeting && !meetingActive ? (
        <EmptyState
          icon={AudioLines}
          title="Your meeting summaries will appear here."
          description="Start a meeting session to capture a speaker-labeled transcript and structured summary."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button variant="primary" size="sm" onClick={handleStartMeeting}>
                <Play className="h-3.5 w-3.5" />
                <span>Start Meeting</span>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left Column: Meeting History + Transcript */}
          <div className="xl:col-span-6 space-y-5">
            {/* History Selector */}
            <Card padding="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
                  Meeting History
                </h3>
                <span className="text-[11px] text-[#666666]">
                  {meetings.length} {meetings.length === 1 ? 'record' : 'records'}
                </span>
              </div>
              {meetings.length === 0 ? (
                <p className="text-xs text-[#9A9A9A]">
                  Saved meeting records will appear here.
                </p>
              ) : (
                <div className="space-y-2">
                  {meetings.map((mtg) => (
                    <button
                      key={mtg.id}
                      type="button"
                      onClick={() => setActiveMeetingId(mtg.id)}
                      className={cn(
                        'w-full rounded-xl border px-3.5 py-2.5 text-left transition-colors',
                        activeMeeting?.id === mtg.id
                          ? 'border-[#E8602C]/50 bg-[#181412]'
                          : 'border-[#262626] bg-[#141414] hover:border-[#363636]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#F2F2F2] truncate">
                          {mtg.title}
                        </span>
                        <span className="text-[11px] font-mono text-[#9A9A9A]">
                          {mtg.duration}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-[#9A9A9A]">
                        <span>{mtg.date}</span>
                        <span>•</span>
                        <span>{mtg.language}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            {/* Live Transcript Area */}
            <Card padding="p-0" className="overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#262626] px-5 py-4">
                <div>
                  <h3 className="text-sm font-medium text-[#F2F2F2]">Live Transcript</h3>
                  <p className="text-[11px] text-[#9A9A9A]">
                    Chronological dialogue with speaker labels
                  </p>
                </div>
                {activeMeeting && (
                  <Badge variant="neutral">
                    <Users className="h-3 w-3" />
                    <span>{activeMeeting.participants.length} speakers</span>
                  </Badge>
                )}
              </div>

              <div className="p-5 max-h-[460px] overflow-y-auto">
                {!activeMeeting && !meetingActive ? (
                  <EmptyState
                    compact
                    icon={AudioLines}
                    title={
                      meetingActive
                        ? 'Meeting timer active — awaiting audio stream.'
                        : 'No transcript selected.'
                    }
                    description="Speaker-diarized transcript chunks will appear here in real time once backend WebSocket transcription is connected."
                  />
                ) : (
                  <div className="space-y-3.5">
                {(meetingActive ? voice.lines : (activeMeeting?.transcript || [])).map((line, index) => {
                      const isKavi = line.role === 'assistant';
                      return (
                        <div
                          key={line.id || index}
                          className={cn(
                            'rounded-xl border px-4 py-3',
                            isKavi
                              ? 'border-[#E8602C]/30 bg-[#151210]'
                              : 'border-[#262626] bg-[#151515]'
                          )}
                        >
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span
                              className={cn(
                                'font-medium',
                                isKavi ? 'text-[#FF7A2E]' : 'text-[#F2F2F2]'
                              )}
                            >
                              {line.speaker}
                            </span>
                            <span className="font-mono text-[#666666]">{line.timestamp}</span>
                          </div>
                          <p className="text-xs sm:text-sm leading-relaxed text-[#F2F2F2]/90">
                            {line.text}
                          </p>
                        </div>
                      );
                    })}
                {meetingActive && voice.interim && <div className="rounded-xl border border-[#262626] px-4 py-3 text-sm text-[#9A9A9A]">{voice.interim}</div>}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Right Column: Generated Intelligence Panel */}
          <div className="xl:col-span-6">
            <Card padding="p-0" className="h-full flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] px-5 py-3.5">
                <div className="flex items-center gap-1" role="tablist" aria-label="Meeting insights">
                  {INSIGHT_TABS.map((tab) => {
                    const Icon = tab.icon;
                    const active = insightTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInsightTab(tab.id)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                          active
                            ? 'bg-[#E8602C]/15 text-[#FF7A2E] border border-[#E8602C]/35'
                            : 'text-[#9A9A9A] hover:text-[#F2F2F2] border border-transparent'
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!activeMeeting}
                  onClick={handleCopySummary}
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Summary</span>
                </Button>
              </div>

              <div className="p-5 flex-1 overflow-y-auto">
                {!activeMeeting ? (
                  <EmptyState
                    compact
                    icon={FileText}
                    title="Insights pending meeting transcript."
                    description="Overview, key discussion points, important decisions, action items, assigned owners, and due dates are generated after a meeting."
                  />
                ) : insightTab === 'summary' ? (
                  <div className="space-y-5">
                    {/* 1. Meeting Overview */}
                    <section>
                      <h4 className="text-xs font-medium uppercase tracking-wider text-[#E8602C]">
                        1. Meeting Overview
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#F2F2F2]/90">
                        {activeMeeting.summary.overview}
                      </p>
                    </section>

                    {/* 2. Key Discussion Points */}
                    <section>
                      <h4 className="text-xs font-medium uppercase tracking-wider text-[#E8602C]">
                        2. Key Discussion Points
                      </h4>
                      <ul className="mt-2 space-y-1.5">
                        {activeMeeting.summary.keyPoints.map((pt, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-[#9A9A9A]">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#E8602C] shrink-0" />
                            <span className="text-[#F2F2F2]/85">{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    {/* 3. Important Decisions */}
                    <section>
                      <h4 className="text-xs font-medium uppercase tracking-wider text-[#E8602C]">
                        3. Important Decisions
                      </h4>
                      <ul className="mt-2 space-y-2">
                        {activeMeeting.summary.decisions.map((dec, i) => (
                          <li
                            key={i}
                            className="rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2.5 text-xs sm:text-sm text-[#F2F2F2]"
                          >
                            {dec}
                          </li>
                        ))}
                      </ul>
                    </section>

                    {/* 4, 5, 6: Action Items, Assigned Owners, Due Dates */}
                    <section>
                      <h4 className="text-xs font-medium uppercase tracking-wider text-[#E8602C]">
                        4. Action Items • 5. Assigned Owners • 6. Due Dates
                      </h4>
                      <div className="mt-2 space-y-2.5">
                        {activeMeeting.summary.actionItems.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-[#262626] bg-[#151515] p-3.5"
                          >
                            <p className="text-xs sm:text-sm font-medium text-[#F2F2F2]">
                              {item.task}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#9A9A9A]">
                              <span>
                                Owner: <strong className="text-[#F2F2F2] font-medium">{item.owner}</strong>
                              </span>
                              <span>•</span>
                              <span>
                                Due:{' '}
                                <strong className="text-[#FF7A2E] font-medium">
                                  {item.dueDate || 'Not mentioned'}
                                </strong>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>
                ) : insightTab === 'decisions' ? (
                  <div className="space-y-3">
                    <h4 className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
                      Important Decisions
                    </h4>
                    {activeMeeting.summary.decisions.map((dec, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-[#262626] bg-[#151515] p-4 text-sm text-[#F2F2F2]"
                      >
                        {dec}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <h4 className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">
                      Action Items, Owners & Due Dates
                    </h4>
                    {activeMeeting.summary.actionItems.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#262626] bg-[#151515] p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium text-[#F2F2F2]">{item.task}</p>
                          <Badge variant={item.priority === 'high' ? 'accent' : 'neutral'}>
                            {item.priority}
                          </Badge>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-[#9A9A9A]">
                          <span>Owner: {item.owner}</span>
                          <span>Due: {item.dueDate || 'Not mentioned'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
