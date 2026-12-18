import React, { useEffect, useState } from 'react';
import { UserPlus, Save, FileSpreadsheet } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { StaffMember } from '../../types.ts';
import { formatBnDate, getTodayIsoDhaka, toBnDigits } from '../../utils/format.ts';

export const AttendancePortal: React.FC = () => {
  const today = getTodayIsoDhaka();
  const [view, setView] = useState<'daily' | 'report'>('daily');
  const [date, setDate] = useState(today);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [drafts, setDrafts] = useState<
    Record<number, { checkInTime: string; checkOutTime: string; status: string; remarks: string }>
  >({});
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffForm, setStaffForm] = useState({
    employeeCode: '',
    fullNameBn: '',
    designationBn: '',
    departmentBn: '',
    mobile: '',
    shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
  });
  const [msg, setMsg] = useState<string | null>(null);

  // Report state
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reportRows, setReportRows] = useState<
    Array<{
      id: number;
      attendanceDate: string;
      employeeCode: string;
      fullNameBn: string;
      designationBn: string;
      checkInTime: string | null;
      checkOutTime: string | null;
      status: string;
      remarks: string | null;
    }>
  >([]);

  const loadDaily = async (targetDate = date) => {
    const res = await authFetch(`/api/attendance/daily?date=${targetDate}`);
    if (res.ok) {
      const data = await res.json();
      const list: StaffMember[] = data.staff || [];
      setStaffList(list);
      const nextDrafts: typeof drafts = {};
      for (const s of list) {
        nextDrafts[s.id] = {
          checkInTime: s.attendance?.checkInTime || '08:00',
          checkOutTime: s.attendance?.checkOutTime || '',
          status: s.attendance?.status || 'present',
          remarks: s.attendance?.remarks || '',
        };
      }
      setDrafts(nextDrafts);
    }
  };

  const loadReport = async () => {
    const res = await authFetch(`/api/attendance/report?from=${fromDate}&to=${toDate}`);
    if (res.ok) {
      const data = await res.json();
      setReportRows(data.records || []);
    }
  };

  useEffect(() => {
    loadDaily();
  }, []);

  useEffect(() => {
    if (view === 'report') loadReport();
  }, [view]);

  const handleSaveRow = async (staffId: number) => {
    const d = drafts[staffId];
    if (!d) return;
    const res = await authFetch('/api/attendance/mark', {
      method: 'POST',
      body: JSON.stringify({
        staffId,
        attendanceDate: date,
        checkInTime: d.checkInTime || null,
        checkOutTime: d.checkOutTime || null,
        status: d.status,
        remarks: d.remarks,
      }),
    });
    if (res.ok) {
      setMsg('হাজিরা সংরক্ষণ করা হয়েছে।');
      setTimeout(() => setMsg(null), 2500);
      loadDaily(date);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/attendance/staff', {
      method: 'POST',
      body: JSON.stringify(staffForm),
    });
    if (res.ok) {
      setShowAddStaff(false);
      setStaffForm({
        employeeCode: '',
        fullNameBn: '',
        designationBn: '',
        departmentBn: '',
        mobile: '',
        shiftName: 'সকাল (০৮:০০ - ১৬:০০)',
      });
      loadDaily(date);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">স্টাফ উপস্থিতি (Attendance) পোর্টাল</h1>
          <p className="text-xs sm:text-sm text-slate-600">{formatBnDate(date)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setView('daily')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                view === 'daily' ? 'bg-white text-[#167786] shadow-sm font-semibold' : 'text-slate-600'
              }`}
            >
              দৈনিক ইন/আউট এন্ট্রি
            </button>
            <button
              type="button"
              onClick={() => setView('report')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                view === 'report' ? 'bg-white text-[#167786] shadow-sm font-semibold' : 'text-slate-600'
              }`}
            >
              উপস্থিতি রিপোর্ট
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowAddStaff((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167786] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>নতুন স্টাফ</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {showAddStaff && (
        <form onSubmit={handleAddStaff} className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="কোড (যেমন: RSH-105)"
            value={staffForm.employeeCode}
            onChange={(e) => setStaffForm({ ...staffForm, employeeCode: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="কর্মচারীর নাম"
            value={staffForm.fullNameBn}
            onChange={(e) => setStaffForm({ ...staffForm, fullNameBn: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="পদবি"
            value={staffForm.designationBn}
            onChange={(e) => setStaffForm({ ...staffForm, designationBn: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="বিভাগ"
            value={staffForm.departmentBn}
            onChange={(e) => setStaffForm({ ...staffForm, departmentBn: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="মোবাইল"
            value={staffForm.mobile}
            onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#167786] text-white text-sm font-semibold py-2 cursor-pointer"
          >
            স্টাফ সংরক্ষণ করুন
          </button>
        </form>
      )}

      {view === 'daily' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold text-slate-900">স্টাফ হাজিরা তালিকা ({toBnDigits(staffList.length)} জন)</span>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                loadDaily(e.target.value);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">কোড ও নাম</th>
                  <th className="px-4 py-3">প্রবেশ (In)</th>
                  <th className="px-4 py-3">প্রস্থান (Out)</th>
                  <th className="px-4 py-3">অবস্থা</th>
                  <th className="px-4 py-3">মন্তব্য</th>
                  <th className="px-4 py-3 text-right">সংরক্ষণ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffList.map((s) => {
                  const d = drafts[s.id] || { checkInTime: '08:00', checkOutTime: '', status: 'present', remarks: '' };
                  return (
                    <tr key={s.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{s.fullNameBn}</div>
                        <div className="text-xs text-slate-500">
                          {s.employeeCode} · {s.designationBn}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="time"
                          value={d.checkInTime}
                          onChange={(e) =>
                            setDrafts({ ...drafts, [s.id]: { ...d, checkInTime: e.target.value } })
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="time"
                          value={d.checkOutTime}
                          onChange={(e) =>
                            setDrafts({ ...drafts, [s.id]: { ...d, checkOutTime: e.target.value } })
                          }
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={d.status}
                          onChange={(e) => setDrafts({ ...drafts, [s.id]: { ...d, status: e.target.value } })}
                          className="rounded border border-slate-300 px-2 py-1 text-xs"
                        >
                          <option value="present">উপস্থিত</option>
                          <option value="late">বিলম্বে</option>
                          <option value="absent">অনুপস্থিত</option>
                          <option value="leave">ছুটি</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={d.remarks}
                          onChange={(e) => setDrafts({ ...drafts, [s.id]: { ...d, remarks: e.target.value } })}
                          placeholder="নোট..."
                          className="rounded border border-slate-300 px-2 py-1 text-xs w-28"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSaveRow(s.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#167786] text-white text-xs font-semibold hover:bg-[#105b67] cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>সেভ</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">শুরু</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">শেষ</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={loadReport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>রিপোর্ট দেখুন</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">তারিখ</th>
                  <th className="px-4 py-2.5">কোড</th>
                  <th className="px-4 py-2.5">নাম ও পদবি</th>
                  <th className="px-4 py-2.5">প্রবেশ</th>
                  <th className="px-4 py-2.5">প্রস্থান</th>
                  <th className="px-4 py-2.5">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      এই তারিখে কোনো হাজিরা রেকর্ড নেই।
                    </td>
                  </tr>
                ) : (
                  reportRows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2.5 font-mono-tabular">{r.attendanceDate}</td>
                      <td className="px-4 py-2.5 font-mono-tabular">{r.employeeCode}</td>
                      <td className="px-4 py-2.5">
                        {r.fullNameBn} <span className="text-xs text-slate-500">({r.designationBn})</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular">{r.checkInTime || '—'}</td>
                      <td className="px-4 py-2.5 font-mono-tabular">{r.checkOutTime || '—'}</td>
                      <td className="px-4 py-2.5">{r.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
