import React, { useEffect, useState } from 'react';
import {
  Users,
  CalendarCheck,
  Stethoscope,
  FileBarChart,
  Plus,
  Trash2,
  Printer,
  Bell,
  Image as ImageIcon,
  Edit3,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type {
  AppointmentRecord,
  DbUser,
  DepartmentItem,
  DoctorItem,
  DoctorScheduleItem,
  HealthTipItem,
  NoticeItem,
  SliderItem,
  UserRole,
} from '../../types.ts';
import { BN_WEEKDAYS, formatBnDate, formatBnTime, getTodayIsoDhaka, toBnDigits } from '../../utils/format.ts';

type ChairmanTab = 'overview' | 'reports' | 'doctors' | 'users' | 'content';

interface OverviewData {
  today: string;
  kpis: {
    todayAppointments: number;
    waitingCount: number;
    calledCount: number;
    doneCount: number;
    activeDoctors: number;
    totalStaff: number;
    presentStaff: number;
    unreadMessages: number;
  };
  doctorSummary: Array<{
    doctorId: number;
    nameBn: string;
    roomNo: string;
    total: number;
    waiting: number;
    done: number;
    revenue: number;
  }>;
}

interface ManagementData {
  users: DbUser[];
  doctors: DoctorItem[];
  schedules: DoctorScheduleItem[];
  departments: DepartmentItem[];
  notices: NoticeItem[];
  sliders: SliderItem[];
  healthTips: HealthTipItem[];
}

export const ChairmanPortal: React.FC = () => {
  const [tab, setTab] = useState<ChairmanTab>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [mgmt, setMgmt] = useState<ManagementData | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reports state
  const today = getTodayIsoDhaka();
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [reportDoctorId, setReportDoctorId] = useState('');
  const [reportData, setReportData] = useState<{
    appointments: AppointmentRecord[];
    attendance: Array<{
      id: number;
      attendanceDate: string;
      staffName: string;
      employeeCode: string;
      designationBn: string;
      checkInTime: string | null;
      checkOutTime: string | null;
      status: string;
    }>;
  } | null>(null);

  // New Doctor Form
  const [docForm, setDocForm] = useState({
    departmentId: '',
    nameBn: '',
    qualificationBn: '',
    designationBn: '',
    specialtyBn: '',
    roomNo: 'রুম-১০৭',
    consultationFee: '600',
  });

  // New Schedule Form
  const [schedForm, setSchedForm] = useState({
    doctorId: '',
    dayOfWeek: '0',
    startTime: '15:00',
    endTime: '19:00',
    slotMinutes: '15',
    maxPatients: '16',
  });

  // New User Form
  const [userForm, setUserForm] = useState({
    email: '',
    fullName: '',
    role: 'reception' as UserRole,
    doctorId: '',
  });

  // Content forms
  const [newNotice, setNewNotice] = useState('');
  const [newTip, setNewTip] = useState({ titleBn: '', summaryBn: '', authorBn: '' });
  const [editingSliderId, setEditingSliderId] = useState<number | null>(null);
  const [sliderForm, setSliderForm] = useState({
    titleBn: '',
    subtitleBn: 'পরিচালকের বার্তা',
    speakerNameBn: '',
    speakerRoleBn: 'পরিচালক, রিলায়েন্স স্পেশালাইজড হাসপাতাল',
    messageBn: '',
    imagePath: '/src/assets/images/chairman_executive_portrait_1797394861429.jpg',
    sortOrder: '1',
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ovRes, mgRes] = await Promise.all([
        authFetch('/api/chairman/overview'),
        authFetch('/api/chairman/management'),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (mgRes.ok) {
        const m: ManagementData = await mgRes.json();
        setMgmt(m);
        if (!docForm.departmentId && m.departments[0]) {
          setDocForm((f) => ({ ...f, departmentId: String(m.departments[0].id) }));
        }
        if (!schedForm.doctorId && m.doctors[0]) {
          setSchedForm((f) => ({ ...f, doctorId: String(m.doctors[0].id) }));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const loadReports = async () => {
    const params = new URLSearchParams({ from: fromDate, to: toDate });
    if (reportDoctorId) params.set('doctorId', reportDoctorId);
    const res = await authFetch(`/api/chairman/reports?${params.toString()}`);
    if (res.ok) {
      setReportData(await res.json());
    }
  };

  useEffect(() => {
    if (tab === 'reports') {
      loadReports();
    }
  }, [tab]);

  const showMsg = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleAddDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/chairman/doctors', {
      method: 'POST',
      body: JSON.stringify(docForm),
    });
    if (res.ok) {
      setDocForm({ ...docForm, nameBn: '', qualificationBn: '', designationBn: '', specialtyBn: '' });
      showMsg('নতুন ডাক্তার সফলভাবে যোগ করা হয়েছে।');
      loadAll();
    }
  };

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/chairman/schedules', {
      method: 'POST',
      body: JSON.stringify(schedForm),
    });
    if (res.ok) {
      showMsg('ডাক্তারের সময়সূচী সংরক্ষণ করা হয়েছে।');
      loadAll();
    }
  };

  const handleDeleteSchedule = async (id: number) => {
    const res = await authFetch(`/api/chairman/schedules/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showMsg('সময়সূচী মুছে ফেলা হয়েছে।');
      loadAll();
    }
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/chairman/users', {
      method: 'POST',
      body: JSON.stringify(userForm),
    });
    if (res.ok) {
      setUserForm({ email: '', fullName: '', role: 'reception', doctorId: '' });
      showMsg('ব্যবহারকারী ও পদবি সংরক্ষণ করা হয়েছে।');
      loadAll();
    }
  };

  const handleToggleUser = async (u: DbUser) => {
    const res = await authFetch(`/api/chairman/users/${u.id}`, {
      method: 'PUT',
      body: JSON.stringify({ role: u.role, doctorId: u.doctorId, isActive: !u.isActive }),
    });
    if (res.ok) {
      showMsg('অ্যাকাউন্ট স্ট্যাটাস হালনাগাদ হয়েছে।');
      loadAll();
    }
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/chairman/notices', {
      method: 'POST',
      body: JSON.stringify({ noticeTextBn: newNotice }),
    });
    if (res.ok) {
      setNewNotice('');
      showMsg('নতুন নোটিশ প্রকাশিত হয়েছে।');
      loadAll();
    }
  };

  const handleDeleteNotice = async (id: number) => {
    const res = await authFetch(`/api/chairman/notices/${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadAll();
    }
  };

  const handleAddTip = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/chairman/health-tips', {
      method: 'POST',
      body: JSON.stringify(newTip),
    });
    if (res.ok) {
      setNewTip({ titleBn: '', summaryBn: '', authorBn: '' });
      showMsg('স্বাস্থ্য পরামর্শ যোগ করা হয়েছে।');
      loadAll();
    }
  };

  const handleSliderPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setSliderForm((prev) => ({ ...prev, imagePath: dataUrl }));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSlider = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingSliderId ? `/api/chairman/sliders/${editingSliderId}` : '/api/chairman/sliders';
    const method = editingSliderId ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify({
        ...sliderForm,
        sortOrder: Number(sliderForm.sortOrder || 0),
      }),
    });
    if (res.ok) {
      setEditingSliderId(null);
      setSliderForm({
        titleBn: '',
        subtitleBn: 'পরিচালকের বার্তা',
        speakerNameBn: '',
        speakerRoleBn: 'পরিচালক, রিলায়েন্স স্পেশালাইজড হাসপাতাল',
        messageBn: '',
        imagePath: '/src/assets/images/chairman_executive_portrait_1797394861429.jpg',
        sortOrder: String((mgmt?.sliders.length ?? 0) + 1),
      });
      showMsg(editingSliderId ? 'স্লাইড হালনাগাদ করা হয়েছে।' : 'নতুন পরিচালক স্লাইড যোগ করা হয়েছে।');
      loadAll();
    }
  };

  const handleDeleteSlider = async (id: number) => {
    const res = await authFetch(`/api/chairman/sliders/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showMsg('স্লাইড মুছে ফেলা হয়েছে।');
      loadAll();
    }
  };

  if (loading && !overview) {
    return <div className="p-8 text-center text-slate-500">চেয়ারম্যান প্যানেল লোড হচ্ছে...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">চেয়ারম্যান ড্যাশবোর্ড ও প্রশাসন</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            আজ: {overview ? formatBnDate(overview.today) : formatBnDate(today)}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'overview', label: 'ওভারভিউ' },
            { id: 'reports', label: 'রিপোর্ট' },
            { id: 'doctors', label: 'ডাক্তার ও সময়সূচী' },
            { id: 'users', label: 'ইউজার ও রোল' },
            { id: 'content', label: 'স্লাইডার, নোটিশ ও টিপস' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ChairmanTab)}
              className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer ${
                tab === item.id ? 'bg-white text-[#167786] shadow-sm font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>আজকের মোট অ্যাপয়েন্টমেন্ট</span>
                <CalendarCheck className="w-4 h-4 text-[#167786]" />
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono-tabular mt-2">
                {toBnDigits(overview.kpis.todayAppointments)}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                অপেক্ষমাণ: {toBnDigits(overview.kpis.waitingCount)} · সম্পন্ন: {toBnDigits(overview.kpis.doneCount)}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>সক্রিয় বিশেষজ্ঞ ডাক্তার</span>
                <Stethoscope className="w-4 h-4 text-[#167786]" />
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono-tabular mt-2">
                {toBnDigits(overview.kpis.activeDoctors)}
              </div>
              <div className="text-xs text-slate-500 mt-1">সকল বিভাগে চেম্বার চালু</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>আজকের স্টাফ উপস্থিতি</span>
                <Users className="w-4 h-4 text-[#167786]" />
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono-tabular mt-2">
                {toBnDigits(overview.kpis.presentStaff)} / {toBnDigits(overview.kpis.totalStaff)}
              </div>
              <div className="text-xs text-slate-500 mt-1">কর্মরত স্টাফ উপস্থিত</div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>নতুন যোগাযোগ বার্তা</span>
                <FileBarChart className="w-4 h-4 text-[#167786]" />
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono-tabular mt-2">
                {toBnDigits(overview.kpis.unreadMessages)}
              </div>
              <div className="text-xs text-slate-500 mt-1">রোগী/অতিথি বার্তা</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
              আজকের ডাক্তার-ভিত্তিক রোগী ও কনসালটেশন সারসংক্ষেপ
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">ডাক্তার</th>
                    <th className="px-4 py-3">চেম্বার</th>
                    <th className="px-4 py-3 text-right">মোট সিরিয়াল</th>
                    <th className="px-4 py-3 text-right">অপেক্ষমাণ</th>
                    <th className="px-4 py-3 text-right">সম্পন্ন</th>
                    <th className="px-4 py-3 text-right">সম্ভাব্য ভিজিট আয়</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overview.doctorSummary.map((row) => (
                    <tr key={row.doctorId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.nameBn}</td>
                      <td className="px-4 py-3 text-slate-600">{row.roomNo}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">{toBnDigits(row.total)}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">{toBnDigits(row.waiting)}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular">{toBnDigits(row.done)}</td>
                      <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-[#167786]">
                        ৳{toBnDigits(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-5">
          <div className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">শুরুর তারিখ</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">শেষ তারিখ</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ডাক্তার (ঐচ্ছিক)</label>
              <select
                value={reportDoctorId}
                onChange={(e) => setReportDoctorId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">সকল ডাক্তার</option>
                {mgmt?.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameBn}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={loadReports}
              className="px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
            >
              রিপোর্ট দেখুন
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট</span>
            </button>
          </div>

          {reportData && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-slate-900">
                অ্যাপয়েন্টমেন্ট রিপোর্ট ({toBnDigits(reportData.appointments.length)} টি)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">তারিখ</th>
                      <th className="px-4 py-2.5">সিরিয়াল</th>
                      <th className="px-4 py-2.5">রোগীর নাম</th>
                      <th className="px-4 py-2.5">মোবাইল</th>
                      <th className="px-4 py-2.5">ডাক্তার</th>
                      <th className="px-4 py-2.5">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportData.appointments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                          নির্বাচিত সময়ে কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।
                        </td>
                      </tr>
                    ) : (
                      reportData.appointments.map((a) => (
                        <tr key={a.id}>
                          <td className="px-4 py-2.5 font-mono-tabular">{a.appointmentDate}</td>
                          <td className="px-4 py-2.5 font-mono-tabular font-bold">#{toBnDigits(a.serialNumber)}</td>
                          <td className="px-4 py-2.5">{a.patientName}</td>
                          <td className="px-4 py-2.5 font-mono-tabular">{a.mobile}</td>
                          <td className="px-4 py-2.5">{a.doctorNameBn}</td>
                          <td className="px-4 py-2.5">{a.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DOCTORS & SCHEDULES */}
      {tab === 'doctors' && mgmt && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddDoctor} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="font-bold text-slate-900">নতুন ডাক্তার যোগ করুন</h2>
            <select
              required
              value={docForm.departmentId}
              onChange={(e) => setDocForm({ ...docForm, departmentId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {mgmt.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameBn}
                </option>
              ))}
            </select>
            <input
              required
              placeholder="ডাক্তারের নাম (বাংলায়)"
              value={docForm.nameBn}
              onChange={(e) => setDocForm({ ...docForm, nameBn: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="ডিগ্রি (যেমন: এমবিবিএস, এফসিপিএস)"
              value={docForm.qualificationBn}
              onChange={(e) => setDocForm({ ...docForm, qualificationBn: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="পদবি (যেমন: কনসালটেন্ট)"
              value={docForm.designationBn}
              onChange={(e) => setDocForm({ ...docForm, designationBn: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="বিশেষজ্ঞতা"
              value={docForm.specialtyBn}
              onChange={(e) => setDocForm({ ...docForm, specialtyBn: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="রুম নম্বর"
                value={docForm.roomNo}
                onChange={(e) => setDocForm({ ...docForm, roomNo: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="number"
                placeholder="ভিজিট ফি"
                value={docForm.consultationFee}
                onChange={(e) => setDocForm({ ...docForm, consultationFee: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>ডাক্তার সংরক্ষণ</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            <form onSubmit={handleAddSchedule} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-slate-900">সাপ্তাহিক সময়সূচী যোগ/হালনাগাদ</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={schedForm.doctorId}
                  onChange={(e) => setSchedForm({ ...schedForm, doctorId: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                >
                  {mgmt.doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameBn}
                    </option>
                  ))}
                </select>
                <select
                  value={schedForm.dayOfWeek}
                  onChange={(e) => setSchedForm({ ...schedForm, dayOfWeek: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {BN_WEEKDAYS.map((day, idx) => (
                    <option key={day} value={idx}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[11px] text-slate-500">শুরু</label>
                  <input
                    type="time"
                    value={schedForm.startTime}
                    onChange={(e) => setSchedForm({ ...schedForm, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">শেষ</label>
                  <input
                    type="time"
                    value={schedForm.endTime}
                    onChange={(e) => setSchedForm({ ...schedForm, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">স্লট (মিনিট)</label>
                  <input
                    type="number"
                    value={schedForm.slotMinutes}
                    onChange={(e) => setSchedForm({ ...schedForm, slotMinutes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">সর্বোচ্চ রোগী</label>
                  <input
                    type="number"
                    value={schedForm.maxPatients}
                    onChange={(e) => setSchedForm({ ...schedForm, maxPatients: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
              >
                সময়সূচী সংরক্ষণ
              </button>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
                বর্তমান সময়সূচী তালিকা
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-sm">
                {mgmt.schedules.map((s) => {
                  const doc = mgmt.doctors.find((d) => d.id === s.doctorId);
                  return (
                    <div key={s.id} className="px-5 py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">{doc?.nameBn}</span>
                        <span className="text-xs text-slate-500 ml-2">
                          {BN_WEEKDAYS[s.dayOfWeek]} · {formatBnTime(s.startTime)} – {formatBnTime(s.endTime)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(s.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: USERS & ROLES */}
      {tab === 'users' && mgmt && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveUser} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="font-bold text-slate-900">স্টাফ / ডাক্তার অ্যাকাউন্ট নির্ধারণ</h2>
            <input
              required
              type="email"
              placeholder="গুগল ইমেইল (staff@gmail.com)"
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              placeholder="পূর্ণ নাম"
              value={userForm.fullName}
              onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={userForm.role}
              onChange={(e) => setUserForm({ ...userForm, role: e.target.value as UserRole })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="reception">রিসেপশন (Reception)</option>
              <option value="doctor">ডাক্তার (Doctor)</option>
              <option value="attendance">উপস্থিতি (Attendance)</option>
              <option value="chairman">চেয়ারম্যান (Chairman)</option>
            </select>
            {userForm.role === 'doctor' && (
              <select
                value={userForm.doctorId}
                onChange={(e) => setUserForm({ ...userForm, doctorId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">ডাক্তার প্রোফাইল লিংক করুন</option>
                {mgmt.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameBn}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
            >
              সংরক্ষণ করুন
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-900">
              নিবন্ধিত ব্যবহারকারীগণ
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">নাম</th>
                    <th className="px-4 py-2.5">ইমেইল</th>
                    <th className="px-4 py-2.5">রোল</th>
                    <th className="px-4 py-2.5">অবস্থা</th>
                    <th className="px-4 py-2.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mgmt.users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">{u.fullName}</td>
                      <td className="px-4 py-2.5 text-slate-600">{u.email}</td>
                      <td className="px-4 py-2.5 font-semibold text-[#167786]">{u.role}</td>
                      <td className="px-4 py-2.5">{u.isActive ? 'সক্রিয়' : 'নিষ্ক্রিয়'}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUser(u)}
                          className="text-xs px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer"
                        >
                          {u.isActive ? 'নিষ্ক্রিয় করুন' : 'সক্রিয় করুন'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SLIDERS, NOTICES & HEALTH TIPS */}
      {tab === 'content' && mgmt && (
        <div className="space-y-6">
          {/* Director & Chairman Slider Manager */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSaveSlider} className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#167786]" />
                <span>
                  {editingSliderId ? 'পরিচালকের স্লাইড সম্পাদনা করুন' : 'হোমপেজ স্লাইডারে পরিচালকের লেখা ও ছবি যোগ করুন'}
                </span>
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">বার্তার ধরণ</label>
                  <input
                    required
                    value={sliderForm.subtitleBn}
                    onChange={(e) => setSliderForm({ ...sliderForm, subtitleBn: e.target.value })}
                    placeholder="যেমন: পরিচালকের বার্তা"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">স্লাইড ক্রম</label>
                  <input
                    type="number"
                    value={sliderForm.sortOrder}
                    onChange={(e) => setSliderForm({ ...sliderForm, sortOrder: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <input
                required
                placeholder="পরিচালক / চেয়ারম্যানের নাম *"
                value={sliderForm.speakerNameBn}
                onChange={(e) => setSliderForm({ ...sliderForm, speakerNameBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="পদবি (যেমন: পরিচালক, রিলায়েন্স স্পেশালাইজড হাসপাতাল) *"
                value={sliderForm.speakerRoleBn}
                onChange={(e) => setSliderForm({ ...sliderForm, speakerRoleBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="স্লাইডের শিরোনাম (ঐচ্ছিক)"
                value={sliderForm.titleBn}
                onChange={(e) => setSliderForm({ ...sliderForm, titleBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="পরিচালক / চেয়ারম্যানের বাণী ও লেখা লিখুন... *"
                value={sliderForm.messageBn}
                onChange={(e) => setSliderForm({ ...sliderForm, messageBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-semibold text-slate-700">ছবি আপলোড করুন অথবা লিংক দিন</label>
                <div className="flex items-center gap-3">
                  <img
                    src={sliderForm.imagePath}
                    alt="প্রিভিউ"
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                  />
                  <div className="flex-1 space-y-1.5">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSliderPhotoUpload}
                      className="block w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-[#eaf5f7] file:text-[#167786] hover:file:bg-[#d8eef2] cursor-pointer"
                    />
                    <input
                      type="text"
                      placeholder="অথবা ছবির URL দিন"
                      value={sliderForm.imagePath}
                      onChange={(e) => setSliderForm({ ...sliderForm, imagePath: e.target.value })}
                      className="w-full rounded border border-slate-300 px-2.5 py-1 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
                >
                  {editingSliderId ? 'হালনাগাদ করুন' : 'স্লাইডারে যোগ করুন'}
                </button>
                {editingSliderId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSliderId(null);
                      setSliderForm({
                        titleBn: '',
                        subtitleBn: 'পরিচালকের বার্তা',
                        speakerNameBn: '',
                        speakerRoleBn: 'পরিচালক, রিলায়েন্স স্পেশালাইজড হাসপাতাল',
                        messageBn: '',
                        imagePath: '/src/assets/images/chairman_executive_portrait_1797394861429.jpg',
                        sortOrder: '1',
                      });
                    }}
                    className="px-4 py-2.5 rounded-lg border border-slate-200 text-sm cursor-pointer"
                  >
                    বাতিল
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-900">
                সক্রিয় হোমপেজ স্লাইডার তালিকা ({toBnDigits(mgmt.sliders.length)} টি)
              </div>
              <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
                {mgmt.sliders.map((s) => (
                  <div key={s.id} className="p-4 flex items-start gap-4">
                    <img
                      src={s.imagePath}
                      alt={s.speakerNameBn}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-100"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#167786]">
                        {s.subtitleBn} · ক্রম #{toBnDigits(s.sortOrder)}
                      </div>
                      <div className="font-bold text-slate-900 text-sm">{s.speakerNameBn}</div>
                      <div className="text-xs text-slate-500">{s.speakerRoleBn}</div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{s.messageBn}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSliderId(s.id);
                          setSliderForm({
                            titleBn: s.titleBn,
                            subtitleBn: s.subtitleBn,
                            speakerNameBn: s.speakerNameBn,
                            speakerRoleBn: s.speakerRoleBn,
                            messageBn: s.messageBn,
                            imagePath: s.imagePath,
                            sortOrder: String(s.sortOrder),
                          });
                        }}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer"
                        title="সম্পাদনা"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSlider(s.id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#167786]" />
                <span>স্ক্রলিং নোটিশ ব্যবস্থাপনা</span>
              </h2>
              <form onSubmit={handleAddNotice} className="flex gap-2">
                <input
                  required
                  value={newNotice}
                  onChange={(e) => setNewNotice(e.target.value)}
                  placeholder="নতুন নোটিশ লিখুন..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
                >
                  প্রকাশ
                </button>
              </form>
              <ul className="divide-y divide-slate-100 text-sm">
                {mgmt.notices.map((n) => (
                  <li key={n.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-slate-700">{n.noticeTextBn}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteNotice(n.id)}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleAddTip} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-slate-900">নতুন স্বাস্থ্য পরামর্শ যোগ করুন</h2>
              <input
                required
                placeholder="শিরোনাম"
                value={newTip.titleBn}
                onChange={(e) => setNewTip({ ...newTip, titleBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="বিস্তারিত পরামর্শ..."
                value={newTip.summaryBn}
                onChange={(e) => setNewTip({ ...newTip, summaryBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="লেখক / ডাক্তারের নাম"
                value={newTip.authorBn}
                onChange={(e) => setNewTip({ ...newTip, authorBn: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
              >
                স্বাস্থ্য পরামর্শ যোগ করুন
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
