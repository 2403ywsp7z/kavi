import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Clock,
  Mail,
  Phone,
  Search,
  User,
  XCircle,
} from 'lucide-react';
import { useKavi } from '../context/KaviContext';
import { api } from '../services/kaviApi';
import { Badge, Button, Card, EmptyState, Modal, cn } from '../components/ui/Primitives';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'cancelled', label: 'Cancelled' },
];

const STATUS_BADGE = {
  upcoming: { label: 'Upcoming', variant: 'accent' },
  past: { label: 'Past', variant: 'neutral' },
  cancelled: { label: 'Cancelled', variant: 'error' },
};

export function AppointmentsPage() {
  const {
    appointments,
    refreshData,
    addToast,
  } = useKavi();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  // Modal states
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);

  const [rescheduleForm, setRescheduleForm] = useState({
    date: '',
    startTime: '',
    endTime: '',
  });

  const counts = useMemo(() => {
    return {
      total: appointments.length,
      upcoming: appointments.filter((a) => a.status === 'upcoming').length,
      past: appointments.filter((a) => a.status === 'past').length,
      cancelled: appointments.filter((a) => a.status === 'cancelled').length,
    };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      const matchesStatus = statusFilter === 'all' || apt.status === statusFilter;
      const matchesDate = !dateFilter || apt.date === dateFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        apt.customerName.toLowerCase().includes(q) ||
        apt.bookingRef.toLowerCase().includes(q) ||
        (apt.topic && apt.topic.toLowerCase().includes(q));
      return matchesStatus && matchesDate && matchesQuery;
    });
  }, [appointments, statusFilter, dateFilter, searchQuery]);

  const openRescheduleModal = (apt) => {
    setRescheduleTarget(apt);
    setRescheduleForm({
      date: apt.date,
      startTime: apt.startTime,
      endTime: apt.endTime,
    });
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    try {
      const start = new Date(`${rescheduleForm.date}T${rescheduleForm.startTime}:00+05:30`);
      const end = new Date(`${rescheduleForm.date}T${rescheduleForm.endTime}:00+05:30`);
      await api.reschedule(rescheduleTarget.id, { start_time: start.toISOString(), end_time: end.toISOString() });
      await refreshData();
      addToast({ title: 'Appointment rescheduled', description: `${rescheduleTarget.customerName}'s booking was updated.`, variant: 'success' });
      setRescheduleTarget(null);
    } catch (error) { addToast({ title: 'Could not reschedule', description: error.message, variant: 'error' }); }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    try {
      await api.cancel(cancelTarget.id);
      await refreshData();
      addToast({ title: 'Appointment cancelled', description: `Booking ${cancelTarget.bookingRef} was cancelled.`, variant: 'success' });
      setCancelTarget(null);
    } catch (error) { addToast({ title: 'Could not cancel', description: error.message, variant: 'error' }); }
  };

  return (
    <div className="space-y-6 animate-kavi-page">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F2F2F2]">Appointments</h2>
          <p className="mt-1 text-sm text-[#9A9A9A]">
            Manage voice-booked consultations, schedules, and booking references.
          </p>
        </div>

      </div>


      {/* Overview Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Total Bookings', value: counts.total },
          { label: 'Upcoming', value: counts.upcoming },
          { label: 'Past', value: counts.past },
          { label: 'Cancelled', value: counts.cancelled },
        ].map((stat) => (
          <Card key={stat.label} padding="p-4">
            <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">{stat.label}</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-display text-2xl text-[#F2F2F2]">{stat.value}</span>
            </div>
          </Card>
        ))}
      </div>

      {/* Filters & Search */}
      <Card padding="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Status filter">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    'rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'bg-[#E8602C] text-[#0A0A0A]'
                      : 'bg-[#171717] text-[#9A9A9A] hover:text-[#F2F2F2] border border-[#262626]'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9A9A9A]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer or reference..."
                aria-label="Search appointments"
                className="h-9 w-full sm:w-64 rounded-xl border border-[#262626] bg-[#0E0E0E] pl-9 pr-3 text-xs text-[#F2F2F2] placeholder:text-[#666666] focus:border-[#E8602C] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="h-9 rounded-xl border border-[#262626] bg-[#0E0E0E] px-3 text-xs text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none [color-scheme:dark]"
              />
              {dateFilter && (
                <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>
                  Clear
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Appointments List or Honest Empty State */}
      {filteredAppointments.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={
            appointments.length === 0
              ? 'No appointments yet.'
              : 'No matching appointments found.'
          }
          description={
            appointments.length === 0
              ? 'Appointments you book with Kavi will appear here.'
              : 'Try adjusting your search query, status tab, or date filter.'
          }
          action={
            appointments.length > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setDateFilter('');
                }}
              >
                Reset Filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredAppointments.map((apt) => {
            const statusMeta = STATUS_BADGE[apt.status] || STATUS_BADGE.upcoming;
            return (
              <Card key={apt.id} interactive padding="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-base font-medium text-[#F2F2F2]">
                        {apt.customerName}
                      </span>
                      <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      <span className="rounded-md border border-[#262626] bg-[#0E0E0E] px-2 py-0.5 text-[11px] font-mono text-[#9A9A9A]">
                        {apt.bookingRef}
                      </span>
                    </div>

                    {apt.topic && <p className="text-xs text-[#9A9A9A]">{apt.topic}</p>}

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#9A9A9A]">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#E8602C]" />
                        {apt.date}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#E8602C]" />
                        {apt.startTime} – {apt.endTime}
                      </span>
                      {apt.contactEmail && (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5" />
                          {apt.contactEmail}
                        </span>
                      )}
                      {apt.contactPhone && (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5" />
                          {apt.contactPhone}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSelectedAppointment(apt)}
                    >
                      View Details
                    </Button>
                    {apt.status !== 'cancelled' && (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openRescheduleModal(apt)}
                        >
                          Reschedule
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setCancelTarget(apt)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Modal
        open={Boolean(selectedAppointment)}
        onClose={() => setSelectedAppointment(null)}
        title="Appointment Details"
        subtitle={
          selectedAppointment
            ? `Booking Reference: ${selectedAppointment.bookingRef}`
            : undefined
        }
        footer={
          selectedAppointment && (
            <>
              <Button variant="ghost" onClick={() => setSelectedAppointment(null)}>
                Close
              </Button>
              {selectedAppointment.status !== 'cancelled' && (
                <Button
                  variant="primary"
                  onClick={() => {
                    const target = selectedAppointment;
                    setSelectedAppointment(null);
                    openRescheduleModal(target);
                  }}
                >
                  Reschedule
                </Button>
              )}
            </>
          )
        }
      >
        {selectedAppointment && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Customer</p>
                <p className="mt-1 flex items-center gap-2 text-[#F2F2F2] font-medium">
                  <User className="h-3.5 w-3.5 text-[#E8602C]" />
                  {selectedAppointment.customerName}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Status</p>
                <div className="mt-1">
                  <Badge variant={STATUS_BADGE[selectedAppointment.status]?.variant || 'neutral'}>
                    {STATUS_BADGE[selectedAppointment.status]?.label}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Date</p>
                <p className="mt-1 text-[#F2F2F2]">{selectedAppointment.date}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Time Window</p>
                <p className="mt-1 text-[#F2F2F2]">
                  {selectedAppointment.startTime} – {selectedAppointment.endTime}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Email</p>
                <p className="mt-1 text-[#F2F2F2]">
                  {selectedAppointment.contactEmail || 'Not provided'}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Phone</p>
                <p className="mt-1 text-[#F2F2F2]">
                  {selectedAppointment.contactPhone || 'Not provided'}
                </p>
              </div>
            </div>
            {selectedAppointment.notes && (
              <div className="rounded-xl border border-[#262626] bg-[#0D0D0D] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#9A9A9A]">Notes</p>
                <p className="mt-1 text-xs leading-relaxed text-[#F2F2F2]">
                  {selectedAppointment.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Appointment"
        subtitle={
          rescheduleTarget
            ? `${rescheduleTarget.customerName} • ${rescheduleTarget.bookingRef}`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setRescheduleTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" form="reschedule-form" variant="primary">
              Confirm New Time
            </Button>
          </>
        }
      >
        <form id="reschedule-form" onSubmit={handleConfirmReschedule} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#9A9A9A] mb-1.5">
              Appointment Date
            </label>
            <input
              type="date"
              required
              value={rescheduleForm.date}
              onChange={(e) => setRescheduleForm((f) => ({ ...f, date: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-sm text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none [color-scheme:dark]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#9A9A9A] mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                required
                value={rescheduleForm.startTime}
                onChange={(e) => setRescheduleForm((f) => ({ ...f, startTime: e.target.value }))}
                className="h-10 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-sm text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none [color-scheme:dark]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9A9A9A] mb-1.5">
                End Time
              </label>
              <input
                type="time"
                required
                value={rescheduleForm.endTime}
                onChange={(e) => setRescheduleForm((f) => ({ ...f, endTime: e.target.value }))}
                className="h-10 w-full rounded-xl border border-[#262626] bg-[#0D0D0D] px-3 text-sm text-[#F2F2F2] focus:border-[#E8602C] focus:outline-none [color-scheme:dark]"
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment"
        subtitle={
          cancelTarget ? `Booking Reference ${cancelTarget.bookingRef}` : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>
              Keep Appointment
            </Button>
            <Button variant="danger" onClick={handleConfirmCancel}>
              Confirm Cancellation
            </Button>
          </>
        }
      >
        {cancelTarget && (
          <div className="flex items-start gap-3">
            <XCircle className="h-5 w-5 text-[#D2543F] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-sm text-[#F2F2F2]">
                Are you sure you want to cancel the appointment for{' '}
                <span className="font-medium">{cancelTarget.customerName}</span> on{' '}
                <span>{cancelTarget.date}</span>?
              </p>
              <p className="text-xs text-[#9A9A9A]">
                This updates the saved appointment in your Kavi workspace.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
