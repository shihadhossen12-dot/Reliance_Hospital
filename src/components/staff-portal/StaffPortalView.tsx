import React, { useEffect, useState } from 'react';
import { Award, CalendarPlus, CheckCircle2, Clock, LogIn, LogOut, Wallet } from 'lucide-react';
import { formatCurrencyBDT, getStaffToken, setStaffToken, staffFetch } from '../../lib/md-client.ts';
import { LoadingState, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export const StaffPortalView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [token, setToken] = useState<string | null>(getStaffToken());
  const [identifier, setIdentifier] = useState('EMP-101');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [leaveForm, setLeaveForm] = useState({ leaveType: 'casual', startDate: '', endDate: '', reason: '' });

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await staffFetch('/api/staff-portal/me');
      if (!res.ok) {
        setStaffToken(null);
        setToken(null);
        return;
      }
      const json = await res.json();
      setProfile(json);
      setLeaveForm((f) => ({ ...f, startDate: json.today, endDate: json.today }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadProfile();
  }, [token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/staff-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || 'Login failed');
        return;
      }
      setStaffToken(json.token);
      setToken(json.token);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleCheckIn = async () => {
    const res = await staffFetch('/api/staff-portal/check-in', { method: 'POST' });
    if (res.ok) {
      setMsg('আজকের চেক-ইন সম্পন্ন হয়েছে!');
      loadProfile();
    }
  };

  const handleCheckOut = async () => {
    const res = await staffFetch('/api/staff-portal/check-out', { method: 'POST' });
    const json = await res.json();
    if (!res.ok) {
      setMsg(json.error || 'Check-out failed');
      return;
    }
    setMsg('আজকের চেক-আউট সম্পন্ন হয়েছে!');
    loadProfile();
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await staffFetch('/api/staff-portal/leaves', {
      method: 'POST',
      body: JSON.stringify(leaveForm),
    });
    if (res.ok) {
      setLeaveForm((f) => ({ ...f, reason: '' }));
      setMsg('ছুটির আবেদন ম্যানেজিং ডিরেক্টরের অনুমোদনের জন্য পাঠানো হয়েছে।');
      loadProfile();
    }
  };

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="bg-[#0B2545] text-white p-6">
            <h1 className="text-xl font-bold">স্টাফ সেলফ-সার্ভিস পোর্টাল</h1>
            <p className="text-xs text-teal-200 mt-1">
              উপস্থিতি চেক-ইন, ছুটির আবেদন ও বেতন স্লিপ দেখুন
            </p>
          </div>
          <form onSubmit={handleLogin} className="p-6 space-y-4">
            {loginError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                {loginError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Employee ID বা Email</label>
              <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="EMP-101" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Password</label>
              <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Staff@123" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center justify-between gap-2 pt-2">
              <button type="button" onClick={onBack} className="px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer">
                ফিরে যান
              </button>
              <button type="submit" disabled={loginBusy} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer">
                <LogIn className="w-4 h-4" />
                <span>{loginBusy ? 'যাচাই হচ্ছে...' : 'লগইন করুন'}</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-500 pt-2 border-t">
              Demo Staff IDs: EMP-101 .. EMP-108 · Default Password: <code className="font-mono">Staff@123</code>
            </p>
          </form>
        </div>
      </div>
    );
  }

  if (loading || !profile) return <LoadingState label="Loading Staff Portal..." />;

  const s = profile.staff;
  const att = profile.todayAttendance;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-[#0B2545] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs text-teal-300 font-semibold">{s.employeeCode} · {s.departmentBn}</span>
          <h1 className="text-2xl font-bold mt-0.5">{s.fullNameBn}</h1>
          <p className="text-xs text-slate-300">{s.designationBn} · Shift: {s.shiftName}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleCheckIn} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-500 text-[#0B2545] text-xs font-bold cursor-pointer">
            <Clock className="w-4 h-4" /> Check-In
          </button>
          <button type="button" onClick={handleCheckOut} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold cursor-pointer">
            <CheckCircle2 className="w-4 h-4" /> Check-Out
          </button>
          <button
            type="button"
            onClick={() => {
              setStaffToken(null);
              setToken(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/20 text-rose-200 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="text-xs text-slate-500">Today's Attendance ({profile.today})</div>
          <div className="mt-2 flex items-center justify-between">
            <StatusBadge status={att?.status || 'pending'} label={att?.status || 'Not Checked-In'} />
            <span className="font-mono-tabular text-xs text-slate-600">
              In: {att?.checkInTime || '-'} · Out: {att?.checkOutTime || '-'}
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Monthly Base + Allowance</div>
            <div className="text-xl font-bold text-[#0B2545] mt-1 font-mono-tabular">
              {formatCurrencyBDT(Number(s.baseSalary) + Number(s.allowance))}
            </div>
          </div>
          <Wallet className="w-8 h-8 text-teal-600" />
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Performance Score</div>
            <div className="text-xl font-bold text-teal-700 mt-1 font-mono-tabular">{s.performanceScore}%</div>
          </div>
          <Award className="w-8 h-8 text-[#0B2545]" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <SectionCard title="Apply for Leave" subtitle="Requests go directly to Managing Director / HR" className="lg:col-span-5">
          <form onSubmit={handleApplyLeave} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Leave Type</label>
              <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm({ ...leaveForm, leaveType: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="casual">Casual Leave</option>
                <option value="sick">Sick Leave</option>
                <option value="annual">Annual Leave</option>
                <option value="emergency">Emergency Leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Start Date</label>
                <input type="date" required value={leaveForm.startDate} onChange={(e) => setLeaveForm({ ...leaveForm, startDate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">End Date</label>
                <input type="date" required value={leaveForm.endDate} onChange={(e) => setLeaveForm({ ...leaveForm, endDate: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Reason *</label>
              <textarea required rows={3} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer">
              <CalendarPlus className="w-4 h-4" /> Submit Leave Request
            </button>
          </form>
        </SectionCard>

        <SectionCard title="My Leave History & Payslips" className="lg:col-span-7">
          <div className="space-y-4">
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Leave Applications</h4>
              <div className="space-y-2">
                {(profile.leaves || []).map((l: any) => (
                  <div key={l.id} className="flex items-center justify-between border border-slate-200 rounded-xl p-3 text-xs">
                    <div>
                      <span className="font-bold capitalize text-[#0B2545]">{l.leaveType} ({l.daysCount}d)</span>
                      <span className="text-slate-500 ml-2 font-mono-tabular">{l.startDate} → {l.endDate}</span>
                      <div className="text-slate-600 mt-0.5">{l.reason}</div>
                    </div>
                    <StatusBadge status={l.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Salary & Payslips</h4>
              <div className="space-y-2">
                {(profile.payrolls || []).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between border border-slate-200 rounded-xl p-3 text-xs">
                    <div>
                      <div className="font-bold font-mono-tabular text-[#0B2545]">Month: {p.salaryMonth}</div>
                      <div className="text-slate-500">Base: {formatCurrencyBDT(p.baseSalary)} + Allow: {formatCurrencyBDT(p.allowances)} + Bonus: {formatCurrencyBDT(p.bonus)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold font-mono-tabular text-teal-700">{formatCurrencyBDT(p.netSalary)}</div>
                      <StatusBadge status={p.paymentStatus} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
