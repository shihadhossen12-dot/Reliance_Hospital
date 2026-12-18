import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  Bell,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  HeartPulse,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
  UserX,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatCurrencyBDT, mdFetch } from '../../lib/md-client.ts';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  RevenueBarChart,
  SectionCard,
  StatCard,
  StatusBadge,
} from './MdSharedUI.tsx';

interface DashboardData {
  today: string;
  kpis: {
    totalPatients: number;
    todayPatients: number;
    totalDoctors: number;
    totalStaff: number;
    availableDoctors: number;
    todayAppointments: number;
    pendingAppointments: number;
    availableBeds: number;
    occupiedBeds: number;
    totalBeds: number;
    emergencyCases: number;
    todayRevenue: number;
    monthlyRevenue: number;
    monthlyExpenses: number;
    netIncome: number;
    staffPresentToday: number;
    staffAbsentToday: number;
    staffOnLeave: number;
    lateArrivals: number;
    earlyLeavesToday: number;
  };
  charts: {
    revenueTrend: Array<{ date: string; label: string; income: number; expense: number; appointments: number }>;
    patientStatsByType: { outpatient: number; admitted: number; emergency: number; discharged: number };
    appointmentOverview: { waiting: number; called: number; done: number; absent: number; cancelled: number };
    departmentPerformance: Array<{
      id: number;
      nameBn: string;
      nameEn: string;
      doctorsCount: number;
      appointmentsCount: number;
      patientsCount: number;
      revenue: number;
    }>;
    attendanceOverview: { present: number; late: number; absent: number; leave: number; earlyLeave: number };
  };
  recentActivities: Array<{
    id: number;
    actorName: string;
    actorRole: string;
    action: string;
    module: string;
    details: string | null;
    createdAt: string;
  }>;
  notifications: Array<{
    id: number;
    title: string;
    message: string;
    type: string;
    module: string;
    isRead: boolean;
    createdAt: string;
  }>;
  pendingApprovals: {
    pendingLeavesCount: number;
    pendingPayrollCount: number;
    unreadMessagesCount: number;
    pendingLeaves: Array<{
      id: number;
      staffId: number;
      leaveType: string;
      startDate: string;
      endDate: string;
      daysCount: number;
      reason: string;
    }>;
  };
}

