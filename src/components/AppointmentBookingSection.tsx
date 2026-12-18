import React, { useEffect, useState } from 'react';
import { Calendar, Clock, CheckCircle2, Printer, X, AlertCircle, MessageCircle } from 'lucide-react';
import type { AppointmentRecord, DoctorDateOption, DoctorItem, TimeSlotOption } from '../types.ts';
import { BN_MONTHS, BN_WEEKDAYS, formatBnDate, formatBnTime, getTodayIsoDhaka, toBnDigits, toEnDigits } from '../utils/format.ts';
import { buildWhatsAppUrl } from '../utils/whatsapp.ts';

interface AppointmentBookingSectionProps {
  doctors: DoctorItem[];
  preselectedDoctorId?: number | null;
  whatsappNumber?: string;
  variant?: 'hero' | 'section';
}

const JAMALPUR_UPAZILAS = [
  'জামালপুর সদর',
  'মেলান্দহ',
  'মাদারগঞ্জ',
  'ইসলামপুর',
  'দেওয়ানগঞ্জ',
  'সরিষাবাড়ী',
  'বকশীগঞ্জ',
];

function formatShortTabDate(isoDate: string, todayIso: string): { top: string; bottom: string } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const weekdayShort = BN_WEEKDAYS[dt.getUTCDay()]?.replace('বার', '') || '';

  if (isoDate === todayIso) {
    return { top: 'আজ', bottom: weekdayShort };
  }
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const tomorrowIso = new Date(Date.UTC(ty, tm - 1, td) + 86400000).toISOString().slice(0, 10);
  if (isoDate === tomorrowIso) {
    return { top: 'আগামীকাল', bottom: weekdayShort };
  }
  return {
    top: `${toEnDigits(d)} ${BN_MONTHS[m - 1]?.slice(0, 3) ?? ''}`,
    bottom: weekdayShort,
  };
}

