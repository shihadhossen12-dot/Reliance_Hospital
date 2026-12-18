import React, { useEffect, useState } from 'react';
import { PhoneCall, CheckCircle2, UserX, RefreshCw } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import type { AppointmentRecord, DoctorItem } from '../../types.ts';
import { formatBnDate, formatBnTime, getTodayIsoDhaka, STATUS_LABELS_BN, toBnDigits } from '../../utils/format.ts';

export const DoctorPortal: React.FC = () => {
  const [date, setDate] = useState(getTodayIsoDhaka());
  const [doctorId, setDoctorId] = useState<string>('');
  const [doctor, setDoctor] = useState<DoctorItem | null>(null);
  const [doctorsList, setDoctorsList] = useState<DoctorItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadQueue = async (targetDate = date, targetDocId = doctorId) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date: targetDate });
      if (targetDocId) params.set('doctorId', targetDocId);
      const res = await authFetch(`/api/doctor/queue?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setDoctor(data.doctor);
        setDoctorsList(data.doctors || []);
        setAppointments(data.appointments || []);
        if (!targetDocId && data.doctor?.id) {
          setDoctorId(String(data.doctor.id));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleCallNext = async () => {
    if (!doctor) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/doctor/call-next', {
        method: 'POST',
        body: JSON.stringify({ date, doctorId: doctor.id }),
      });
      if (res.ok) {
        await loadQueue(date, String(doctor.id));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSetStatus = async (apptId: number, status: 'done' | 'absent' | 'called') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/doctor/appointments/${apptId}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        await loadQueue(date, String(doctor?.id || doctorId));
      }
    } finally {
      setBusy(false);
    }
  };

  const currentCalled = appointments.find((a) => a.status === 'called');
  const waitingList = appointments.filter((a) => a.status === 'waiting');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">ডাক্তার চেম্বার ও সিরিয়াল পোর্টাল</h1>
          <p className="text-xs sm:text-sm text-slate-600">
            {doctor ? `${doctor.nameBn} (${doctor.roomNo})` : 'ডাক্তার প্রোফাইল'} · {formatBnDate(date)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {doctorsList.length > 1 && (
            <select
              value={doctorId}
              onChange={(e) => {
                setDoctorId(e.target.value);
                loadQueue(date, e.target.value);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {doctorsList.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameBn}
                </option>
              ))}
            </select>
          )}
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              loadQueue(e.target.value, doctorId);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => loadQueue(date, doctorId)}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Active Patient & Call Next Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">বর্তমানে চেম্বারে চলমান রোগী</div>
          {currentCalled ? (
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="text-2xl font-bold text-[#167786] font-mono-tabular">
                সিরিয়াল #{toBnDigits(currentCalled.serialNumber)}
              </span>
              <span className="text-base font-bold text-slate-900">{currentCalled.patientName}</span>
              <span className="text-xs text-slate-500">
                {toBnDigits(currentCalled.age)} বছর · {currentCalled.sex} · {currentCalled.upazila}
              </span>
            </div>
          ) : (
            <div className="text-sm font-medium text-slate-600 mt-1">এখনও কোনো রোগী ডাকা হয়নি</div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {currentCalled && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSetStatus(currentCalled.id, 'done')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>সম্পন্ন (Done)</span>
            </button>
          )}
          <button
            type="button"
            disabled={busy || waitingList.length === 0}
            onClick={handleCallNext}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#167786] hover:bg-[#105b67] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>
              পরবর্তী সিরিয়াল ডাকুন {waitingList[0] ? `(#${toBnDigits(waitingList[0].serialNumber)})` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* Patient Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-slate-900 flex justify-between">
          <span>রোগীর তালিকা ({toBnDigits(appointments.length)} জন)</span>
          <span className="text-xs font-normal text-slate-500">
            অপেক্ষমাণ: {toBnDigits(waitingList.length)} জন
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-500">তালিকা লোড হচ্ছে...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">সিরিয়াল</th>
                  <th className="px-4 py-3">সময়</th>
                  <th className="px-4 py-3">রোগীর নাম ও বয়স</th>
                  <th className="px-4 py-3">ঠিকানা</th>
                  <th className="px-4 py-3">অবস্থা</th>
                  <th className="px-4 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      এই তারিখে কোনো রোগীর সিরিয়াল নেই।
                    </td>
                  </tr>
                ) : (
                  appointments.map((appt) => {
                    const st = STATUS_LABELS_BN[appt.status] || STATUS_LABELS_BN['waiting'];
                    return (
                      <tr key={appt.id} className={appt.status === 'called' ? 'bg-[#eaf5f7]/60' : ''}>
                        <td className="px-4 py-3 font-mono-tabular font-bold text-[#167786]">
                          #{toBnDigits(appt.serialNumber)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">{formatBnTime(appt.timeSlot)}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{appt.patientName}</div>
                          <div className="text-xs text-slate-500">
                            {toBnDigits(appt.age)} বছর · {appt.sex}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {appt.village}, {appt.upazila}, {appt.district}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded border ${st.colorClass}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {appt.status !== 'done' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSetStatus(appt.id, 'done')}
                                className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium hover:bg-emerald-100 cursor-pointer"
                              >
                                সম্পন্ন
                              </button>
                            )}
                            {appt.status === 'waiting' && (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleSetStatus(appt.id, 'called')}
                                  className="px-2.5 py-1 rounded bg-[#eaf5f7] text-[#167786] border border-[#167786]/30 text-xs font-medium cursor-pointer"
                                >
                                  ডাকুন
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleSetStatus(appt.id, 'absent')}
                                  className="p-1 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                                  title="অনুপস্থিত"
                                >
                                  <UserX className="w-4 h-4" />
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
    </div>
  );
};
