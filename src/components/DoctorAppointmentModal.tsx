import React, { useEffect } from 'react';
import { Clock, X } from 'lucide-react';
import type { DoctorItem } from '../types.ts';
import { BN_WEEKDAYS, formatBnTime } from '../utils/format.ts';

interface DoctorAppointmentModalProps {
  doctor: DoctorItem;
  onClose: () => void;
  onBook: () => void;
}

export const DoctorAppointmentModal: React.FC<DoctorAppointmentModalProps> = ({
  doctor,
  onClose,
  onBook,
}) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="doctor-appointment-dialog-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-[#f7fbfc] p-4 sm:p-6">
          <div>
            <p className="text-sm font-semibold text-[#167786]">{doctor.departmentNameBn}</p>
            <h2 id="doctor-appointment-dialog-title" className="mt-1 text-xl font-bold text-[#105b67]">
              {doctor.nameBn}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4 overflow-y-auto p-4 sm:p-6">
          <div className="flex items-start gap-4">
            <img
              src={doctor.photo}
              alt={doctor.nameBn}
              referrerPolicy="no-referrer"
              className="h-36 w-28 shrink-0 rounded-xl bg-[#eaf5f7] object-contain"
            />
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-800">{doctor.designationBn}</p>
              <p className="text-sm leading-relaxed text-slate-600">{doctor.qualificationBn}</p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-sm font-bold text-slate-800">বিশেষত্ব ও চিকিৎসার ক্ষেত্র</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">{doctor.specialtyBn}</p>
            {doctor.bioBn && <p className="mt-2 text-sm leading-relaxed text-slate-600">{doctor.bioBn}</p>}
          </section>

          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Clock className="h-4 w-4 text-[#167786]" />
              চেম্বারের সময়সূচী
            </h3>
            {doctor.schedules.length > 0 ? (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {doctor.schedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"
                  >
                    <span>{BN_WEEKDAYS[schedule.dayOfWeek]}</span>
                    <span className="whitespace-nowrap">
                      {formatBnTime(schedule.startTime)} – {formatBnTime(schedule.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-600">ওয়েবসাইটে নির্দিষ্ট সময়সূচী উল্লেখ নেই।</p>
            )}
          </section>

          <button
            type="button"
            onClick={onBook}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#167786] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#105b67]"
          >
            অ্যাপয়েন্টমেন্ট নিন
          </button>
        </div>
      </section>
    </div>
  );
};
