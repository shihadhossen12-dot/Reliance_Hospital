import React, { useEffect, useState } from 'react';
import {
  Ambulance,
  Stethoscope,
  Microscope,
  HeartHandshake,
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  Building2,
  ArrowRight,
  Tv,
  ChevronDown,
  X,
} from 'lucide-react';
import type { PublicHomeData } from '../types.ts';
import type { PublicPageKey } from './HospitalHeader.tsx';
import { AppointmentBookingSection } from './AppointmentBookingSection.tsx';
import { DoctorAppointmentModal } from './DoctorAppointmentModal.tsx';
import { BN_WEEKDAYS, formatBnDate, toBnDigits } from '../utils/format.ts';
import antibioticPhoto from '../assets/images/antibiotic.jpg';
import nutritionPhoto from '../assets/images/nutrition.jpg';
import measlesPhoto from '../assets/images/measles.jpg';
import childNutritionPhoto from '../assets/images/01-child-nutrition.png';
import denguePhoto from '../assets/images/02-dengue-prevention.png';
import diabetesPhoto from '../assets/images/03-diabetes-control.png';
import bloodPressurePhoto from '../assets/images/04-blood-pressure.png';
import handWashPhoto from '../assets/images/05-hand-wash.png';
import antibioticAwarenessPhoto from '../assets/images/06-antibiotic-awareness.png';
import vaccinationPhoto from '../assets/images/07-vaccination.png';
import kidneyPhoto from '../assets/images/08-kidney-health.png';
import pregnancyPhoto from '../assets/images/09-pregnancy-care.png';
import mentalWellnessPhoto from '../assets/images/10-mental-wellness.png';

interface HomePageProps {
  data: PublicHomeData;
  onNavigate: (page: PublicPageKey) => void;
}

const FEATURE_CARDS = [
  {
    title: 'জরুরি বিভাগ',
    desc: '২৪ ঘণ্টা জরুরি সেবা ও তাৎক্ষণিক ট্রমা কেয়ার।',
    icon: Ambulance,
  },
  {
    title: 'বিশেষজ্ঞ ডাক্তার',
    desc: 'অভিজ্ঞ চিকিৎসক দল ও নিয়মিত কনসালটেশন।',
    icon: Stethoscope,
  },
  {
    title: 'আধুনিক ডায়াগনস্টিক',
    desc: 'নির্ভুল রিপোর্ট, দ্রুত ও নির্ভুল রোগ নির্ণয়।',
    icon: Microscope,
  },
  {
    title: 'রোগী সেবা',
    desc: 'আপনার স্বাস্থ্য, আমাদের সর্বোচ্চ অগ্রাধিকার।',
    icon: HeartHandshake,
  },
];

