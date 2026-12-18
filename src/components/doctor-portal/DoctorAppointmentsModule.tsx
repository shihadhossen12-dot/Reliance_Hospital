import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Eye,
  PhoneCall,
  RefreshCw,
  Search,
  Stethoscope,
  UserX,
} from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { formatBnTime, toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

type ApptFilter = 'today' | 'upcoming' | 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show' | 'all';

interface DoctorAppointmentsModuleProps {
  onStartConsultation: (appointmentId: number, patientId?: number | null) => void;
  onOpenPatients: () => void;
}

export const DoctorAppointmentsModule: React.FC<DoctorAppointmentsModuleProps> = ({
  onStartConsultation,
}) => {
  const [filter, setFilter] = useState<ApptFilter>('today');
  const [dateFilter, setDateFilter] = useState('');
  const [q, setQ] = useState('');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [actionRequests, setActionRequests] = useState<any[]>([]);
  const [today, setToday] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [detailAppt, setDetailAppt] = useState<any | null>(null);
  const [followUpModal, setFollowUpModal] = useState<any | null>(null);
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpReason, setFollowUpReason] = useState('');

  const [reqModal, setReqModal] = useState<{ appt: any; type: 'reschedule' | 'cancel' } | null>(null);
  const [reqForm, setReqForm] = useState({ requestedDate: '', requestedTimeSlot: '', reason: '' });

  const load = async (targetFilter = filter, targetDate = dateFilter) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ filter: targetFilter });
      if (targetDate) params.set('date', targetDate);
      if (q.trim()) params.set('q', q.trim());

      const res = await doctorFetch(`/api/doctor-portal/appointments?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'অ্যাপয়েন্টমেন্ট লোড হয়নি।');
      setAppointments(json.appointments || []);
      setActionRequests(json.actionRequests || []);
      setToday(json.today || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(filter, dateFilter);
  }, [filter, dateFilter]);

  const handleCallNext = async () => {
    setBusy(true);
    try {
      const res = await doctorFetch('/api/doctor-portal/appointments/call-next', {
        method: 'POST',
        body: JSON.stringify({ date: dateFilter || today }),
      });
      const json = await res.json();
      if (res.ok && json.called) {
        setToast(`সিরিয়াল #${toBnDigits(json.called.serialNumber)} (${json.called.patientName}) চেম্বারে ডাকা হয়েছে।`);
        await load();
      } else {
        setToast('অপেক্ষমাণ কোনো রোগী নেই।');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSetStatus = async (apptId: number, status: string) => {
    setBusy(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/appointments/${apptId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setToast('অ্যাপয়েন্টমেন্ট স্ট্যাটাস আপডেট হয়েছে।');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleStartConsult = async (appt: any) => {
    setBusy(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/appointments/${appt.id}/start-consultation`, {
        method: 'POST',
      });
      const json = await res.json();
      if (res.ok) {
        onStartConsultation(appt.id, json.patientId);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpModal) return;
    setBusy(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/appointments/${followUpModal.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({
          status: followUpModal.status === 'waiting' ? 'done' : followUpModal.status,
          followUpDate,
          followUpReason: followUpReason || 'Scheduled follow-up',
        }),
      });
      if (res.ok) {
        setFollowUpModal(null);
        setToast('ফলো-আপ তারিখ সংরক্ষণ করা হয়েছে।');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitActionRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqModal) return;
    setBusy(true);
    try {
      const res = await doctorFetch(`/api/doctor-portal/appointments/${reqModal.appt.id}/request`, {
        method: 'POST',
        body: JSON.stringify({
          requestType: reqModal.type,
          requestedDate: reqForm.requestedDate || undefined,
          requestedTimeSlot: reqForm.requestedTimeSlot || undefined,
          reason: reqForm.reason,
        }),
      });
      if (res.ok) {
        setReqModal(null);
        setReqForm({ requestedDate: '', requestedTimeSlot: '', reason: '' });
        setToast('অনুরোধ রিসেপশন/প্রশাসকের কাছে পাঠানো হয়েছে।');
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const filterTabs: Array<{ key: ApptFilter; label: string }> = [
    { key: 'today', label: "Today's" },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'pending', label: 'Pending' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
    { key: 'no_show', label: 'No-show' },
    { key: 'all', label: 'All' },
  ];

  return (
    <div className="space-y-6">
      {toast && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900 flex items-center justify-between">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-teal-700 cursor-pointer">✕</button>
        </div>
      )}

      <SectionCard
        title="My Appointments & Chamber Queue"
        subtitle="রোগীর অ্যাপয়েন্টমেন্ট পরিচালনা, কনসালটেশন শুরু, ফলো-আপ ও রিশিডিউল অনুরোধ (বিলিং তথ্য ডাক্তার পোর্টাল থেকে পৃথক)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleCallNext}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>পরবর্তী সিরিয়াল ডাকুন</span>
            </button>
            <button
              type="button"
              onClick={() => load()}
              className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        }
      >
        {/* Filter Pills + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-1.5">
            {filterTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setFilter(t.key);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  filter === t.key && !dateFilter
                    ? 'bg-[#0B2545] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              load();
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="নাম, মোবাইল বা কোড..."
                className="rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-xs text-rose-600 font-semibold cursor-pointer"
              >
                Clear Date
              </button>
            )}
          </form>
        </div>

        {loading ? (
          <LoadingState label="অ্যাপয়েন্টমেন্ট তালিকা লোড হচ্ছে..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => load()} />
        ) : appointments.length === 0 ? (
          <EmptyState title="এই ফিল্টারে কোনো অ্যাপয়েন্টমেন্ট নেই" subtitle="অন্য ট্যাব বা তারিখ নির্বাচন করে দেখুন।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs">
                <tr>
                  <th className="px-4 py-3">Serial & Code</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">Contact Number</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Clinical Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((appt) => (
                  <tr key={appt.id} className={appt.status === 'called' ? 'bg-teal-50/50' : 'hover:bg-slate-50/70'}>
                    <td className="px-4 py-3">
                      <div className="font-mono-tabular font-bold text-[#0B2545]">#{toBnDigits(appt.serialNumber)}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-500">{appt.appointmentCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{appt.patientName}</div>
                      <div className="text-xs text-slate-500">
                        {toBnDigits(appt.age)} বছর · {appt.sex} {appt.patientId ? `· PID-${appt.patientId}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-mono-tabular font-semibold text-slate-800">{appt.appointmentDate}</div>
                      <div className="text-slate-500">{formatBnTime(appt.timeSlot)}</div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-700">{appt.mobile}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={appt.status} />
                      {appt.followUpDate && (
                        <div className="text-[10px] text-teal-700 font-medium mt-1">F/U: {appt.followUpDate}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailAppt(appt)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {appt.status !== 'cancelled' && appt.status !== 'done' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleStartConsult(appt)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            <span>Consult</span>
                          </button>
                        )}
                        {appt.status !== 'done' && appt.status !== 'cancelled' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSetStatus(appt.id, 'done')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                            title="Mark Completed"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Done</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setFollowUpModal(appt);
                            setFollowUpDate(appt.followUpDate || '');
                            setFollowUpReason('');
                          }}
                          className="p-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 cursor-pointer"
                          title="Set Follow-up Date"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </button>
                        {(appt.status === 'waiting' || appt.status === 'confirmed') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSetStatus(appt.id, 'absent')}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                            title="Mark No-show"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {/* Pending Reschedule / Cancel Requests */}
      {actionRequests.length > 0 && (
        <SectionCard title="Reschedule / Cancellation Requests" subtitle="প্রশাসকের অনুমোদনের জন্য পাঠানো অনুরোধসমূহ">
          <div className="space-y-2">
            {actionRequests.slice(0, 6).map((r) => (
              <div key={r.id} className="p-3 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-3">
                <div>
                  <span className="font-bold uppercase text-[#0B2545]">{r.requestType}</span>
                  <span className="text-slate-500 ml-2">Appt #{r.appointmentId}</span>
                  {r.requestedDate && <span className="ml-2 font-mono-tabular text-teal-700">→ {r.requestedDate} {r.requestedTimeSlot || ''}</span>}
                  <div className="text-slate-600 mt-0.5">{r.reason}</div>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Detail Modal */}
      <ModalDialog
        open={Boolean(detailAppt)}
        title={detailAppt ? `Appointment ${detailAppt.appointmentCode}` : ''}
        onClose={() => setDetailAppt(null)}
      >
        {detailAppt && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div><span className="text-slate-500">Patient Name:</span> <strong className="block text-sm text-[#0B2545]">{detailAppt.patientName}</strong></div>
              <div><span className="text-slate-500">Serial & Status:</span> <div className="mt-0.5 flex items-center gap-2"><strong className="font-mono-tabular">#{detailAppt.serialNumber}</strong> <StatusBadge status={detailAppt.status} /></div></div>
              <div><span className="text-slate-500">Age / Sex:</span> <strong className="block">{detailAppt.age} yrs · {detailAppt.sex}</strong></div>
              <div><span className="text-slate-500">Contact:</span> <strong className="block font-mono-tabular">{detailAppt.mobile}</strong></div>
              <div><span className="text-slate-500">Date & Slot:</span> <strong className="block font-mono-tabular">{detailAppt.appointmentDate} · {detailAppt.timeSlot}</strong></div>
              <div><span className="text-slate-500">Booking Source:</span> <strong className="block capitalize">{detailAppt.bookingSource}</strong></div>
              <div className="col-span-2"><span className="text-slate-500">Address:</span> <strong className="block">{detailAppt.village}, {detailAppt.unionName}, {detailAppt.upazila}, {detailAppt.district}</strong></div>
            </div>

            <div className="flex flex-wrap gap-2 justify-end">
              {detailAppt.status !== 'cancelled' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const a = detailAppt;
                      setDetailAppt(null);
                      setReqModal({ appt: a, type: 'reschedule' });
                    }}
                    className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 font-semibold cursor-pointer"
                  >
                    Request Reschedule
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const a = detailAppt;
                      setDetailAppt(null);
                      setReqModal({ appt: a, type: 'cancel' });
                    }}
                    className="px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                  >
                    Request Cancellation
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const a = detailAppt;
                      setDetailAppt(null);
                      handleStartConsult(a);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer"
                  >
                    Start Consultation
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </ModalDialog>

      {/* Follow-up Modal */}
      <ModalDialog open={Boolean(followUpModal)} title="Set Follow-up Date" onClose={() => setFollowUpModal(null)}>
        {followUpModal && (
          <form onSubmit={handleSaveFollowUp} className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              Patient: <strong>{followUpModal.patientName}</strong> ({followUpModal.appointmentCode})
            </div>
            <div>
              <label className="block font-semibold mb-1">Follow-up Date *</label>
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason / Notes</label>
              <input
                value={followUpReason}
                onChange={(e) => setFollowUpReason(e.target.value)}
                placeholder="e.g. Review lab reports & blood pressure"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-teal-600 text-white font-semibold cursor-pointer">
              Save Follow-up Date
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Reschedule / Cancel Request Modal */}
      <ModalDialog
        open={Boolean(reqModal)}
        title={reqModal?.type === 'cancel' ? 'Request Appointment Cancellation' : 'Request Appointment Reschedule'}
        onClose={() => setReqModal(null)}
      >
        {reqModal && (
          <form onSubmit={handleSubmitActionRequest} className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <strong>{reqModal.appt.patientName}</strong> · {reqModal.appt.appointmentCode} ({reqModal.appt.appointmentDate} {reqModal.appt.timeSlot})
            </div>
            {reqModal.type === 'reschedule' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Preferred Date</label>
                  <input
                    type="date"
                    required
                    value={reqForm.requestedDate}
                    onChange={(e) => setReqForm({ ...reqForm, requestedDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Preferred Time Slot</label>
                  <input
                    type="time"
                    value={reqForm.requestedTimeSlot}
                    onChange={(e) => setReqForm({ ...reqForm, requestedTimeSlot: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                  />
                </div>
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">Reason *</label>
              <textarea
                required
                rows={3}
                value={reqForm.reason}
                onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
                placeholder="অনুরোধের কারণ লিখুন..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer">
              Submit Request
            </button>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
