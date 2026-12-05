import React, { useState } from 'react';
import {
  CalendarClock,
  CalendarDays,
  CheckSquare,
  Clock,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useKavi } from '../context/KaviContext';
import { Badge, Button, Card, EmptyState, cn } from '../components/ui/Primitives';

const PRIORITY_STYLE = {
  high: { label: 'High Priority', variant: 'accent' },
  medium: { label: 'Medium', variant: 'neutral' },
  low: { label: 'Low', variant: 'neutral' },
};

export function DailyPlannerPage() {
  const {
    planBlocks,
    plannerMeta,
    appointments,
    meetings,
    dataError,
    addToast,
    navigate,
    refreshData,
  } = useKavi();

  const [selectedDay, setSelectedDay] = useState('today');
  const [generating, setGenerating] = useState(false);

  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const formatLongDate = (d) =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(d);

  const upcomingAppointments = appointments.filter((a) => a.status === 'upcoming');
  const openActionItems = meetings.flatMap((m) => m.summary?.actionItems || []);
  const selectDay = async (day) => {
    setSelectedDay(day);
    try { await refreshData(day); }
    catch { addToast({ title: 'Schedule is temporarily unavailable', description: 'Please try again in a moment.', variant: 'error' }); }
  };

  const handleGenerateTomorrowPlan = async () => {
    setGenerating(true);
    setSelectedDay('tomorrow');
    try { await refreshData('tomorrow'); addToast({ title: 'Tomorrow’s plan updated', variant: 'success' }); }
    catch { addToast({ title: 'Schedule is temporarily unavailable', description: 'Please try again in a moment.', variant: 'error' }); }
    finally { setGenerating(false); }
  };

  return (
    <div className="space-y-6 animate-kavi-page">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E8602C]">
            Daily Planning
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl text-[#F2F2F2]">
            Your day, organized by Kavi.
          </h2>
          <p className="mt-1 text-sm text-[#9A9A9A]">
            {selectedDay === 'today' ? formatLongDate(today) : formatLongDate(tomorrow)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Today / Tomorrow switcher */}
          <div className="inline-flex rounded-xl border border-[#262626] bg-[#121212] p-1">
            <button
              type="button"
              onClick={() => selectDay('today')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                selectedDay === 'today'
                  ? 'bg-[#1E1E1E] text-[#F2F2F2]'
                  : 'text-[#9A9A9A] hover:text-[#F2F2F2]'
              )}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => selectDay('tomorrow')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                selectedDay === 'tomorrow'
                  ? 'bg-[#1E1E1E] text-[#F2F2F2]'
                  : 'text-[#9A9A9A] hover:text-[#F2F2F2]'
              )}
            >
              Tomorrow’s Schedule
            </button>
          </div>

          <Button
            variant="primary"
            onClick={handleGenerateTomorrowPlan}
            disabled={generating}
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{generating ? 'Checking Schedule...' : "Generate Tomorrow's Plan"}</span>
          </Button>

        </div>
      </div>

      {dataError && <Card padding="p-4" className="text-sm text-[#C8C8C8]">Schedule details are temporarily unavailable. Your saved appointments and tasks will appear here when ready.</Card>}


      {/* Daily Overview Card */}
      <Card padding="p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Selected View</p>
            <p className="mt-1 text-sm font-medium text-[#F2F2F2]">
              {selectedDay === 'today' ? "Today's Plan" : "Tomorrow's Schedule"}
            </p>
            <p className="mt-0.5 text-xs text-[#9A9A9A]">
              {selectedDay === 'today' ? formatLongDate(today) : formatLongDate(tomorrow)}
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">
              Upcoming Appointments
            </p>
            <p className="mt-1 font-display text-2xl text-[#F2F2F2]">
              {upcomingAppointments.length}
            </p>
            <p className="text-[11px] text-[#9A9A9A]">
              {upcomingAppointments.length === 0 ? 'No upcoming appointments' : 'From your saved schedule'}
            </p>
          </div>

          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">
              Open Meeting Action Items
            </p>
            <p className="mt-1 font-display text-2xl text-[#F2F2F2]">{openActionItems.length}</p>
            <p className="text-[11px] text-[#9A9A9A]">
              {openActionItems.length === 0 ? 'No open action items' : 'From saved meetings'}
            </p>
          </div>
        </div>
      </Card>

      {/* Main Layout: Timeline + Side Panels */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Timeline Layout */}
        <Card className="xl:col-span-7" padding="p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-medium text-[#F2F2F2]">
                {selectedDay === 'today' ? 'Daily Timeline' : "Tomorrow's Timeline"}
              </h3>
              <p className="text-xs text-[#9A9A9A]">
                Time-blocked focus windows, appointments, and prioritized tasks
              </p>
            </div>
            <Clock className="h-4 w-4 text-[#9A9A9A]" />
          </div>

          {planBlocks.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={
                selectedDay === 'tomorrow'
                  ? "Tomorrow's plan has not been generated yet."
                  : 'No scheduled blocks for today.'
              }
              description="Your appointments and open meeting tasks will appear here when scheduled."
            />
          ) : (
            <div className="relative space-y-4 pl-5 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-[#262626]">
              {planBlocks.map((block) => {
                const prio = PRIORITY_STYLE[block.priority] || PRIORITY_STYLE.medium;
                return (
                  <div key={block.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute -left-[18px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#121212]',
                        block.priority === 'high' ? 'bg-[#E8602C]' : 'bg-[#666666]'
                      )}
                    />
                    <div className="rounded-xl border border-[#262626] bg-[#151515] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#FF7A2E]">{block.time}</span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={prio.variant}>{prio.label}</Badge>
                          <Badge variant="neutral">{block.source}</Badge>
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-medium text-[#F2F2F2]">{block.title}</p>
                      <p className="mt-1 text-xs text-[#9A9A9A]">{block.category}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {plannerMeta.clash_warnings?.length > 0 && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200"><strong>Schedule clashes</strong>{plannerMeta.clash_warnings.map((warning, i) => <p key={i} className="mt-1">{typeof warning === 'string' ? warning : warning.title || warning.customer_name || 'Overlapping appointment'}</p>)}</div>}
          {plannerMeta.free_slots?.length > 0 && <div className="mt-4"><p className="text-xs font-medium uppercase tracking-wider text-[#9A9A9A]">Nearest free slots</p><div className="mt-2 flex flex-wrap gap-2">{plannerMeta.free_slots.slice(0, 6).map((slot) => <Badge key={slot} variant="neutral">{slot}</Badge>)}</div></div>}
        </Card>

        {/* Right Column: Upcoming Appointments & Open Action Items */}
        <div className="xl:col-span-5 space-y-5">
          <Card padding="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[#E8602C]" />
                <h3 className="text-sm font-medium text-[#F2F2F2]">Upcoming Appointments</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('appointments')}>
                Manage
              </Button>
            </div>
            {upcomingAppointments.length === 0 ? (
              <EmptyState
                compact
                title="No appointments yet."
                description="Booked appointments will feed directly into your daily timeline."
              />
            ) : (
              <div className="space-y-2.5">
                {upcomingAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2.5"
                  >
                    <p className="text-xs font-medium text-[#F2F2F2]">{apt.customerName}</p>
                    <p className="mt-0.5 text-[11px] text-[#9A9A9A]">
                      {apt.date} • {apt.startTime} – {apt.endTime}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-[#E8602C]" />
                <h3 className="text-sm font-medium text-[#F2F2F2]">Open Meeting Action Items</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('meetings')}>
                Meetings
              </Button>
            </div>
            {openActionItems.length === 0 ? (
              <EmptyState
                compact
                title="No open action items."
                description="Action items extracted from Meeting Intelligence will appear here with priority indicators."
              />
            ) : (
              <div className="space-y-2.5">
                {openActionItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[#262626] bg-[#151515] px-3.5 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-medium text-[#F2F2F2]">{item.task}</p>
                      <Badge variant={item.priority === 'high' ? 'accent' : 'neutral'}>
                        {item.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-[#9A9A9A]">
                      Owner: {item.owner} • Due: {item.dueDate || 'TBD'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
