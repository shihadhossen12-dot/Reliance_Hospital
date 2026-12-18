import React, { useEffect, useState } from 'react';
import { Plus, Edit3, XCircle, Printer, Search, X } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { AppointmentRecord, DoctorDateOption, DoctorItem, TimeSlotOption } from '../../types.ts';
import { formatBnDate, formatBnTime, getTodayIsoDhaka, STATUS_LABELS_BN, toBnDigits } from '../../utils/format.ts';

interface ReceptionPortalProps {
  doctors: DoctorItem[];
}

export const ReceptionPortal: React.FC<ReceptionPortalProps> = ({ doctors }) => {
  const [date, setDate] = useState(getTodayIsoDhaka());
  const [filterDocId, setFilterDocId] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add Appointment Modal
  const [showAdd, setShowAdd] = useState(false);
  const [addDocId, setAddDocId] = useState<number>(doctors[0]?.id || 0);
  const [addDates, setAddDates] = useState<DoctorDateOption[]>([]);
  const [addDate, setAddDate] = useState('');
  const [addSlots, setAddSlots] = useState<TimeSlotOption[]>([]);
  const [addSlot, setAddSlot] = useState('');
  const [addForm, setAddForm] = useState({
    patientName: '',
    age: '',
    sex: 'পুরুষ' as 'পুরুষ' | 'মহিলা' | 'অন্যান্য',
    district: 'জামালপুর',
    upazila: 'জামালপুর সদর',
    unionName: '',
    village: '',
    mobile: '',
    referredBy: '',
  });
  const [addError, setAddError] = useState<string | null>(null);

  // Edit Modal
  const [editing, setEditing] = useState<AppointmentRecord | null>(null);

  // Print Slip Modal
  const [printSlip, setPrintSlip] = useState<AppointmentRecord | null>(null);

  const loadList = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date });
      if (filterDocId) params.set('doctorId', filterDocId);
      if (searchQ.trim()) params.set('q', searchQ.trim());
      const res = await authFetch(`/api/reception/appointments?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAppointments(data.appointments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, [date, filterDocId]);

  useEffect(() => {
    if (!showAdd || !addDocId) return;
    fetch(`/api/public/doctor-dates?doctorId=${addDocId}`)
      .then((r) => r.json())
      .then((d) => {
        const list: DoctorDateOption[] = d.dates || [];
        setAddDates(list);
        if (list[0]) setAddDate(list[0].date);
      });
  }, [showAdd, addDocId]);

  useEffect(() => {
    if (!showAdd || !addDocId || !addDate) return;
    fetch(`/api/public/time-slots?doctorId=${addDocId}&date=${addDate}`)
      .then((r) => r.json())
      .then((d) => {
        const list: TimeSlotOption[] = d.slots || [];
        setAddSlots(list);
        const firstFree = list.find((s) => !s.isBooked);
        setAddSlot(firstFree ? firstFree.time : '');
      });
  }, [showAdd, addDocId, addDate]);

  const notify = (txt: string) => {
    setFeedback(txt);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const res = await authFetch('/api/reception/appointments', {
      method: 'POST',
      body: JSON.stringify({
        doctorId: addDocId,
        appointmentDate: addDate,
        timeSlot: addSlot,
        ...addForm,
        age: Number(addForm.age),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAddError(data.error || 'অ্যাপয়েন্টমেন্ট যোগ করা যায়নি।');
      return;
    }
    setShowAdd(false);
    setAddForm({
      patientName: '',
      age: '',
      sex: 'পুরুষ',
      district: 'জামালপুর',
      upazila: 'জামালপুর সদর',
      unionName: '',
      village: '',
      mobile: '',
      referredBy: '',
    });
    notify(`সিরিয়াল #${toBnDigits(data.appointment.serialNumber)} সফলভাবে যোগ হয়েছে।`);
    loadList();
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await authFetch(`/api/reception/appointments/${editing.id}`, {
      method: 'PUT',
      body: JSON.stringify(editing),
    });
    if (res.ok) {
      setEditing(null);
      notify('রোগীর তথ্য হালনাগাদ করা হয়েছে।');
      loadList();
    }
  };

  const handleCancelAppointment = async (appt: AppointmentRecord) => {
    const res = await authFetch(`/api/reception/appointments/${appt.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'cancelled' }),
    });
    if (res.ok) {
      notify(`সিরিয়াল #${toBnDigits(appt.serialNumber)} বাতিল করা হয়েছে ও স্লট খালি হয়েছে।`);
      loadList();
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">রিসেপশন ও সিরিয়াল ডেস্ক</h1>
          <p className="text-xs sm:text-sm text-slate-600">{formatBnDate(date)}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#167786] hover:bg-[#105b67] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>নতুন অ্যাপয়েন্টমেন্ট যোগ করুন</span>
        </button>
      </div>

      {feedback && (
        <div className="no-print rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {/* Filter Bar */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          value={filterDocId}
          onChange={(e) => setFilterDocId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">সকল ডাক্তার</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameBn}
            </option>
          ))}
        </select>
        <div className="flex-1 min-w-[200px] flex gap-2">
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="রোগীর নাম, মোবাইল বা কোড..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={loadList}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>খুঁজুন</span>
          </button>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-500">তালিকা লোড হচ্ছে...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">সিরিয়াল</th>
                  <th className="px-4 py-3">রোগীর তথ্য</th>
                  <th className="px-4 py-3">মোবাইল ও ঠিকানা</th>
                  <th className="px-4 py-3">ডাক্তার ও সময়</th>
                  <th className="px-4 py-3">অবস্থা</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      কোনো অ্যাপয়েন্টমেন্ট পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  appointments.map((a) => {
                    const st = STATUS_LABELS_BN[a.status] || STATUS_LABELS_BN['waiting'];
                    return (
                      <tr key={a.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono-tabular font-bold text-[#167786]">
                            #{toBnDigits(a.serialNumber)}
                          </span>
                          <div className="text-[11px] text-slate-400 font-mono-tabular">{a.appointmentCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{a.patientName}</div>
                          <div className="text-xs text-slate-500">
                            {toBnDigits(a.age)} বছর · {a.sex}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono-tabular text-xs font-medium text-slate-800">{a.mobile}</div>
                          <div className="text-xs text-slate-500">
                            {a.village}, {a.upazila}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">{a.doctorNameBn}</div>
                          <div className="text-xs text-slate-500">
                            {formatBnTime(a.timeSlot)} · {a.roomNo}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block text-xs px-2 py-0.5 rounded border ${st.colorClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPrintSlip(a)}
                              className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                              title="স্লিপ প্রিন্ট"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {a.status !== 'cancelled' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditing(a)}
                                  className="p-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  title="সম্পাদনা"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelAppointment(a)}
                                  className="p-1.5 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="বাতিল করুন"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Walk-in Appointment Modal */}
      {showAdd && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">রিসেপশন থেকে নতুন অ্যাপয়েন্টমেন্ট</h2>
              <button type="button" onClick={() => setShowAdd(false)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {addError && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">
                {addError}
              </div>
            )}
            <form onSubmit={handleAddSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={addDocId}
                  onChange={(e) => setAddDocId(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nameBn}
                    </option>
                  ))}
                </select>
                <select
                  value={addDate}
                  onChange={(e) => setAddDate(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {addDates.map((d) => (
                    <option key={d.date} value={d.date}>
                      {formatBnDate(d.date)}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={addSlot}
                  onChange={(e) => setAddSlot(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  {addSlots
                    .filter((s) => !s.isBooked)
                    .map((s) => (
                      <option key={s.time} value={s.time}>
                        {formatBnTime(s.time)}
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  placeholder="রোগীর নাম *"
                  value={addForm.patientName}
                  onChange={(e) => setAddForm({ ...addForm, patientName: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="মোবাইল (01XXXXXXXXX) *"
                  value={addForm.mobile}
                  onChange={(e) => setAddForm({ ...addForm, mobile: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  placeholder="বয়স *"
                  value={addForm.age}
                  onChange={(e) => setAddForm({ ...addForm, age: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={addForm.sex}
                  onChange={(e) => setAddForm({ ...addForm, sex: e.target.value as 'পুরুষ' | 'মহিলা' | 'অন্যান্য' })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="পুরুষ">পুরুষ</option>
                  <option value="মহিলা">মহিলা</option>
                  <option value="অন্যান্য">অন্যান্য</option>
                </select>
                <input
                  required
                  placeholder="জেলা"
                  value={addForm.district}
                  onChange={(e) => setAddForm({ ...addForm, district: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="উপজেলা"
                  value={addForm.upazila}
                  onChange={(e) => setAddForm({ ...addForm, upazila: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="ইউনিয়ন *"
                  value={addForm.unionName}
                  onChange={(e) => setAddForm({ ...addForm, unionName: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="গ্রাম *"
                  value={addForm.village}
                  onChange={(e) => setAddForm({ ...addForm, village: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="রেফার করেছেন (ঐচ্ছিক)"
                value={addForm.referredBy}
                onChange={(e) => setAddForm({ ...addForm, referredBy: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
                >
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                রোগীর তথ্য সম্পাদনা (সিরিয়াল #{toBnDigits(editing.serialNumber)})
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="space-y-3">
              <input
                required
                value={editing.patientName}
                onChange={(e) => setEditing({ ...editing, patientName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  value={editing.age}
                  onChange={(e) => setEditing({ ...editing, age: Number(e.target.value) })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={editing.mobile}
                  onChange={(e) => setEditing({ ...editing, mobile: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={editing.upazila}
                  onChange={(e) => setEditing({ ...editing, upazila: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  value={editing.village}
                  onChange={(e) => setEditing({ ...editing, village: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-sm cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
                >
                  হালনাগাদ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Serial Slip */}
      {printSlip && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4">
            <div className="border border-slate-300 rounded-xl p-5 space-y-3 text-sm">
              <div className="text-center border-b border-slate-200 pb-3">
                <h3 className="font-bold text-[#105b67] text-base">রিলায়েন্স স্পেশালাইজড হাসপাতাল</h3>
                <p className="text-xs text-slate-600">সরদারপাড়া, জামালপুর · ০৯৬৩৯৪৪৪৪১৪</p>
              </div>
              <div className="text-center py-1">
                <div className="text-xs text-slate-500">সিরিয়াল নম্বর</div>
                <div className="text-4xl font-bold text-[#167786] font-mono-tabular">
                  #{toBnDigits(printSlip.serialNumber)}
                </div>
                <div className="text-xs text-slate-500 font-mono-tabular">{printSlip.appointmentCode}</div>
              </div>
              <div className="space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-500">রোগী:</span>
                  <span className="font-semibold">{printSlip.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">বয়স/লিঙ্গ:</span>
                  <span>
                    {toBnDigits(printSlip.age)} বছর · {printSlip.sex}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মোবাইল:</span>
                  <span className="font-mono-tabular">{printSlip.mobile}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ডাক্তার:</span>
                  <span className="font-semibold">{printSlip.doctorNameBn}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">তারিখ ও সময়:</span>
                  <span>
                    {formatBnDate(printSlip.appointmentDate)} ({formatBnTime(printSlip.timeSlot)})
                  </span>
                </div>
              </div>
            </div>

            <div className="no-print flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>প্রিন্ট</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintSlip(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