export const AppointmentBookingSection: React.FC<AppointmentBookingSectionProps> = ({
  doctors,
  preselectedDoctorId,
  whatsappNumber = '01335247761',
  variant = 'section',
}) => {
  const todayIso = getTodayIsoDhaka();
  const [selectedDoctorId, setSelectedDoctorId] = useState<number>(
    preselectedDoctorId || doctors[0]?.id || 0,
  );
  const [dates, setDates] = useState<DoctorDateOption[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [slots, setSlots] = useState<TimeSlotOption[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [loadingDates, setLoadingDates] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);

  // Popup Modal Form State
  const [showModal, setShowModal] = useState(false);
  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<'পুরুষ' | 'মহিলা' | 'অন্যান্য'>('পুরুষ');
  const [district, setDistrict] = useState('জামালপুর');
  const [upazila, setUpazila] = useState('জামালপুর সদর');
  const [unionName, setUnionName] = useState('');
  const [village, setVillage] = useState('');
  const [mobile, setMobile] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Confirmed Slip
  const [confirmedSlip, setConfirmedSlip] = useState<{
    appointment: AppointmentRecord;
    doctor: DoctorItem;
  } | null>(null);

  useEffect(() => {
    if (preselectedDoctorId) {
      setSelectedDoctorId(preselectedDoctorId);
    }
  }, [preselectedDoctorId]);

  useEffect(() => {
    if (!selectedDoctorId && doctors.length > 0) {
      setSelectedDoctorId(doctors[0].id);
    }
  }, [doctors, selectedDoctorId]);

  useEffect(() => {
    if (!selectedDoctorId) return;
    let cancelled = false;
    setLoadingDates(true);
    setSelectedDate('');
    setSlots([]);
    setSelectedSlot('');

    fetch(`/api/public/doctor-dates?doctorId=${selectedDoctorId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list: DoctorDateOption[] = data.dates || [];
        setDates(list);
        if (list.length > 0) {
          setSelectedDate(list[0].date);
        }
      })
      .catch(() => {
        if (!cancelled) setDates([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDates(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDoctorId]);

  const loadSlots = (docId: number, dateStr: string) => {
    if (!docId || !dateStr) return;
    setLoadingSlots(true);
    setSelectedSlot('');
    fetch(`/api/public/time-slots?doctorId=${docId}&date=${dateStr}`)
      .then((r) => r.json())
      .then((data) => {
        setSlots(data.slots || []);
      })
      .catch(() => {
        setSlots([]);
      })
      .finally(() => {
        setLoadingSlots(false);
      });
  };

  useEffect(() => {
    if (selectedDoctorId && selectedDate) {
      loadSlots(selectedDoctorId, selectedDate);
    }
  }, [selectedDoctorId, selectedDate]);

  const selectedDoctor = doctors.find((d) => d.id === selectedDoctorId) || null;
  const activeSchedule = dates.find((d) => d.date === selectedDate) || dates[0] || null;

  const morningSlots = slots.filter((s) => Number(s.time.split(':')[0]) < 16);
  const eveningSlots = slots.filter((s) => Number(s.time.split(':')[0]) >= 16);
  const freeSlotCount = slots.filter((s) => !s.isBooked).length;

  const openBookingModal = (slotTime: string) => {
    setSelectedSlot(slotTime);
    setFormError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!/^01[3-9]\d{8}$/.test(mobile.trim())) {
      setFormError('অনুগ্রহ করে ১১ ডিজিটের সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/public/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          doctorId: selectedDoctorId,
          appointmentDate: selectedDate,
          timeSlot: selectedSlot,
          patientName,
          age: Number(age),
          sex,
          district,
          upazila,
          unionName,
          village,
          mobile: mobile.trim(),
          referredBy,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'অ্যাপয়েন্টমেন্ট সম্পন্ন হয়নি।');
        if (res.status === 409) {
          loadSlots(selectedDoctorId, selectedDate);
        }
        return;
      }
      setConfirmedSlip({
        appointment: data.appointment,
        doctor: data.doctor,
      });
      setShowModal(false);
      setPatientName('');
      setAge('');
      setUnionName('');
      setVillage('');
      setMobile('');
      setReferredBy('');
      loadSlots(selectedDoctorId, selectedDate);
    } catch {
      setFormError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  const renderSlotButton = (slot: TimeSlotOption) => (
    <button
      key={slot.time}
      type="button"
      disabled={slot.isBooked}
      onClick={() => setSelectedSlot(slot.time)}
      className={`px-2 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap text-center ${
        slot.isBooked
          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed line-through'
          : selectedSlot === slot.time
            ? 'bg-[#167786] border-[#167786] text-white cursor-pointer'
            : 'bg-white border-[#167786]/30 text-[#105b67] hover:bg-[#167786] hover:text-white cursor-pointer'
      }`}
    >
      {formatBnTime(slot.time)}
    </button>
  );

  const cardContent = (
    <div
      className={`bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col ${
        variant === 'hero' ? '' : 'h-full'
      }`}
    >
      {/* Header matching screenshot style */}
      <div className="px-5 pt-5 pb-4 border-b border-slate-100">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[#eaf5f7] text-[#167786] flex items-center justify-center shrink-0 mt-0.5">
              <Calendar className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[#105b67]">অ্যাপয়েন্টমেন্ট বুক করুন</h2>
              <p className="text-xs text-slate-500">পছন্দের ডাক্তার ও সময় নির্বাচন করে সিরিয়াল নিন</p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
        <div className="space-y-4">
          {selectedDoctor && (
            <section
              aria-label="নির্বাচিত ডাক্তারের তথ্য"
              className="flex gap-3 rounded-xl border border-[#167786]/20 bg-[#f7fbfc] p-3"
            >
              <img
                src={selectedDoctor.photo}
                alt={selectedDoctor.nameBn}
                referrerPolicy="no-referrer"
                className="h-28 w-24 shrink-0 rounded-lg bg-[#eaf5f7] object-contain"
              />
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-semibold text-[#167786]">{selectedDoctor.departmentNameBn}</div>
                <h3 className="font-bold leading-snug text-slate-900">{selectedDoctor.nameBn}</h3>
                <p className="text-xs text-slate-700">{selectedDoctor.designationBn}</p>
                <p className="text-xs leading-relaxed text-slate-600">{selectedDoctor.qualificationBn}</p>
                {selectedDoctor.bioBn && (
                  <p className="text-xs leading-relaxed text-slate-600">{selectedDoctor.bioBn}</p>
                )}
              </div>
            </section>
          )}

          {/* Doctor Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">ডাক্তার নির্বাচন করুন</label>
            <select
              value={selectedDoctorId}
              onChange={(e) => setSelectedDoctorId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-[#167786] focus:outline-none"
            >
              {doctors.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.nameBn} — {doc.departmentNameBn}
                </option>
              ))}
            </select>
          </div>

          {/* Schedule Info & Date Picker */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-slate-900">তারিখ ও সময় নির্বাচন করুন</div>
              {selectedDoctor && activeSchedule && (
                <div className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#167786] shrink-0" />
                  <span>
                    {formatBnTime(activeSchedule.startTime)} – {formatBnTime(activeSchedule.endTime)}
                  </span>
                </div>
              )}
            </div>

            {dates.length > 0 && (
              <input
                type="date"
                value={selectedDate}
                min={dates[0]?.date}
                max={dates[dates.length - 1]?.date}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono-tabular text-slate-800 focus:border-[#167786] focus:outline-none"
              />
            )}
          </div>

          {/* Quick 4-Date Tabs */}
          {loadingDates ? (
            <div className="h-12 rounded-lg bg-slate-100 animate-pulse" />
          ) : dates.length === 0 ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              এই ডাক্তারের কোনো আসন্ন সময়সূচী পাওয়া যায়নি।
            </div>
          ) : (
            <div className="grid grid-cols-4 border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
              {dates.slice(0, 4).map((d) => {
                const lbl = formatShortTabDate(d.date, todayIso);
                const active = selectedDate === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setSelectedDate(d.date)}
                    className={`py-2 px-1 text-center border-r last:border-r-0 border-slate-200 transition-colors cursor-pointer ${
                      active
                        ? 'bg-white text-[#167786] border-b-2 border-b-[#167786] font-bold'
                        : 'text-slate-600 hover:bg-white/60'
                    }`}
                  >
                    <div className="text-xs leading-tight whitespace-nowrap">{lbl.top}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{lbl.bottom}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Available Time Slots */}
          <div id="available-slots">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">উপলব্ধ সময় (ক্লিক করে বুক করুন)</span>
              <span className="text-[11px] font-semibold text-[#167786] font-mono-tabular">
                {toBnDigits(freeSlotCount)} টি স্লট খালি
              </span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-8 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                এই দিনে চেম্বার Schedule নেই
              </div>
            ) : (
              <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                {morningSlots.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 mb-1.5">সকাল / দুপুর</div>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
                      {morningSlots.map(renderSlotButton)}
                    </div>
                  </div>
                )}
                {eveningSlots.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 mb-1.5">বিকাল / সন্ধ্যা</div>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
                      {eveningSlots.map(renderSlotButton)}
                    </div>
                  </div>
                )}
              </div>
            )}
            <button
              type="button"
              disabled={!selectedSlot}
              onClick={() => openBookingModal(selectedSlot)}
              className="mt-4 w-full rounded-lg bg-[#167786] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#105b67] disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {selectedSlot ? `অ্যাপয়েন্টমেন্ট নিন — ${formatBnTime(selectedSlot)}`
                : 'অ্যাপয়েন্টমেন্ট নিতে আগে সময় নির্বাচন করুন'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {variant === 'hero' ? (
        <div         id="appointment-box"
        className="scroll-mt-24">
          {cardContent}
        </div>
      ) : (
        <section id="appointment-box" className="max-w-7xl mx-auto scroll-mt-24 px-4 py-8">
          {cardContent}
        </section>
      )}

      {/* Booking Popup Modal */}
      {showModal && selectedDoctor && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full shadow-xl overflow-hidden my-6">
            <div className="bg-[#167786] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">রোগীর অ্যাপয়েন্টমেন্ট ফর্ম</h3>
                <p className="text-xs text-teal-100 mt-0.5">
                  {selectedDoctor.nameBn} · {formatBnDate(selectedDate)} · {formatBnTime(selectedSlot)}
                </p>
                {activeSchedule && (
                  <p className="text-xs text-teal-100 mt-1">
                    চেম্বারের সময়সূচী: {formatBnTime(activeSchedule.startTime)} –{' '}
                    {formatBnTime(activeSchedule.endTime)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">রোগীর পূর্ণ নাম *</label>
                  <input
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="যেমন: মোঃ আব্দুল করিম"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">বয়স (বছর) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={125}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="যেমন: ৩৫"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">লিঙ্গ *</label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value as 'পুরুষ' | 'মহিলা' | 'অন্যান্য')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  >
                    <option value="পুরুষ">পুরুষ</option>
                    <option value="মহিলা">মহিলা</option>
                    <option value="অন্যান্য">অন্যান্য</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
                  <input
                    type="tel"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-tabular focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">জেলা *</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">উপজেলা *</label>
                  <input
                    type="text"
                    required
                    list="jamalpur-upazila-list"
                    value={upazila}
                    onChange={(e) => setUpazila(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                  <datalist id="jamalpur-upazila-list">
                    {JAMALPUR_UPAZILAS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ইউনিয়ন / পৌরসভা *</label>
                  <input
                    type="text"
                    required
                    value={unionName}
                    onChange={(e) => setUnionName(e.target.value)}
                    placeholder="ইউনিয়নের নাম লিখুন"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">গ্রাম / মহল্লা *</label>
                  <input
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="গ্রাম বা মহল্লার নাম"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    রেফার করেছেন (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    value={referredBy}
                    onChange={(e) => setReferredBy(e.target.value)}
                    placeholder="ডাক্তার বা ব্যক্তির নাম"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#167786] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] disabled:opacity-60 cursor-pointer"
                >
                  <span>{submitting ? 'সংরক্ষণ হচ্ছে...' : 'অ্যাপয়েন্টমেন্ট নিন'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Slip Modal */}
      {confirmedSlip && (
        <div
          className="print-slip fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="print-slip-panel bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between no-print">
              <div className="inline-flex items-center gap-2 text-emerald-700 font-bold text-base">
                <CheckCircle2 className="w-5 h-5" />
                <span>অ্যাপয়েন্টমেন্ট সফল হয়েছে!</span>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedSlip(null)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-slate-50">
              <div className="text-center border-b border-slate-200 pb-3">
                <h4 className="font-bold text-[#105b67] text-base">রিলায়েন্স স্পেশালাইজড হাসপাতাল</h4>
                <p className="text-xs text-slate-600">সরদারপাড়া, জামালপুর · ০৯৬৩৯৪৪৪৪১৪</p>
              </div>

              <div className="text-center py-2">
                <span className="text-xs text-slate-500 block">আপনার সিরিয়াল নম্বর</span>
                <span className="text-4xl font-bold text-[#167786] font-mono-tabular">
                  #{toBnDigits(confirmedSlip.appointment.serialNumber)}
                </span>
                <span className="block text-xs text-slate-500 font-mono-tabular mt-1">
                  কোড: {confirmedSlip.appointment.appointmentCode}
                </span>
              </div>

              <div className="text-sm space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">রোগী:</span>
                  <span className="font-semibold text-slate-900">
                    {confirmedSlip.appointment.patientName} ({toBnDigits(confirmedSlip.appointment.age)} বছর)
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">ডাক্তার:</span>
                  <span className="font-semibold text-slate-900">{confirmedSlip.doctor.nameBn}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">তারিখ:</span>
                  <span className="font-medium text-slate-800">
                    {formatBnDate(confirmedSlip.appointment.appointmentDate)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">সময়:</span>
                  <span className="font-medium text-slate-800">
                    {formatBnTime(confirmedSlip.appointment.timeSlot)}
                  </span>
                </div>
              </div>
            </div>

            {confirmedSlip && (
              <p className="text-xs leading-relaxed text-slate-600 no-print">
                PDF/স্লিপ Save as PDF করে WhatsApp chat-এ attachment হিসেবে পাঠান। WhatsApp-এ তথ্য পাঠানোর জন্য নিচের বাটন চাপুন।
              </p>
            )}

            <div className="flex items-center justify-end gap-2 no-print">
              {confirmedSlip && (
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    [
                      'আসসালামু আলাইকুম। আমার অ্যাপয়েন্টমেন্ট PDF/স্লিপ পাঠাব।',
                      `রোগীর নাম: ${confirmedSlip.appointment.patientName}`,
                      `অ্যাপয়েন্টমেন্ট কোড: ${confirmedSlip.appointment.appointmentCode}`,
                      `ডাক্তার: ${confirmedSlip.doctor.nameBn}`,
                      'PDF/স্লিপ Save as PDF করার পর এই chat-এ attachment হিসেবে পাঠাব।',
                    ].join('\n'),
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp এ পাঠান</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>PDF / স্লিপ ডাউনলোড করুন</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmedSlip(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