export const HomePage: React.FC<HomePageProps> = ({ data, onNavigate }) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedDeptId, setSelectedDeptId] = useState<number | 'all'>('all');
  const [expandedDeptId, setExpandedDeptId] = useState<number | null>(null);
  const [appointmentDoctorId, setAppointmentDoctorId] = useState<number | null>(null);
  const sliders = data.sliders;
  const appointmentDoctor = data.doctors.find((doctor) => doctor.id === appointmentDoctorId) ?? null;
  const healthInfoPhotos = [
    { title: 'অ্যান্টিবায়োটিক সচেতনতা', image: antibioticPhoto },
    { title: 'পুষ্টি ও সুস্থ খাদ্য', image: nutritionPhoto },
    { title: 'হাম প্রতিরোধ ও সচেতনতা', image: measlesPhoto },
    { title: 'শিশু পুষ্টি', image: childNutritionPhoto },
    { title: 'ডেঙ্গু প্রতিরোধ', image: denguePhoto },
    { title: 'ডায়াবেটিস নিয়ন্ত্রণ', image: diabetesPhoto },
    { title: 'রক্তচাপ নিয়ন্ত্রণ', image: bloodPressurePhoto },
    { title: 'হাত ধোয়ার নিয়ম', image: handWashPhoto },
    { title: 'অ্যান্টিবায়োটিক নিরাপদ ব্যবহার', image: antibioticAwarenessPhoto },
    { title: 'টিকা ও প্রতিরোধ', image: vaccinationPhoto },
    { title: 'কিডনি স্বাস্থ্য', image: kidneyPhoto },
    { title: 'গর্ভকালীন যত্ন', image: pregnancyPhoto },
    { title: 'মানসিক সুস্থতা', image: mentalWellnessPhoto },
  ];
  const visibleHealthInfoPhotos = healthInfoPhotos.slice(0, 3);

  // Advance every 5 seconds, pausing while the carousel is hovered.
  useEffect(() => {
    if (sliders.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % sliders.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [sliders.length, isPaused]);

  useEffect(() => {
    if (expandedDeptId === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedDeptId(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedDeptId]);

  const handleBookDoctor = (docId: number) => {
    setExpandedDeptId(null);
    setAppointmentDoctorId(docId);
  };

  const filteredDoctors =
    selectedDeptId === 'all'
      ? data.doctors
      : data.doctors.filter((d) => d.departmentId === selectedDeptId);

  return (
    <div className="space-y-4">
      {/* Top Quick Action Buttons */}
      <section className="max-w-7xl mx-auto px-4 pt-5">
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('doctors')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#167786] hover:bg-[#105b67] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>ডাক্তার বেছে অ্যাপয়েন্টমেন্ট নিন</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('queue')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Tv className="w-4 h-4" />
            <span>লাইভ সিরিয়াল / TV Queue</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('doctors')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#105b67] hover:bg-[#0c4650] text-white text-sm font-semibold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
          >
            <Stethoscope className="w-4 h-4" />
            <span>ডাক্তার ও সময়সূচী</span>
          </button>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 pt-3 pb-4">
        <div
          className={`homepage-home-layout ${
            sliders.length > 0 ? '' : 'homepage-home-layout-no-leadership'
          }`}
        >
          {sliders.length > 0 && (
            <div id="leadership-messages" className="homepage-leadership min-w-0 scroll-mt-24">
              <div
                className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-[#167786]/20 bg-[#eaf5f7] shadow-sm"
                role="region"
                aria-roledescription="carousel"
                aria-label="ব্যবস্থাপনা পরিচালক, পরিচালক ও চেয়ারম্যানের বার্তা"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                {sliders.map((slide, idx) => {
                  const isActive = idx === slideIdx;
                  const isHeroBanner = slide.imagePath.includes('/reliance-hero-');
                  return (
                    <div
                      key={slide.id}
                      aria-hidden={!isActive}
                      className={`absolute inset-0 transition-opacity duration-500 ease-in-out motion-reduce:transition-none ${
                        isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
                      }`}
                    >
                      {isHeroBanner ? (
                        <img
                          src={slide.imagePath}
                          alt={`${slide.speakerNameBn} — ${slide.speakerRoleBn}`}
                          referrerPolicy="no-referrer"
                          className={`homepage-leadership-image h-full w-full object-contain ${
                            isActive ? 'homepage-leadership-image-active' : ''
                          }`}
                        />
                      ) : (
                        <div className="grid h-full grid-cols-1 items-center gap-4 bg-gradient-to-br from-[#e7f7f9] via-[#f4fbfc] to-white p-4 sm:p-8 md:grid-cols-12">
                          <div className="flex h-full items-center justify-center md:col-span-4">
                            <img
                              src={slide.imagePath}
                              alt={slide.speakerNameBn}
                              referrerPolicy="no-referrer"
                              className={`homepage-leadership-image max-h-full max-w-full rounded-xl object-contain ${
                                isActive ? 'homepage-leadership-image-active' : ''
                              }`}
                            />
                          </div>
                          <div className="space-y-3 md:col-span-8">
                            <div className="text-sm font-bold text-[#105b67]">{slide.subtitleBn}</div>
                            {slide.titleBn && slide.titleBn !== slide.subtitleBn && (
                              <h2 className="text-lg font-bold text-slate-900">{slide.titleBn}</h2>
                            )}
                            <p className="text-sm leading-relaxed text-slate-700">{slide.messageBn}</p>
                            <div className="text-right">
                              <div className="font-bold text-[#105b67]">{slide.speakerNameBn}</div>
                              <div className="text-xs text-slate-600">{slide.speakerRoleBn}</div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {sliders.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((p) => (p - 1 + sliders.length) % sliders.length)}
                      aria-label="পূর্বের বার্তা"
                      className="absolute left-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#105b67] shadow hover:bg-white cursor-pointer"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlideIdx((p) => (p + 1) % sliders.length)}
                      aria-label="পরের বার্তা"
                      className="absolute right-3 top-1/2 z-20 -translate-y-1/2 rounded-full bg-white/90 p-2 text-[#105b67] shadow hover:bg-white cursor-pointer"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                    <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-2 shadow">
                      {sliders.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`${slide.speakerNameBn} এর বার্তা দেখুন`}
                          aria-current={idx === slideIdx ? 'true' : undefined}
                          className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                            idx === slideIdx ? 'w-6 bg-[#167786]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          <div className="homepage-appointment min-w-0 self-start">
            <AppointmentBookingSection
              doctors={data.doctors}
              preselectedDoctorId={appointmentDoctorId}
              whatsappNumber={data.settings?.whatsapp?.trim() || '01335247761'}
              variant="hero"
            />
          </div>

          <section className="homepage-features min-w-0">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {FEATURE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3 hover:border-[#167786]/50 transition-colors"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#eaf5f7] text-[#167786] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">{card.title}</h2>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{card.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {data.doctors.length > 0 && (
            <section className="homepage-doctors min-w-0 rounded-xl border border-[#167786]/15 bg-white p-3 sm:p-4">
              <header className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg">আমাদের বিশেষজ্ঞ চিকিৎসকবৃন্দ</h2>
                  <p className="hidden text-xs text-slate-600 sm:block">পছন্দের ডাক্তার নির্বাচন করে অ্যাপয়েন্টমেন্ট নিন</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('doctors')}
                  className="shrink-0 rounded-full bg-[#eaf5f7] px-3 py-1.5 text-xs font-semibold text-[#167786] hover:bg-[#d9eff2]"
                >
                  সব ডাক্তার →
                </button>
              </header>

              <div
                className="doctor-marquee"
                role="region"
                aria-roledescription="carousel"
                aria-label="চিকিৎসকদের চলমান তালিকা"
              >
                <div className="doctor-marquee-track">
                  {[false, true].map((isDuplicate) => (
                    <div
                      key={isDuplicate ? 'duplicate-doctors' : 'doctors'}
                      aria-hidden={isDuplicate}
                      className={`doctor-marquee-group flex shrink-0 gap-3 pr-3 ${
                        isDuplicate ? 'doctor-marquee-duplicate' : ''
                      }`}
                    >
                      {data.doctors.map((doc) => (
                        <article
                          key={`${isDuplicate ? 'duplicate-' : ''}${doc.id}`}
                          role="button"
                          tabIndex={isDuplicate ? -1 : 0}
                          aria-label={`${doc.nameBn} — বিস্তারিত ও সময়সূচী দেখুন`}
                          onClick={() => handleBookDoctor(doc.id)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              handleBookDoctor(doc.id);
                            }
                          }}
                          className="group flex h-60 w-32 shrink-0 cursor-pointer flex-col items-center rounded-xl border border-slate-200 bg-white p-2 text-center shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#167786]/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#167786]"
                        >
                          <img
                            src={doc.photo}
                            alt={isDuplicate ? '' : doc.nameBn}
                            aria-hidden={isDuplicate}
                            referrerPolicy="no-referrer"
                            className="h-[120px] w-[96px] shrink-0 rounded-lg bg-[#eaf5f7] object-contain transition-transform duration-200 group-hover:scale-[1.04]"
                          />
                          <div className="mt-1 w-full truncate text-[10px] font-semibold text-[#167786]">
                            {doc.departmentNameBn}
                          </div>
                          <h3 className="line-clamp-2 w-full text-xs font-bold leading-tight text-slate-900">
                            {doc.nameBn}
                          </h3>
                          <p className="mt-1 line-clamp-2 flex-1 text-[10px] leading-tight text-slate-500">
                            {doc.specialtyBn}
                          </p>
                          <span className="mt-1 whitespace-nowrap text-[10px] font-semibold text-[#167786] group-hover:text-[#105b67] group-hover:underline">
                            অ্যাপয়েন্টমেন্ট
                          </span>
                        </article>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </section>

      {/* 4. Doctor Cards */}
      <section className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">ডাক্তার ও চেম্বার তালিকা</h2>
            <p className="text-sm text-slate-600 mt-0.5">বিভাগ অনুযায়ী ডাক্তার ফিল্টার করুন</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedDeptId('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedDeptId === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              সকল বিভাগ
            </button>
            {data.departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDeptId(dept.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDeptId === dept.id
                    ? 'bg-white text-[#167786] shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dept.nameBn}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDoctors.map((doc) => {
            const daysText = doc.schedules
              .map((s) => BN_WEEKDAYS[s.dayOfWeek]?.slice(0, 4))
              .filter(Boolean)
              .join(' · ');
            return (
              <div
                key={doc.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5 space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-24 h-32 rounded-xl overflow-hidden bg-[#eaf5f7] shrink-0">
                      <img
                        src={doc.photo}
                        alt={doc.nameBn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#167786]">{doc.departmentNameBn}</div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5">{doc.nameBn}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">{doc.qualificationBn}</p>
                      <p className="text-xs text-slate-500 mt-1">{doc.designationBn}</p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">{doc.specialtyBn}</p>
                  {doc.bioBn && (
                    <p className="text-xs text-slate-600 leading-relaxed">{doc.bioBn}</p>
                  )}

                  {daysText && (
                    <div className="text-xs text-slate-500 pt-2 border-t border-slate-100 truncate">
                      রোগী দেখার দিন: {daysText}
                    </div>
                  )}
                </div>

                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => handleBookDoctor(doc.id)}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#167786] hover:bg-[#105b67] text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    অ্যাপয়েন্টমেন্ট নিন
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Department Cards */}
      <section className="bg-white border-y border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">চিকিৎসা বিভাগসমূহ</h2>
              <p className="text-sm text-slate-600 mt-0.5">সকল বিশেষায়িত বিভাগে আধুনিক চিকিৎসা ব্যবস্থা</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#167786] hover:text-[#105b67] whitespace-nowrap cursor-pointer"
            >
              <span>সব বিভাগ দেখুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {data.departments.map((dept) => {
              const docCount = data.doctors.filter((d) => d.departmentId === dept.id).length;
              const isExpanded = expandedDeptId === dept.id;
              return (
                <button
                  key={dept.id}
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedDeptId(isExpanded ? null : dept.id)}
                  className={`w-full text-left bg-slate-50 border rounded-xl p-5 flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                    isExpanded
                      ? 'border-[#167786] ring-2 ring-[#167786]/15'
                      : 'border-slate-200 hover:border-[#167786]/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-lg bg-[#167786] text-white flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 font-mono-tabular">
                        {toBnDigits(docCount)} জন বিশেষজ্ঞ
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#167786] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{dept.nameBn}</h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">{dept.descriptionBn}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {expandedDeptId !== null && (() => {
            const department = data.departments.find((dept) => dept.id === expandedDeptId);
            const departmentDoctors = data.doctors.filter((doctor) => doctor.departmentId === expandedDeptId);
            if (!department) return null;

            return (
              <div
                className="department-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-6"
                role="presentation"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setExpandedDeptId(null);
                }}
              >
                <section
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="department-doctor-dialog-title"
                  className="department-modal-panel flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
                >
                  <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-[#f7fbfc] p-4 sm:p-6">
                    <div>
                      <h3 id="department-doctor-dialog-title" className="text-lg font-bold text-[#105b67] sm:text-xl">
                        {department.nameBn}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {toBnDigits(departmentDoctors.length)} জন বিশেষজ্ঞ ডাক্তার
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedDeptId(null)}
                      aria-label="বন্ধ করুন"
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </header>

                  <div className="space-y-3 overflow-y-auto p-3 sm:p-5">
                    {departmentDoctors.length === 0 ? (
                      <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
                        এই বিভাগে বর্তমানে কোনো ডাক্তার তালিকাভুক্ত নেই।
                      </p>
                    ) : (
                      departmentDoctors.map((doctor) => (
                        <article
                          key={doctor.id}
                          className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:gap-4 sm:p-4"
                        >
                          <img
                            src={doctor.photo}
                            alt={doctor.nameBn}
                            referrerPolicy="no-referrer"
                            className="h-28 w-24 shrink-0 self-center rounded-lg bg-[#eaf5f7] object-contain sm:self-auto"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <h4 className="font-bold text-slate-900">{doctor.nameBn}</h4>
                            <p className="text-sm text-[#167786]">{doctor.designationBn}</p>
                            <p className="text-xs leading-relaxed text-slate-600">{doctor.qualificationBn}</p>
                            {doctor.bioBn && (
                              <p className="text-xs leading-relaxed text-slate-600">{doctor.bioBn}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBookDoctor(doctor.id)}
                            className="shrink-0 rounded-lg bg-[#167786] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#105b67] cursor-pointer"
                          >
                            অ্যাপয়েন্টমেন্ট
                          </button>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              </div>
            );
          })()}
        </div>
      </section>

      {/* 6. Health Tips */}
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">স্বাস্থ্য পরামর্শ ও সচেতনতা</h2>
            <p className="text-sm text-slate-600 mt-0.5">আমাদের বিশেষজ্ঞ ডাক্তারদের নিয়মিত স্বাস্থ্য টিপস</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('health-info')}
            className="shrink-0 rounded-lg bg-[#167786] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#105b67] cursor-pointer"
          >
            আরও দেখুন
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {visibleHealthInfoPhotos.map((photo) => (
            <article
              key={photo.title}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
            >
              <img
                src={photo.image}
                alt={photo.title}
                className="h-96 w-full object-cover object-center bg-slate-50"
              />
              <h3 className="border-t border-slate-200 px-4 py-3 text-center text-base font-bold text-[#105b67]">
                {photo.title}
              </h3>
            </article>
          ))}
        </div>
      </section>

      {/* 7. Patient Reviews (Managed dynamically from MD Admin Panel) */}
      {data.reviews && data.reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 pb-8">
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">রোগীদের মতামত ও অভিজ্ঞতা</h2>
            <p className="text-sm text-slate-600 mt-0.5">আমাদের সেবায় সন্তুষ্ট রোগীদের বাস্তব অভিজ্ঞতা</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {data.reviews.slice(0, 6).map((rev) => (
              <article key={rev.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#167786]">{rev.treatmentDept}</span>
                  <span className="text-xs text-amber-500">{'★'.repeat(rev.rating)}</span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">“{rev.reviewText}”</p>
                <div className="text-xs font-bold text-slate-900 pt-2 border-t border-slate-100">
                  — {rev.patientName}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {appointmentDoctor && (
        <DoctorAppointmentModal
          doctor={appointmentDoctor}
          onClose={() => setAppointmentDoctorId(null)}
          onBook={() => {
            setAppointmentDoctorId(null);
            document.getElementById('appointment-box')?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          }}
        />
      )}
    </div>
  );
};
