import React, { useEffect, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Plus, XCircle } from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export const DoctorFollowUpsModule: React.FC<{
  onStartConsultationForPatient: (patientId: number) => void;
}> = ({ onStartConsultationForPatient }) => {
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [today, setToday] = useState(getTodayIsoDhaka());
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'due' | 'completed' | 'missed'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ patientId: '', followUpDate: getTodayIsoDhaka(), reason: '', notes: '' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [fuRes, patRes] = await Promise.all([
        doctorFetch('/api/doctor-portal/follow-ups'),
        doctorFetch('/api/doctor-portal/patients'),
      ]);
      const fuJson = await fuRes.json();
      const patJson = await patRes.json();
      if (!fuRes.ok) throw new Error(fuJson.error || 'Failed to load follow-ups');
      setFollowUps(fuJson.followUps || []);
      setToday(fuJson.today || getTodayIsoDhaka());
      setPatients(patJson.patients || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await doctorFetch('/api/doctor-portal/follow-ups', {
      method: 'POST',
      body: JSON.stringify({ ...form, patientId: Number(form.patientId) }),
    });
    if (res.ok) {
      setShowAdd(false);
      setForm({ patientId: '', followUpDate: today, reason: '', notes: '' });
      load();
    }
  };

  const updateStatus = async (id: number, status: string) => {
    const res = await doctorFetch(`/api/doctor-portal/follow-ups/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const visible = followUps.filter((f) => {
    if (filter === 'scheduled') return f.status === 'scheduled';
    if (filter === 'due') return f.status === 'scheduled' && f.followUpDate <= today;
    if (filter === 'completed') return f.status === 'completed';
    if (filter === 'missed') return f.status === 'missed';
    return true;
  });

  if (loading) return <LoadingState label="ফলো-আপ তালিকা লোড হচ্ছে..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <SectionCard
        title="Follow-up Management & Patient Reminders"
        subtitle="রোগীদের পরবর্তী সাক্ষাৎ, বকেয়া ফলো-আপ এবং সম্পন্ন ফলো-আপ পরিচালনা"
        actions={
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Schedule Follow-up
          </button>
        }
      >
        <div className="flex flex-wrap gap-1.5 mb-4">
          {[
            { key: 'all', label: `All (${followUps.length})` },
            { key: 'due', label: `Due / Overdue (${followUps.filter((f) => f.status === 'scheduled' && f.followUpDate <= today).length})` },
            { key: 'scheduled', label: 'Scheduled' },
            { key: 'completed', label: 'Completed' },
            { key: 'missed', label: 'Missed' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                filter === t.key ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState title="কোনো ফলো-আপ রেকর্ড নেই" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Follow-up Date</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Reason / Notes</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((fu) => (
                  <tr key={fu.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular font-bold text-[#0B2545]">
                      <div className="flex items-center gap-1.5">
                        <CalendarCheck2 className="w-3.5 h-3.5 text-teal-600" />
                        <span>{fu.followUpDate}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{fu.patientName}</div>
                      <div className="text-slate-500">{fu.patientCode}</div>
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-slate-700">{fu.phone}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{fu.reason}</div>
                      {fu.notes && <div className="text-slate-500">{fu.notes}</div>}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={fu.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onStartConsultationForPatient(fu.patientId)}
                          className="px-2.5 py-1 rounded-lg bg-[#0B2545] text-white font-semibold cursor-pointer"
                        >
                          Consult
                        </button>
                        {fu.status === 'scheduled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateStatus(fu.id, 'completed')}
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-pointer"
                              title="Mark Completed"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateStatus(fu.id, 'missed')}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer"
                              title="Mark Missed"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          </>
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

      <ModalDialog open={showAdd} title="Schedule New Follow-up" onClose={() => setShowAdd(false)}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Patient *</label>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            >
              <option value="">-- রোগী নির্বাচন করুন --</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.patientCode} — {p.fullName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Follow-up Date *</label>
            <input
              type="date"
              required
              value={form.followUpDate}
              onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Reason *</label>
            <input
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g. Review ECG & BP chart"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer">
            Save Follow-up
          </button>
        </form>
      </ModalDialog>
    </div>
  );
};