export const MdDashboardView: React.FC<{
  onNavigateTab: (tab: string) => void;
  permissions: string[];
}> = ({ onNavigateTab, permissions }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch('/api/md/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dashboard load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleLeaveQuickAction = async (leaveId: number, status: 'approved' | 'rejected') => {
    const res = await mdFetch(`/api/md/hr/leaves/${leaveId}/review`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const handleMarkNotificationRead = async (id: number) => {
    await mdFetch(`/api/md/notifications/${id}/read`, { method: 'POST' });
    load();
  };

  if (loading) return <LoadingState label="Loading Executive Dashboard metrics..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load dashboard'} onRetry={load} />;

  const k = data.kpis;
  const totalPatientSegments = Math.max(
    1,
    data.charts.patientStatsByType.outpatient +
      data.charts.patientStatsByType.admitted +
      data.charts.patientStatsByType.emergency +
      data.charts.patientStatsByType.discharged,
  );
  const canApproveLeave = permissions.includes('hr:approve_leave');

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner with MD Photo */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#13315C] to-[#0D9488] text-white p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="/assets/md-selim-photo.png"
            alt="Syed Selim Zaman"
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover object-top border-2 border-teal-300/70 shadow-md shrink-0"
          />
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-teal-200">
              Managing Director Executive Suite
            </span>
            <h2 className="text-xl sm:text-2xl font-bold mt-0.5">Syed Selim Zaman</h2>
            <p className="text-xs sm:text-sm text-slate-200">
              Reliance Specialized Hospital · Live Operational Telemetry ({data.today})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur-xs cursor-pointer"
          >
            Export Reports
          </button>
          <button
            type="button"
            onClick={load}
            className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0B2545] text-xs font-bold cursor-pointer"
          >
            Refresh Live Data
          </button>
        </div>
      </div>

      {/* 18 Required KPI Cards grouped cleanly */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total Patients" value={k.totalPatients} subtext="Registry + Bookings" icon={Users} tone="navy" />
        <StatCard label="Today's Patients" value={k.todayPatients} subtext="Visits & OPD today" icon={Activity} tone="teal" />
        <StatCard label="Total Doctors" value={k.totalDoctors} subtext="Active consultants" icon={Stethoscope} tone="navy" />
        <StatCard label="Available Doctors" value={k.availableDoctors} subtext="Scheduled today" icon={UserCheck} tone="emerald" />
        <StatCard label="Total Staff" value={k.totalStaff} subtext="Active hospital staff" icon={Users} tone="slate" />
        <StatCard label="Emergency Cases" value={k.emergencyCases} subtext="Active ER / Critical" icon={HeartPulse} tone="rose" />

        <StatCard label="Today's Appointments" value={k.todayAppointments} subtext="Booked for today" icon={CalendarCheck} tone="teal" />
        <StatCard label="Pending Appointments" value={k.pendingAppointments} subtext="Waiting / In-Queue" icon={CalendarClock} tone="amber" />
        <StatCard label="Available Beds" value={k.availableBeds} subtext={`Out of ${k.totalBeds} beds`} icon={BedDouble} tone="emerald" />
        <StatCard label="Occupied Beds" value={k.occupiedBeds} subtext="Inpatient occupancy" icon={BedDouble} tone="navy" />
        <StatCard label="Today's Revenue" value={formatCurrencyBDT(k.todayRevenue)} subtext="Collections today" icon={DollarSign} tone="teal" />
        <StatCard label="Monthly Revenue" value={formatCurrencyBDT(k.monthlyRevenue)} subtext="Current month income" icon={TrendingUp} tone="emerald" />

        <StatCard label="Monthly Expenses" value={formatCurrencyBDT(k.monthlyExpenses)} subtext="Salaries & ops" icon={TrendingDown} tone="rose" />
        <StatCard label="Net Income" value={formatCurrencyBDT(k.netIncome)} subtext="Monthly net balance" icon={Wallet} tone={k.netIncome >= 0 ? 'emerald' : 'rose'} />
        <StatCard label="Staff Present Today" value={k.staffPresentToday} subtext="Checked-in staff" icon={UserCheck} tone="emerald" />
        <StatCard label="Staff Absent Today" value={k.staffAbsentToday} subtext="Unplanned absence" icon={UserX} tone="rose" />
        <StatCard label="Staff On Leave" value={k.staffOnLeave} subtext="Approved leave" icon={UserMinus} tone="amber" />
        <StatCard label="Late Arrivals" value={k.lateArrivals} subtext={`Early leaves: ${k.earlyLeavesToday}`} icon={Clock} tone="amber" />
      </div>

      {/* Charts Row: Revenue Analytics + Patient Statistics + Appointment Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          title="Revenue Analytics (7-Day Income vs Expense)"
          subtitle="Live ledger cashflow across consultation, pathology, pharmacy & inpatient charges"
          className="lg:col-span-6"
        >
          <RevenueBarChart data={data.charts.revenueTrend} />
        </SectionCard>

        <SectionCard
          title="Patient Statistics & Appointment Overview"
          subtitle="Distribution across care units & queue statuses"
          className="lg:col-span-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Patient Types</h4>
              {[
                { label: 'Outpatient (OPD)', count: data.charts.patientStatsByType.outpatient, bar: 'bg-teal-600' },
                { label: 'Admitted (IPD)', count: data.charts.patientStatsByType.admitted, bar: 'bg-[#0B2545]' },
                { label: 'Emergency', count: data.charts.patientStatsByType.emergency, bar: 'bg-rose-600' },
                { label: 'Discharged', count: data.charts.patientStatsByType.discharged, bar: 'bg-slate-400' },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-700">{row.label}</span>
                    <span className="font-mono-tabular font-bold text-[#0B2545]">{row.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.bar}`}
                      style={{ width: `${Math.round((row.count / totalPatientSegments) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Appointment Overview</h4>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Waiting', val: data.charts.appointmentOverview.waiting, status: 'waiting' },
                  { label: 'In Chamber', val: data.charts.appointmentOverview.called, status: 'called' },
                  { label: 'Completed', val: data.charts.appointmentOverview.done, status: 'done' },
                  { label: 'Absent/Cancel', val: data.charts.appointmentOverview.absent + data.charts.appointmentOverview.cancelled, status: 'cancelled' },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 p-3 bg-slate-50/70">
                    <StatusBadge status={item.status} label={item.label} />
                    <div className="text-xl font-bold text-[#0B2545] mt-2 font-mono-tabular">{item.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Department Performance + Staff Attendance Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          title="Department Performance"
          subtitle="Active doctors, patient volume and billed revenue by department"
          className="lg:col-span-7"
          actions={
            <button
              type="button"
              onClick={() => onNavigateTab('hospital')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Manage Departments →
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5 font-semibold">Department</th>
                  <th className="pb-2.5 font-semibold">Doctors</th>
                  <th className="pb-2.5 font-semibold">Appointments</th>
                  <th className="pb-2.5 font-semibold">Patients</th>
                  <th className="pb-2.5 font-semibold text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.charts.departmentPerformance.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <div className="font-semibold text-[#0B2545]">{dept.nameBn}</div>
                      <div className="text-[11px] text-slate-500">{dept.nameEn}</div>
                    </td>
                    <td className="py-2.5 font-mono-tabular">{dept.doctorsCount}</td>
                    <td className="py-2.5 font-mono-tabular">{dept.appointmentsCount}</td>
                    <td className="py-2.5 font-mono-tabular">{dept.patientsCount}</td>
                    <td className="py-2.5 font-mono-tabular font-semibold text-teal-700 text-right">
                      {formatCurrencyBDT(dept.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard
          title="Staff Attendance Overview"
          subtitle={`Daily attendance breakdown (${data.today})`}
          className="lg:col-span-5"
          actions={
            <button
              type="button"
              onClick={() => onNavigateTab('hr')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              HR & Attendance →
            </button>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'On-Time Present', value: data.charts.attendanceOverview.present, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
              { label: 'Late Arrivals', value: data.charts.attendanceOverview.late, cls: 'bg-amber-50 border-amber-200 text-amber-800' },
              { label: 'Early Leaves', value: data.charts.attendanceOverview.earlyLeave, cls: 'bg-sky-50 border-sky-200 text-sky-800' },
              { label: 'On Leave', value: data.charts.attendanceOverview.leave, cls: 'bg-indigo-50 border-indigo-200 text-indigo-800' },
              { label: 'Absent Today', value: data.charts.attendanceOverview.absent, cls: 'bg-rose-50 border-rose-200 text-rose-800 col-span-2' },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl border p-3.5 ${item.cls}`}>
                <div className="text-xs font-semibold">{item.label}</div>
                <div className="text-2xl font-bold font-mono-tabular mt-1">{item.value}</div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Bottom Row: Pending Approvals, Notifications, Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          title="Pending Approvals"
          subtitle={`${data.pendingApprovals.pendingLeavesCount} leave · ${data.pendingApprovals.pendingPayrollCount} payroll · ${data.pendingApprovals.unreadMessagesCount} messages`}
          className="lg:col-span-4"
        >
          {data.pendingApprovals.pendingLeaves.length === 0 ? (
            <EmptyState title="No pending leave approvals" subtitle="All leave requests are reviewed." />
          ) : (
            <div className="space-y-3">
              {data.pendingApprovals.pendingLeaves.map((lv) => (
                <div key={lv.id} className="rounded-xl border border-slate-200 p-3 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B2545] uppercase">{lv.leaveType} Leave ({lv.daysCount}d)</span>
                    <span className="text-[11px] font-mono-tabular text-slate-500">{lv.startDate}</span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{lv.reason}</p>
                  {canApproveLeave && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleLeaveQuickAction(lv.id, 'approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLeaveQuickAction(lv.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Important Notifications" subtitle="Operational & HR alerts" className="lg:col-span-4">
          {data.notifications.length === 0 ? (
            <EmptyState title="No notifications" />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.isRead && handleMarkNotificationRead(n.id)}
                  className={`rounded-xl border p-3 transition-colors ${
                    n.isRead ? 'border-slate-200 bg-white opacity-75' : 'border-teal-200 bg-teal-50/40 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2545]">
                      {n.type === 'alert' || n.type === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      ) : (
                        <Bell className="w-3.5 h-3.5 text-teal-600" />
                      )}
                      {n.title}
                    </span>
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-teal-600" />}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Recent Activities"
          subtitle="Security & system audit trail"
          className="lg:col-span-4"
          actions={
            <button
              type="button"
              onClick={() => onNavigateTab('system')}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Audit Logs →
            </button>
          }
        >
          {data.recentActivities.length === 0 ? (
            <EmptyState title="No recent activities" />
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {data.recentActivities.map((log) => (
                <div key={log.id} className="border-l-2 border-teal-500 pl-3 py-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0B2545]">{log.action}</span>
                    <span className="text-[10px] font-mono-tabular text-slate-400">
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {log.actorName} ({log.actorRole}) · {log.details || log.module}
                  </p>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
