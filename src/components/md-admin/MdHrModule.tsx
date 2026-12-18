import React, { useEffect, useState } from 'react';
import { Award, CalendarClock, CheckCircle2, ClipboardCheck, Plus, Users, Wallet, XCircle } from 'lucide-react';
import { formatCurrencyBDT, mdFetch } from '../../lib/md-client.ts';
import { getTodayIsoDhaka } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from './MdSharedUI.tsx';

type HrTab = 'staff' | 'attendance' | 'leaves' | 'payroll' | 'performance';

export const MdHrModule: React.FC<{ permissions: string[] }> = ({ permissions }) => {
  const today = getTodayIsoDhaka();
  const [tab, setTab] = useState<HrTab>('staff');
  const [date, setDate] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [attFilter, setAttFilter] = useState<'all' | 'present' | 'late' | 'early_leave' | 'absent' | 'leave'>('all');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffForm, setStaffForm] = useState({
    employeeCode: '',
    fullNameBn: '',
    designationBn: '',
    departmentBn: '',
    mobile: '',
    email: '',
    shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
    baseSalary: '20000',
    allowance: '2500',
    password: 'Staff@123',
  });

  const [showPayrollModal, setShowPayrollModal] = useState(false);
  const [payrollForm, setPayrollForm] = useState({
    staffId: '',
    salaryMonth: today.slice(0, 7),
    baseSalary: '20000',
    allowances: '2500',
    bonus: '0',
    deductions: '0',
    paymentStatus: 'paid',
    notes: '',
  });

  const load = async (targetDate = date, targetMonth = month) => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch(`/api/md/hr/overview?date=${targetDate}&month=${targetMonth}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'HR data load failed');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load HR');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/hr/staff', { method: 'POST', body: JSON.stringify(staffForm) });
    if (res.ok) {
      setShowAddStaff(false);
      setStaffForm({ employeeCode: '', fullNameBn: '', designationBn: '', departmentBn: '', mobile: '', email: '', shiftName: 'সকাল (০৮:০০ - ১৬:০০)', baseSalary: '20000', allowance: '2500', password: 'Staff@123' });
      load();
    }
  };

  const handleLeaveDecision = async (id: number, status: 'approved' | 'rejected') => {
    const res = await mdFetch(`/api/md/hr/leaves/${id}/review`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  const handleSavePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/hr/payroll', { method: 'POST', body: JSON.stringify(payrollForm) });
    if (res.ok) {
      setShowPayrollModal(false);
      load();
    }
  };

  const handleMarkAttendance = async (staffId: number, status: string, earlyLeave = false) => {
    const res = await mdFetch('/api/md/hr/attendance', {
      method: 'POST',
      body: JSON.stringify({
        staffId,
        attendanceDate: date,
        checkInTime: status === 'present' ? '08:00' : status === 'late' ? '08:30' : null,
        checkOutTime: earlyLeave ? '15:15' : null,
        status,
        earlyLeave,
      }),
    });
    if (res.ok) load();
  };

  if (loading) return <LoadingState label="Loading HR, Attendance & Payroll..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load HR'} onRetry={() => load()} />;

  const canApproveLeave = permissions.includes('hr:approve_leave');
  const canPayroll = permissions.includes('hr:payroll');

  const staffList: any[] = data.staff || [];
  const leaves: any[] = data.leaves || [];
  const payroll: any[] = data.payroll || [];

  const filteredStaffAtt = staffList.filter((s) => {
    const a = s.todayAttendance;
    if (attFilter === 'all') return true;
    if (attFilter === 'early_leave') return Boolean(a?.earlyLeave);
    return a?.status === attFilter;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'staff' as HrTab, label: `Staff Directory (${staffList.length})`, icon: Users },
            { key: 'attendance' as HrTab, label: 'Attendance Monitoring', icon: ClipboardCheck },
            { key: 'leaves' as HrTab, label: `Leave Requests (${leaves.filter((l) => l.status === 'pending').length} pending)`, icon: CalendarClock },
            { key: 'payroll' as HrTab, label: 'Salary & Payroll', icon: Wallet },
            { key: 'performance' as HrTab, label: 'Performance Reports', icon: Award },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === t.key ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setMonth(e.target.value.slice(0, 7));
              load(e.target.value, e.target.value.slice(0, 7));
            }}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-mono-tabular"
          />
        </div>
      </div>

      {/* Staff Directory */}
      {tab === 'staff' && (
        <SectionCard
          title="Staff Management"
          subtitle="Employees linked with the separate Staff Portal (check-in, leaves & payslips)"
          actions={
            <button
              type="button"
              onClick={() => setShowAddStaff(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Staff
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Emp Code</th>
                  <th className="pb-2.5">Name & Designation</th>
                  <th className="pb-2.5">Department</th>
                  <th className="pb-2.5">Shift</th>
                  <th className="pb-2.5">Base + Allowance</th>
                  <th className="pb-2.5">Today</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 font-mono-tabular text-xs font-bold text-[#0B2545]">{s.employeeCode}</td>
                    <td className="py-3">
                      <div className="font-semibold text-slate-900">{s.fullNameBn}</div>
                      <div className="text-[11px] text-slate-500">{s.designationBn} · {s.mobile}</div>
                    </td>
                    <td className="py-3 text-xs text-slate-700">{s.departmentBn}</td>
                    <td className="py-3 text-xs text-slate-600">{s.shiftName}</td>
                    <td className="py-3 text-xs font-mono-tabular font-semibold text-teal-700">
                      {formatCurrencyBDT(Number(s.baseSalary) + Number(s.allowance))}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={s.todayAttendance?.status || 'pending'} label={s.todayAttendance?.status || 'Not Marked'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Attendance Monitoring */}
      {tab === 'attendance' && (
        <SectionCard
          title="Attendance Monitoring & Records"
          subtitle={`Daily Check-in/Check-out, Late Arrivals, Early Leaves & Absent Records (${date})`}
          actions={
            <div className="flex flex-wrap gap-1.5">
              {[
                { k: 'all', l: 'All' },
                { k: 'present', l: 'Present' },
                { k: 'late', l: 'Late Arrivals' },
                { k: 'early_leave', l: 'Early Leaves' },
                { k: 'absent', l: 'Absent' },
                { k: 'leave', l: 'On Leave' },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setAttFilter(f.k as typeof attFilter)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    attFilter === f.k ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f.l}
                </button>
              ))}
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Staff</th>
                  <th className="pb-2.5">Check-In</th>
                  <th className="pb-2.5">Check-Out</th>
                  <th className="pb-2.5">Status</th>
                  <th className="pb-2.5">Monthly (P / L / A)</th>
                  <th className="pb-2.5 text-right">Quick Mark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaffAtt.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3">
                      <div className="font-semibold text-[#0B2545]">{s.fullNameBn}</div>
                      <div className="text-[11px] text-slate-500">{s.employeeCode} · {s.departmentBn}</div>
                    </td>
                    <td className="py-3 font-mono-tabular text-xs">{s.todayAttendance?.checkInTime || '-'}</td>
                    <td className="py-3 font-mono-tabular text-xs">
                      {s.todayAttendance?.checkOutTime || '-'}
                      {s.todayAttendance?.earlyLeave && (
                        <span className="ml-1.5 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Early</span>
                      )}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={s.todayAttendance?.status || 'pending'} label={s.todayAttendance?.status || 'Unmarked'} />
                    </td>
                    <td className="py-3 font-mono-tabular text-xs text-slate-600">
                      {s.monthlyStats?.presentDays ?? 0}d / {s.monthlyStats?.lateDays ?? 0} late / {s.monthlyStats?.absentDays ?? 0} abs
                    </td>
                    <td className="py-3 text-right space-x-1">
                      <button type="button" onClick={() => handleMarkAttendance(s.id, 'present')} className="px-2 py-1 rounded bg-emerald-50 text-emerald-700 text-[11px] font-semibold cursor-pointer">Present</button>
                      <button type="button" onClick={() => handleMarkAttendance(s.id, 'late')} className="px-2 py-1 rounded bg-amber-50 text-amber-700 text-[11px] font-semibold cursor-pointer">Late</button>
                      <button type="button" onClick={() => handleMarkAttendance(s.id, 'absent')} className="px-2 py-1 rounded bg-rose-50 text-rose-700 text-[11px] font-semibold cursor-pointer">Absent</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Leave Management */}
      {tab === 'leaves' && (
        <SectionCard title="Leave Management" subtitle="Review, approve or reject staff leave applications">
          {leaves.length === 0 ? (
            <EmptyState title="No leave requests" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="pb-2.5">Staff</th>
                    <th className="pb-2.5">Type & Duration</th>
                    <th className="pb-2.5">Reason</th>
                    <th className="pb-2.5">Status</th>
                    <th className="pb-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leaves.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <div className="font-semibold text-[#0B2545]">{l.staffName}</div>
                        <div className="text-[11px] text-slate-500">{l.employeeCode} · {l.departmentBn}</div>
                      </td>
                      <td className="py-3 text-xs">
                        <div className="font-semibold capitalize">{l.leaveType} ({l.daysCount} days)</div>
                        <div className="font-mono-tabular text-slate-500">{l.startDate} → {l.endDate}</div>
                      </td>
                      <td className="py-3 text-xs text-slate-700 max-w-xs">{l.reason}</td>
                      <td className="py-3"><StatusBadge status={l.status} /></td>
                      <td className="py-3 text-right">
                        {l.status === 'pending' && canApproveLeave ? (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleLeaveDecision(l.id, 'approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLeaveDecision(l.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500">{l.reviewedBy || 'Reviewed'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Salary & Payroll */}
      {tab === 'payroll' && (
        <SectionCard
          title={`Staff Salary & Payroll (${month})`}
          subtitle="Base salary, bonus, allowances & automated finance expense posting"
          actions={
            canPayroll && (
              <button
                type="button"
                onClick={() => {
                  const first = staffList[0];
                  setPayrollForm({
                    staffId: first ? String(first.id) : '',
                    salaryMonth: month,
                    baseSalary: first ? String(first.baseSalary) : '20000',
                    allowances: first ? String(first.allowance) : '2500',
                    bonus: '1000',
                    deductions: '0',
                    paymentStatus: 'paid',
                    notes: 'Monthly disbursement',
                  });
                  setShowPayrollModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Process Salary / Bonus
              </button>
            )
          }
        >
          {payroll.length === 0 ? (
            <EmptyState title="No payroll entries for this month" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                    <th className="pb-2.5">Staff</th>
                    <th className="pb-2.5">Base</th>
                    <th className="pb-2.5">Allowances</th>
                    <th className="pb-2.5">Bonus</th>
                    <th className="pb-2.5">Deductions</th>
                    <th className="pb-2.5">Net Salary</th>
                    <th className="pb-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payroll.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3">
                        <div className="font-semibold text-[#0B2545]">{p.staffName}</div>
                        <div className="text-[11px] text-slate-500">{p.employeeCode} · {p.designationBn}</div>
                      </td>
                      <td className="py-3 font-mono-tabular text-xs">{formatCurrencyBDT(p.baseSalary)}</td>
                      <td className="py-3 font-mono-tabular text-xs">{formatCurrencyBDT(p.allowances)}</td>
                      <td className="py-3 font-mono-tabular text-xs text-teal-700">{formatCurrencyBDT(p.bonus)}</td>
                      <td className="py-3 font-mono-tabular text-xs text-rose-600">{formatCurrencyBDT(p.deductions)}</td>
                      <td className="py-3 font-mono-tabular text-sm font-bold text-[#0B2545]">{formatCurrencyBDT(p.netSalary)}</td>
                      <td className="py-3"><StatusBadge status={p.paymentStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      )}

      {/* Performance Reports */}
      {tab === 'performance' && (
        <SectionCard title="Staff Performance Reports" subtitle="KPI evaluation based on attendance punctuality & supervisor rating">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Staff Member</th>
                  <th className="pb-2.5">Department</th>
                  <th className="pb-2.5">Present / Late / Early Leave</th>
                  <th className="pb-2.5">Performance Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3">
                      <div className="font-semibold text-[#0B2545]">{s.fullNameBn}</div>
                      <div className="text-[11px] text-slate-500">{s.employeeCode} · {s.designationBn}</div>
                    </td>
                    <td className="py-3 text-xs text-slate-700">{s.departmentBn}</td>
                    <td className="py-3 font-mono-tabular text-xs">
                      {s.monthlyStats?.presentDays ?? 0} Present · {s.monthlyStats?.lateDays ?? 0} Late · {s.monthlyStats?.earlyLeaveDays ?? 0} Early
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-28 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-teal-600 rounded-full" style={{ width: `${s.performanceScore}%` }} />
                        </div>
                        <span className="font-mono-tabular text-xs font-bold text-[#0B2545]">{s.performanceScore}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Add Staff Modal */}
      <ModalDialog open={showAddStaff} title="Register New Hospital Staff" onClose={() => setShowAddStaff(false)}>
        <form onSubmit={handleAddStaff} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Employee Code *</label>
              <input required placeholder="EMP-109" value={staffForm.employeeCode} onChange={(e) => setStaffForm({ ...staffForm, employeeCode: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Name *</label>
              <input required value={staffForm.fullNameBn} onChange={(e) => setStaffForm({ ...staffForm, fullNameBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation *</label>
              <input required value={staffForm.designationBn} onChange={(e) => setStaffForm({ ...staffForm, designationBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Department *</label>
              <input required value={staffForm.departmentBn} onChange={(e) => setStaffForm({ ...staffForm, departmentBn: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Mobile *</label>
              <input required value={staffForm.mobile} onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Base Salary (BDT)</label>
              <input type="number" value={staffForm.baseSalary} onChange={(e) => setStaffForm({ ...staffForm, baseSalary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Allowance (BDT)</label>
              <input type="number" value={staffForm.allowance} onChange={(e) => setStaffForm({ ...staffForm, allowance: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Staff Portal Password</label>
              <input value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowAddStaff(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Staff</button>
          </div>
        </form>
      </ModalDialog>

      {/* Process Payroll Modal */}
      <ModalDialog open={showPayrollModal} title="Process Staff Salary & Bonus" onClose={() => setShowPayrollModal(false)}>
        <form onSubmit={handleSavePayroll} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Select Staff *</label>
            <select
              value={payrollForm.staffId}
              onChange={(e) => {
                const st = staffList.find((x) => String(x.id) === e.target.value);
                setPayrollForm({
                  ...payrollForm,
                  staffId: e.target.value,
                  baseSalary: st ? String(st.baseSalary) : payrollForm.baseSalary,
                  allowances: st ? String(st.allowance) : payrollForm.allowances,
                });
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.employeeCode} — {s.fullNameBn}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Base Salary</label>
              <input type="number" value={payrollForm.baseSalary} onChange={(e) => setPayrollForm({ ...payrollForm, baseSalary: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Allowances</label>
              <input type="number" value={payrollForm.allowances} onChange={(e) => setPayrollForm({ ...payrollForm, allowances: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Bonus</label>
              <input type="number" value={payrollForm.bonus} onChange={(e) => setPayrollForm({ ...payrollForm, bonus: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Deductions</label>
              <input type="number" value={payrollForm.deductions} onChange={(e) => setPayrollForm({ ...payrollForm, deductions: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Payment Status</label>
            <select value={payrollForm.paymentStatus} onChange={(e) => setPayrollForm({ ...payrollForm, paymentStatus: e.target.value })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="paid">Paid (Auto-post Finance Expense)</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowPayrollModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Payroll</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
