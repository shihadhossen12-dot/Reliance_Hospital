import React, { useEffect, useState } from 'react';
import { Calendar, CalendarPlus, Clock } from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { BN_WEEKDAYS, formatBnTime, getTodayIsoDhaka, toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export const DoctorScheduleModule: React.FC<{ mode?: 'schedule' | 'availability' }> = ({ mode = 'schedule' }) => {
  const [month, setMonth] = useState(getTodayIsoDhaka().slice(0, 7));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [reqForm, setReqForm] = useState({
    requestType: 'update_slot',
    dayOfWeek: '0',
    targetDate: '',
    startTime: '16:00',
    endTime: '20:00',
    slotMinutes: '15',
    maxPatients: '20',
    reason: '',
  });
  const [busy, setBusy] = useState(false);

  const load = async (targetMonth = month) => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorFetch(`/api/doctor-portal/schedule?month=${targetMonth}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load schedule');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(month);
  }, [month]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/schedule/requests', {
        method: 'POST',
        body: JSON.stringify(reqForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Failed to submit request');
        return;
      }
      setMsg('সময়সূচী পরিবর্তনের অনুরোধ MD / অনুমোদিত অ্যাডমিনের অনুমোদনের জন্য পাঠানো হয়েছে।');
      setReqForm((f) => ({ ...f, reason: '' }));
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="সময়সূচী ও ক্যালেন্ডার লোড হচ্ছে..." />;
  if (error || !data) return <ErrorState message={error || 'Load error'} onRetry={() => load()} />;

  const schedules: any[] = data.schedules || [];
  const booked: any[] = data.bookedAppointments || [];
  const approvedLeaves: any[] = data.approvedLeaves || [];
  const requests: any[] = data.scheduleRequests || [];

  const activeDaysSet = new Set(schedules.filter((s) => s.isActive).map((s) => s.dayOfWeek));
  const [yr, mo] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
  const firstDow = new Date(Date.UTC(yr, mo - 1, 1)).getUTCDay();

  const isLeaveDay = (isoDate: string) =>
    approvedLeaves.some((l) => l.startDate <= isoDate && l.endDate >= isoDate);

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          {msg}
        </div>
      )}

      {/* Weekly Visiting Schedule */}
      <SectionCard
        title={mode === 'availability' ? 'Availability & Visiting Hours' : 'Weekly Visiting Schedule'}
        subtitle="প্রতি সপ্তাহের চেম্বার ভিজিটিং আওয়ার, স্লট ক্যাপাসিটি এবং অফ-ডে সমূহ"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BN_WEEKDAYS.map((dayName, dow) => {
            const daySlots = schedules.filter((s) => s.dayOfWeek === dow && s.isActive);
            const isOff = daySlots.length === 0;
            return (
              <div
                key={dow}
                className={`p-4 rounded-2xl border ${
                  isOff ? 'border-slate-200 bg-slate-50/70' : 'border-teal-200 bg-teal-50/30'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#0B2545]">{dayName}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isOff ? 'bg-slate-200 text-slate-600' : 'bg-teal-600 text-white'
                    }`}
                  >
                    {isOff ? 'OFF DAY' : 'VISITING'}
                  </span>
                </div>
                {isOff ? (
                  <p className="text-xs text-slate-500 mt-3">নিয়মিত চেম্বার বন্ধ</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {daySlots.map((slot) => (
                      <div key={slot.id} className="bg-white p-2.5 rounded-xl border border-teal-100 text-xs">
                        <div className="font-bold text-[#0B2545] flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-teal-600" />
                          <span>
                            {formatBnTime(slot.startTime)} — {formatBnTime(slot.endTime)}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          স্লট: {toBnDigits(slot.slotMinutes)} মি. · সর্বোচ্চ {toBnDigits(slot.maxPatients)} রোগী
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </SectionCard>

      {/* Monthly Calendar + Schedule Change Request Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <SectionCard
          title="Monthly Chamber Calendar"
          subtitle="উপলব্ধ দিন, বুকড স্লট, অফ-ডে এবং অনুমোদিত ছুটির দিন"
          className="xl:col-span-7"
          actions={
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-mono-tabular"
            />
          }
        >
          <div className="flex flex-wrap gap-3 text-[11px] mb-3">
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-teal-100 border border-teal-300" /> Visiting Day</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-100 border border-rose-300" /> Approved Leave</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100 border border-slate-200" /> Off Day</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-500 mb-1.5">
            {['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'].map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstDow }).map((_, i) => (
              <div key={`empty-${i}`} className="h-16 rounded-xl bg-slate-50/40" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const iso = `${month}-${String(day).padStart(2, '0')}`;
              const dow = new Date(Date.UTC(yr, mo - 1, day)).getUTCDay();
              const isVisiting = activeDaysSet.has(dow);
              const onLeave = isLeaveDay(iso);
              const dayBooked = booked.filter((b) => b.appointmentDate === iso).length;
              const maxCap = schedules.filter((s) => s.dayOfWeek === dow && s.isActive).reduce((s, x) => s + x.maxPatients, 0);
              const isToday = iso === data.today;

              return (
                <div
                  key={iso}
                  className={`h-16 rounded-xl border p-1.5 flex flex-col justify-between text-xs ${
                    onLeave
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : isVisiting
                        ? 'bg-teal-50/50 border-teal-200 text-[#0B2545]'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                  } ${isToday ? 'ring-2 ring-[#0B2545]' : ''}`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono-tabular font-bold text-[11px]">{day}</span>
                    {onLeave && <span className="text-[9px] font-bold">LEAVE</span>}
                  </div>
                  {isVisiting && !onLeave && (
                    <div className="text-[10px] font-mono-tabular font-semibold text-teal-800">
                      {dayBooked}/{maxCap}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          title="Request Schedule Change"
          subtitle="সময়সূচী পরিবর্তন বা অফ-ডে অনুরোধ (MD / অ্যাডমিন অনুমোদন সাপেক্ষ)"
          className="xl:col-span-5"
        >
          <form onSubmit={handleSubmitRequest} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Request Type</label>
              <select
                value={reqForm.requestType}
                onChange={(e) => setReqForm({ ...reqForm, requestType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="update_slot">Update Visiting Hours</option>
                <option value="add_slot">Add New Weekly Slot</option>
                <option value="off_day">Request Temporary Off Day</option>
              </select>
            </div>

            {reqForm.requestType === 'off_day' ? (
              <div>
                <label className="block font-semibold mb-1">Target Date *</label>
                <input
                  type="date"
                  required
                  value={reqForm.targetDate}
                  onChange={(e) => setReqForm({ ...reqForm, targetDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block font-semibold mb-1">Day of Week</label>
                  <select
                    value={reqForm.dayOfWeek}
                    onChange={(e) => setReqForm({ ...reqForm, dayOfWeek: e.target.value })}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  >
                    {BN_WEEKDAYS.map((d, idx) => (
                      <option key={idx} value={idx}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Start Time</label>
                    <input
                      type="time"
                      value={reqForm.startTime}
                      onChange={(e) => setReqForm({ ...reqForm, startTime: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">End Time</label>
                    <input
                      type="time"
                      value={reqForm.endTime}
                      onChange={(e) => setReqForm({ ...reqForm, endTime: e.target.value })}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block font-semibold mb-1">Reason *</label>
              <textarea
                required
                rows={3}
                value={reqForm.reason}
                onChange={(e) => setReqForm({ ...reqForm, reason: e.target.value })}
                placeholder="সময়সূচী পরিবর্তনের কারণ লিখুন..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white font-semibold cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4 text-teal-300" />
              <span>{busy ? 'Submitting...' : 'Submit for MD / Admin Approval'}</span>
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-500">My Schedule Change Requests</h4>
            {requests.length === 0 ? (
              <EmptyState title="কোনো অনুরোধ নেই" />
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {requests.map((r) => (
                  <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[#0B2545] flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-teal-600" />
                        <span>
                          {r.dayOfWeek !== null ? BN_WEEKDAYS[r.dayOfWeek] : r.targetDate} ({r.startTime || r.requestType})
                        </span>
                      </div>
                      <div className="text-slate-500 truncate">{r.reason}</div>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
