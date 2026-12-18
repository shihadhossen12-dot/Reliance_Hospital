import React, { useEffect, useState } from 'react';
import { CalendarPlus, Paperclip } from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export const DoctorLeaveModule: React.FC = () => {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [tab, setTab] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    leaveType: 'casual',
    startDate: getTodayIsoDhaka(),
    endDate: getTodayIsoDhaka(),
    reason: '',
    attachmentName: '',
    attachmentData: '',
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/leaves');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load leaves');
      setLeaves(json.leaves || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 150000) {
      setError('সংযুক্ত ফাইল সর্বোচ্চ ১৫০ কেবি হতে পারবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({
        ...f,
        attachmentName: file.name,
        attachmentData: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/leaves', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'ছুটির আবেদন জমা দেওয়া যায়নি।');
        return;
      }
      setMsg('ছুটির আবেদন সফলভাবে MD / অনুমোদিত প্রশাসকের কাছে পাঠানো হয়েছে।');
      setForm((f) => ({ ...f, reason: '', attachmentName: '', attachmentData: '' }));
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState label="ছুটির আবেদন তথ্য লোড হচ্ছে..." />;

  const filtered = leaves.filter((l) => (tab === 'all' ? true : l.status === tab));

  return (
    <div className="space-y-6">
      {error && <ErrorState message={error} />}
      {msg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SectionCard
          title="Apply for Leave"
          subtitle="MD বা অনুমোদিত হাসপাতাল প্রশাসকের অনুমোদনের জন্য ছুটির আবেদন"
          className="lg:col-span-5"
        >
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Leave Type *</label>
              <select
                value={form.leaveType}
                onChange={(e) => setForm({ ...form, leaveType: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="casual">Casual Leave</option>
                <option value="sick">Sick / Medical Leave</option>
                <option value="annual">Annual Leave</option>
                <option value="conference">CME / Medical Conference</option>
                <option value="emergency">Emergency Leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">End Date *</label>
                <input
                  type="date"
                  required
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason *</label>
              <textarea
                required
                rows={3}
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="ছুটির বিস্তারিত কারণ..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Supporting Document (Optional)</label>
              <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2.5 cursor-pointer hover:bg-slate-50">
                <Paperclip className="w-4 h-4 text-teal-600" />
                <span className="text-slate-600 truncate">
                  {form.attachmentName || 'Attach medical note / conference invite (max 150KB)'}
                </span>
                <input type="file" onChange={handleFileChange} className="hidden" />
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white font-semibold cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4 text-teal-300" />
              <span>{busy ? 'Submitting...' : 'Submit Leave Application'}</span>
            </button>
          </form>
        </SectionCard>

        <SectionCard title="Leave Requests & History" className="lg:col-span-7">
          <div className="flex flex-wrap gap-1.5 mb-4">
            {[
              { key: 'all', label: `All (${leaves.length})` },
              { key: 'pending', label: `Pending (${leaves.filter((l) => l.status === 'pending').length})` },
              { key: 'approved', label: `Approved (${leaves.filter((l) => l.status === 'approved').length})` },
              { key: 'rejected', label: `Rejected (${leaves.filter((l) => l.status === 'rejected').length})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === t.key ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState title="কোনো ছুটির আবেদন নেই" />
          ) : (
            <div className="space-y-3">
              {filtered.map((l) => (
                <div key={l.id} className="p-4 rounded-xl border border-slate-200 text-xs flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold uppercase text-[#0B2545]">{l.leaveType} Leave</span>
                      <span className="font-mono-tabular text-teal-700 font-semibold">
                        {l.startDate} → {l.endDate} ({l.daysCount}d)
                      </span>
                    </div>
                    <p className="text-slate-700">{l.reason}</p>
                    {l.attachmentName && (
                      <div className="text-[11px] text-teal-700 inline-flex items-center gap-1">
                        <Paperclip className="w-3 h-3" /> {l.attachmentName}
                      </div>
                    )}
                    {l.reviewedBy && (
                      <div className="text-[11px] text-slate-500">
                        Reviewed by: {l.reviewedBy} {l.reviewNotes ? `— ${l.reviewNotes}` : ''}
                      </div>
                    )}
                  </div>
                  <StatusBadge status={l.status} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
