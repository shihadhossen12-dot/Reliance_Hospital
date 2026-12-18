import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Megaphone, ShieldAlert } from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard } from '../md-admin/MdSharedUI.tsx';

export const DoctorCommunicationModule: React.FC<{
  mode: 'notifications' | 'announcements';
  onUnreadCountChange?: (count: number) => void;
}> = ({ mode, onUnreadCountChange }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/notifications');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Load failed');
      setNotifications(json.notifications || []);
      setAnnouncements(json.announcements || []);
      onUnreadCountChange?.(json.unreadCount || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: number) => {
    await doctorFetch(`/api/doctor-portal/notifications/${id}/read`, { method: 'POST' });
    load();
  };

  const markAllRead = async () => {
    await doctorFetch('/api/doctor-portal/notifications/read-all', { method: 'POST' });
    load();
  };

  if (loading) return <LoadingState label="নোটিফিকেশন ও ঘোষণা লোড হচ্ছে..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  if (mode === 'announcements') {
    return (
      <SectionCard
        title="Hospital Announcements & Notices"
        subtitle="হাসপাতাল প্রশাসনের গুরুত্বপূর্ণ নির্দেশনা ও জরুরি বিজ্ঞপ্তি"
      >
        {announcements.length === 0 ? (
          <EmptyState title="কোনো সক্রিয় ঘোষণা নেই" />
        ) : (
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#0B2545] text-teal-300 flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#0B2545]">Hospital Official Notice</div>
                  <p className="text-sm text-slate-800 leading-relaxed">{a.noticeTextBn}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    );
  }

  const filtered = notifications.filter((n) => (category === 'all' ? true : n.category === category));
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <SectionCard
      title="Notification Center"
      subtitle={`মোট ${unreadCount} টি অপঠিত নোটিফিকেশন`}
      actions={
        unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark All Read
          </button>
        )
      }
    >
      <div className="flex flex-wrap gap-1.5 mb-4">
        {[
          { key: 'all', label: 'All' },
          { key: 'new_appointment', label: 'New Appointment' },
          { key: 'cancellation', label: 'Cancellation' },
          { key: 'reschedule', label: 'Rescheduling' },
          { key: 'follow_up', label: 'Follow-up Reminders' },
          { key: 'leave_approval', label: 'Leave Approval' },
          { key: 'announcement', label: 'Announcements' },
          { key: 'emergency', label: 'Emergency Notices' },
        ].map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setCategory(c.key)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
              category === c.key ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="এই বিভাগে কোনো নোটিফিকেশন নেই" />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <div
              key={n.id}
              className={`p-4 rounded-xl border text-xs flex items-start justify-between gap-4 ${
                n.isRead ? 'border-slate-200 bg-white' : 'border-teal-300 bg-teal-50/40'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    n.category === 'emergency'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-[#0B2545]/10 text-[#0B2545]'
                  }`}
                >
                  {n.category === 'emergency' ? <ShieldAlert className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0B2545]">{n.title}</span>
                    {!n.isRead && <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white text-[10px] font-bold">NEW</span>}
                  </div>
                  <p className="text-slate-700 mt-1">{n.message}</p>
                  <div className="text-[10px] text-slate-400 mt-1 font-mono-tabular">
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="px-2.5 py-1 rounded-lg border border-teal-200 text-teal-700 font-semibold hover:bg-teal-50 shrink-0 cursor-pointer"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  );
};
