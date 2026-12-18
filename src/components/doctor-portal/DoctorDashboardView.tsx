import React, { useEffect, useState } from 'react';
import {
  Activity,
  Bell,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Megaphone,
  Pill,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { BN_WEEKDAYS, formatBnDate, formatBnTime, toBnDigits } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard, StatCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export type DoctorNavKey =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'medical-records'
  | 'prescriptions'
  | 'clinical-notes'
  | 'follow-ups'
  | 'schedule'
  | 'availability'
  | 'leaves'
  | 'notifications'
  | 'announcements'
  | 'profile'
  | 'change-password'
  | 'settings';

interface DoctorDashboardViewProps {
  onNavigate: (tab: DoctorNavKey) => void;
  onStartConsultation: (appointmentId: number, patientId?: number | null) => void;
}

export const DoctorDashboardView: React.FC<DoctorDashboardViewProps> = ({ onNavigate, onStartConsultation }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Dashboard load failed');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="ক্লিনিক্যাল ড্যাশবোর্ড লোড হচ্ছে..." />;
  if (error || !data) return <ErrorState message={error || 'ডাটা লোড হয়নি'} onRetry={load} />;

  const kpis = data.kpis;
  const weeklyChart: Array<{ date: string; label: string; total: number; completed: number }> =
    data.charts?.weeklyAppointmentChart || [];
  const monthlyStats: Array<{ month: string; appointments: number; consultations: number }> =
    data.charts?.monthlyPatientStats || [];
  const statusOv = data.charts?.appointmentStatusOverview || {
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
  };

  const maxWeekly = Math.max(1, ...weeklyChart.map((w) => w.total));
  const maxMonthly = Math.max(1, ...monthlyStats.map((m) => Math.max(m.appointments, m.consultations)));
  const totalStatus = Math.max(
    1,
    statusOv.pending + statusOv.confirmed + statusOv.completed + statusOv.cancelled + statusOv.noShow,
  );

  const nextAppt = data.nextAppointment;

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Patients"
          value={toBnDigits(kpis.todayPatients)}
          subtext={`মোট অনুমোদিত রোগী: ${toBnDigits(kpis.totalAuthorizedPatients)}`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          label="Completed Consultations"
          value={toBnDigits(kpis.completedConsultations)}
          subtext={`আজকের সম্পন্ন ভিজিট`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Waiting Patients"
          value={toBnDigits(kpis.waitingPatients)}
          subtext="অপেক্ষমাণ / চেম্বারে"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Upcoming Appointments"
          value={toBnDigits(kpis.upcomingAppointments)}
          subtext={`বকেয়া ফলো-আপ: ${toBnDigits(kpis.followUpsDueCount)}`}
          icon={CalendarClock}
          tone="teal"
        />
      </div>

      {/* Next Appointment Spotlight + Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SectionCard
          title="Next Appointment & Active Queue"
          subtitle={formatBnDate(data.today)}
          className="lg:col-span-7"
          actions={
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0B2545] text-xs font-semibold cursor-pointer"
            >
              সব অ্যাপয়েন্টমেন্ট
            </button>
          }
        >
          {nextAppt ? (
            <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-[#0B2545] to-[#13315C] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-teal-300">
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>Serial #{toBnDigits(nextAppt.serialNumber)} · {formatBnTime(nextAppt.timeSlot)}</span>
                  <StatusBadge status={nextAppt.status} />
                </div>
                <h4 className="text-lg font-bold">{nextAppt.patientName}</h4>
                <p className="text-xs text-slate-300">
                  {toBnDigits(nextAppt.age)} বছর · {nextAppt.sex} · {nextAppt.appointmentCode} · {nextAppt.appointmentDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onStartConsultation(nextAppt.id, nextAppt.patientId)}
                className="px-4 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0B2545] text-xs font-bold shadow-sm whitespace-nowrap cursor-pointer"
              >
                Start Consultation
              </button>
            </div>
          ) : (
            <EmptyState title="আজ আর কোনো অপেক্ষমাণ রোগী নেই" subtitle="নতুন অ্যাপয়েন্টমেন্ট এলে এখানে দেখা যাবে।" />
          )}

          {/* Today's Appointments Mini List */}
          <div className="mt-4 space-y-2">
            {(data.todayAppointments || []).slice(0, 5).map((appt: any) => (
              <div
                key={appt.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono-tabular font-bold text-teal-700">#{toBnDigits(appt.serialNumber)}</span>
                  <span className="font-mono-tabular text-slate-500">{formatBnTime(appt.timeSlot)}</span>
                  <span className="font-semibold text-[#0B2545] truncate">{appt.patientName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={appt.status} />
                  {appt.status !== 'done' && (
                    <button
                      type="button"
                      onClick={() => onStartConsultation(appt.id, appt.patientId)}
                      className="px-2.5 py-1 rounded-lg bg-[#0B2545] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Consult
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Today's Visiting Schedule"
          subtitle="আজকের চেম্বার সময়সূচী"
          className="lg:col-span-5"
          actions={
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="px-3 py-1.5 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100 cursor-pointer"
            >
              সাপ্তাহিক সূচী
            </button>
          }
        >
          {(data.todaySchedule || []).length === 0 ? (
            <EmptyState title="আজ কোনো নিয়মিত ভিজিটিং স্লট নেই" subtitle="সাপ্তাহিক সময়সূচী থেকে আপনার সক্রিয় দিনগুলো দেখুন।" />
          ) : (
            <div className="space-y-3">
              {data.todaySchedule.map((s: any) => (
                <div key={s.id} className="p-3.5 rounded-xl border border-teal-200 bg-teal-50/40 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-bold text-[#0B2545]">{BN_WEEKDAYS[s.dayOfWeek]}</div>
                    <div className="text-xs text-slate-600 mt-0.5 font-mono-tabular">
                      {formatBnTime(s.startTime)} — {formatBnTime(s.endTime)}
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-teal-700">সর্বোচ্চ {toBnDigits(s.maxPatients)} জন</div>
                    <div className="text-slate-500">{toBnDigits(s.slotMinutes)} মিনিট/রোগী</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pending Prescriptions & Follow-up Quick Counts */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('prescriptions')}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-teal-500/40 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Pending Prescriptions</span>
                <Pill className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-xl font-bold text-[#0B2545] mt-1 font-mono-tabular">
                {toBnDigits(kpis.pendingPrescriptionsCount)}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('follow-ups')}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-teal-500/40 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Follow-up Reminders</span>
                <CalendarCheck2 className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-xl font-bold text-[#0B2545] mt-1 font-mono-tabular">
                {toBnDigits((data.followUpReminders || []).length)}
              </div>
            </button>
          </div>
        </SectionCard>
      </div>

      {/* Analytics Charts: Weekly Appointment Chart + Monthly Patient Stats + Appointment Status Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SectionCard title="Weekly Appointment Chart" subtitle="গত ৭ দিনের অ্যাপয়েন্টমেন্ট ও সম্পন্ন ভিজিট" className="lg:col-span-5">
          <div className="flex items-center justify-end gap-4 text-[11px] mb-3">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0B2545]" /> Total
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-500" /> Completed
            </span>
          </div>
          <div className="h-44 flex items-end gap-2 sm:gap-3 border-b border-slate-200 pb-2">
            {weeklyChart.map((w) => {
              const totH = Math.max(6, Math.round((w.total / maxWeekly) * 135));
              const cmpH = Math.max(4, Math.round((w.completed / maxWeekly) * 135));
              return (
                <div key={w.date} className="flex-1 flex flex-col items-center gap-1.5">
                  <div className="w-full flex items-end justify-center gap-1 h-36">
                    <div
                      title={`${w.date}: Total ${w.total}`}
                      style={{ height: `${totH}px` }}
                      className="w-3 sm:w-4 rounded-t bg-[#0B2545] transition-all"
                    />
                    <div
                      title={`${w.date}: Completed ${w.completed}`}
                      style={{ height: `${cmpH}px` }}
                      className="w-3 sm:w-4 rounded-t bg-teal-500 transition-all"
                    />
                  </div>
                  <span className="text-[10px] font-mono-tabular text-slate-500">{w.label}</span>
                </div>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard title="Monthly Patient Statistics" subtitle="গত ৬ মাসের অ্যাপয়েন্টমেন্ট বনাম কনসালটেশন" className="lg:col-span-4">
          <div className="space-y-3">
            {monthlyStats.map((m) => (
              <div key={m.month} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-mono-tabular font-semibold text-slate-700">{m.month}</span>
                  <span className="text-slate-500 font-mono-tabular">
                    Appt: {m.appointments} · Notes: {m.consultations}
                  </span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                  <div
                    className="bg-[#0B2545] rounded-full"
                    style={{ width: `${Math.round((m.appointments / maxMonthly) * 100)}%` }}
                  />
                  <div
                    className="bg-teal-500 rounded-full"
                    style={{ width: `${Math.round((m.consultations / maxMonthly) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard title="Appointment Status Overview" subtitle="ডাটাবেজ ভিত্তিক সারসংক্ষেপ" className="lg:col-span-3">
          <div className="space-y-2.5 text-xs">
            {[
              { label: 'Pending (Waiting)', val: statusOv.pending, color: 'bg-amber-500' },
              { label: 'Confirmed / In-Chamber', val: statusOv.confirmed, color: 'bg-teal-500' },
              { label: 'Completed', val: statusOv.completed, color: 'bg-emerald-600' },
              { label: 'No-show', val: statusOv.noShow, color: 'bg-slate-400' },
              { label: 'Cancelled', val: statusOv.cancelled, color: 'bg-rose-500' },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-700 font-medium">{row.label}</span>
                  <span className="font-mono-tabular font-bold text-[#0B2545]">{row.val}</span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full ${row.color}`} style={{ width: `${Math.round((row.val / totalStatus) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Recent Patients + Pending Prescriptions + Follow-up Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard
          title="Recent Patients"
          actions={
            <button type="button" onClick={() => onNavigate('patients')} className="text-xs font-semibold text-teal-700 cursor-pointer">
              সব দেখুন
            </button>
          }
        >
          {(data.recentPatients || []).length === 0 ? (
            <EmptyState title="কোনো রোগী নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.recentPatients.map((p: any) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-[#0B2545] truncate">{p.fullName}</div>
                    <div className="text-slate-500 mt-0.5 truncate">
                      {p.patientCode} · {p.age} yrs · {p.bloodGroup || 'N/A'}
                    </div>
                  </div>
                  <StatusBadge status={p.patientType} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Pending Prescriptions (Drafts)"
          actions={
            <button type="button" onClick={() => onNavigate('prescriptions')} className="text-xs font-semibold text-teal-700 cursor-pointer">
              প্রেসক্রিপশন
            </button>
          }
        >
          {(data.pendingPrescriptions || []).length === 0 ? (
            <EmptyState title="কোনো পেন্ডিং ড্রাফট নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.pendingPrescriptions.map((rx: any) => (
                <div key={rx.id} className="p-3 rounded-xl border border-amber-200 bg-amber-50/40 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[#0B2545] truncate">{rx.patientName}</div>
                    <div className="text-slate-600 mt-0.5 truncate">
                      {rx.prescriptionCode} · {rx.diagnosis || 'Draft Rx'}
                    </div>
                  </div>
                  <StatusBadge status={rx.status} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Follow-up Reminders"
          actions={
            <button type="button" onClick={() => onNavigate('follow-ups')} className="text-xs font-semibold text-teal-700 cursor-pointer">
              ম্যানেজ করুন
            </button>
          }
        >
          {(data.followUpReminders || []).length === 0 ? (
            <EmptyState title="কোনো নির্ধারিত ফলো-আপ নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.followUpReminders.slice(0, 5).map((fu: any) => (
                <div key={fu.id} className="p-3 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-[#0B2545] truncate">{fu.patientName}</div>
                    <div className="text-slate-500 mt-0.5 truncate">{fu.reason}</div>
                  </div>
                  <span className="font-mono-tabular font-semibold text-teal-700 shrink-0">{fu.followUpDate}</span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Notifications + Hospital Announcements + Recent Clinical Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <SectionCard
          title="Recent Notifications"
          actions={
            <button type="button" onClick={() => onNavigate('notifications')} className="text-xs font-semibold text-teal-700 cursor-pointer">
              ইনবক্স ({data.unreadNotificationsCount || 0})
            </button>
          }
        >
          {(data.notifications || []).length === 0 ? (
            <EmptyState title="কোনো নোটিফিকেশন নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.notifications.slice(0, 4).map((n: any) => (
                <div key={n.id} className={`p-3 rounded-xl border text-xs ${n.isRead ? 'border-slate-200 bg-white' : 'border-teal-200 bg-teal-50/50'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0B2545] flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-teal-600" />
                      {n.title}
                    </span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-teal-600 shrink-0" />}
                  </div>
                  <p className="text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Hospital Announcements"
          actions={
            <button type="button" onClick={() => onNavigate('announcements')} className="text-xs font-semibold text-teal-700 cursor-pointer">
              সব ঘোষণা
            </button>
          }
        >
          {(data.hospitalAnnouncements || []).length === 0 ? (
            <EmptyState title="কোনো সক্রিয় ঘোষণা নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.hospitalAnnouncements.slice(0, 4).map((ann: any) => (
                <div key={ann.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-start gap-2.5">
                  <Megaphone className="w-4 h-4 text-[#0B2545] shrink-0 mt-0.5" />
                  <p className="text-slate-700 leading-relaxed">{ann.noticeTextBn}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Recent Clinical Activities">
          {(data.recentClinicalActivities || []).length === 0 ? (
            <EmptyState title="সাম্প্রতিক কার্যক্রম নেই" />
          ) : (
            <div className="space-y-2.5">
              {data.recentClinicalActivities.slice(0, 5).map((act: any) => (
                <div key={act.id} className="p-3 rounded-xl border border-slate-200 text-xs flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#0B2545]/10 text-[#0B2545] flex items-center justify-center shrink-0">
                    {act.kind === 'prescription' ? (
                      <FileText className="w-3.5 h-3.5" />
                    ) : act.kind === 'consultation' ? (
                      <UserCheck className="w-3.5 h-3.5" />
                    ) : (
                      <Activity className="w-3.5 h-3.5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0B2545] truncate">{act.title}</div>
                    <div className="text-slate-500 truncate mt-0.5">{act.subtitle}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
