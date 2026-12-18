import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  MessageCircle,
  Send,
  CheckCircle2,
  Stethoscope,
  Clock,
  ShieldPlus,
} from 'lucide-react';
import type { PublicHomeData } from '../types.ts';
import type { PublicPageKey } from './HospitalHeader.tsx';
import { AppointmentBookingSection } from './AppointmentBookingSection.tsx';
import { BN_WEEKDAYS, formatBnDate, formatBnTime, toBnDigits } from '../utils/format.ts';
import hospitalPhoto1 from '../assets/images/Hospital_photo1.jpg';
import hospitalPhoto2 from '../assets/images/Hospital_photo2.jpg';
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

interface PublicPagesProps {
  page: PublicPageKey;
  data: PublicHomeData;
}

export const PublicPages: React.FC<PublicPagesProps> = ({ page, data }) => {
  const [appointmentDoctorId, setAppointmentDoctorId] = useState<number | null>(null);
  const [deptFilter, setDeptFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hospitalPhotoIndex, setHospitalPhotoIndex] = useState(0);
  const [isHospitalPhotoPaused, setIsHospitalPhotoPaused] = useState(false);
  const hospitalPhotos = [
    { src: hospitalPhoto1, alt: 'রিলায়েন্স স্পেশালাইজড হাসপাতালের লোগো', label: 'রিলায়েন্স স্পেশালাইজড হাসপাতাল' },
    { src: hospitalPhoto2, alt: 'হাসপাতালের অভ্যন্তরীণ পরিবেশ', label: 'হাসপাতালের অভ্যন্তরীণ পরিবেশ' },
  ];

  useEffect(() => {
    if (page !== 'about' || isHospitalPhotoPaused) return;
    const timer = window.setInterval(() => {
      setHospitalPhotoIndex((index) => (index + 1) % hospitalPhotos.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [page, isHospitalPhotoPaused, hospitalPhotos.length]);

  // Contact form
  const [cName, setCName] = useState('');
  const [cMobile, setCMobile] = useState('');
  const [cSubject, setCSubject] = useState('');
  const [cMessage, setCMessage] = useState('');
  const [cStatus, setCStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [cError, setCError] = useState('');

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCStatus('sending');
    setCError('');
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cName, mobile: cMobile, subject: cSubject, message: cMessage }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCStatus('error');
        setCError(json.error || 'বার্তা পাঠানো যায়নি।');
        return;
      }
      setCStatus('sent');
      setCName('');
      setCMobile('');
      setCSubject('');
      setCMessage('');
    } catch {
      setCStatus('error');
      setCError('নেটওয়ার্ক ত্রুটি হয়েছে।');
    }
  };

  if (page === 'about') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-10">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">
              আমাদের সম্পর্কে — {data.settings?.hospitalNameBn || 'রিলায়েন্স স্পেশালাইজড হাসপাতাল'}
            </h1>
            <p className="text-slate-700 leading-relaxed">
              {data.settings?.aboutBn ||
                'জামালপুর জেলার সরদারপাড়ায় অবস্থিত রিলায়েন্স স্পেশালাইজড হাসপাতাল আধুনিক চিকিৎসা সেবা, দক্ষ চিকিৎসক এবং ২৪ ঘণ্টা জরুরি চিকিৎসা নিশ্চিত করে আসছে।'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2">
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#167786] font-mono-tabular">২৪/৭</div>
                <div className="text-xs text-slate-600 mt-1">জরুরি ও অ্যাম্বুলেন্স সেবা</div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#167786] font-mono-tabular">
                  {toBnDigits(data.doctors.length)}+
                </div>
                <div className="text-xs text-slate-600 mt-1">বিশেষজ্ঞ কনসালটেন্ট</div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-2xl font-bold text-[#167786] font-mono-tabular">
                  {toBnDigits(data.departments.length)}
                </div>
                <div className="text-xs text-slate-600 mt-1">বিশেষায়িত বিভাগ</div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div
              className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
              role="region"
              aria-roledescription="carousel"
              aria-label="হাসপাতালের ছবি"
              onMouseEnter={() => setIsHospitalPhotoPaused(true)}
              onMouseLeave={() => setIsHospitalPhotoPaused(false)}
            >
              {hospitalPhotos.map((photo, index) => (
                <img
                  key={photo.src}
                  src={photo.src}
                  alt={photo.alt}
                  aria-hidden={index !== hospitalPhotoIndex}
                  className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-700 ease-in-out motion-reduce:transition-none ${
                    index === hospitalPhotoIndex ? 'opacity-100' : 'pointer-events-none opacity-0'
                  }`}
                />
              ))}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/65 to-transparent px-3 pb-3 pt-10">
                <span className="text-sm font-semibold text-white">
                  {hospitalPhotos[hospitalPhotoIndex].label}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setHospitalPhotoIndex((index) => (index - 1 + hospitalPhotos.length) % hospitalPhotos.length)
                    }
                    aria-label="আগের হাসপাতালের ছবি"
                    className="rounded-full bg-white/90 p-1.5 text-[#105b67] hover:bg-white cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <div className="flex items-center gap-1">
                    {hospitalPhotos.map((photo, index) => (
                      <button
                        key={photo.src}
                        type="button"
                        onClick={() => setHospitalPhotoIndex(index)}
                        aria-label={`${photo.label} দেখুন`}
                        aria-current={index === hospitalPhotoIndex ? 'true' : undefined}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          index === hospitalPhotoIndex ? 'w-5 bg-white' : 'w-2 bg-white/60'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setHospitalPhotoIndex((index) => (index + 1) % hospitalPhotos.length)}
                    aria-label="পরের হাসপাতালের ছবি"
                    className="rounded-full bg-white/90 p-1.5 text-[#105b67] hover:bg-white cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">চেয়ারম্যান ও পরিচালকমণ্ডলীর বাণী</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {data.sliders.map((s) => {
              const isHeroBanner = s.imagePath.includes('/reliance-hero-');
              return (
                <div
                  key={s.id}
                  className={`bg-white border border-slate-200 rounded-xl ${
                    isHeroBanner ? 'overflow-hidden p-2' : 'p-6 flex gap-4 items-start'
                  }`}
                >
                  <img
                    src={s.imagePath}
                    alt={`${s.speakerNameBn} — ${s.speakerRoleBn}`}
                    referrerPolicy="no-referrer"
                    className={
                      isHeroBanner
                        ? 'w-full aspect-[16/9] rounded-lg object-contain bg-[#eaf5f7]'
                        : 'w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-100'
                    }
                  />
                  {!isHeroBanner && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#167786]">{s.subtitleBn}</div>
                      <p className="text-sm text-slate-700 leading-relaxed">“{s.messageBn}”</p>
                      <div className="text-xs text-slate-500">
                        <strong className="text-slate-900">{s.speakerNameBn}</strong> · {s.speakerRoleBn}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (page === 'departments') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">চিকিৎসা বিভাগসমূহ</h1>
          <p className="text-sm text-slate-600 mt-1">আমাদের প্রতিটি বিভাগে বিশেষজ্ঞ চিকিৎসক ও আধুনিক যন্ত্রপাতি রয়েছে</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.departments.map((dept) => {
            const deptDocs = data.doctors.filter((d) => d.departmentId === dept.id);
            return (
              <div key={dept.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-lg bg-[#167786] text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{dept.nameBn}</h2>
                    <span className="text-xs text-slate-500">{dept.nameEn}</span>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{dept.descriptionBn}</p>
                <div className="border-t border-slate-100 pt-3 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    বিভাগীয় ডাক্তারবৃন্দ ({toBnDigits(deptDocs.length)} জন):
                  </div>
                  {deptDocs.map((doc) => (
                    <div key={doc.id} className="text-xs text-slate-600">
                      <span>{doc.nameBn}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (page === 'doctors') {
    const list = data.doctors.filter((d) => {
      const matchDept = deptFilter === 'all' || d.departmentId === deptFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchQ =
        !q ||
        d.nameBn.toLowerCase().includes(q) ||
        d.departmentNameBn.toLowerCase().includes(q) ||
        d.specialtyBn.toLowerCase().includes(q);
      return matchDept && matchQ;
    });

    return (
      <div className="space-y-8 py-8">
        <div className="max-w-7xl mx-auto px-4 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">ডাক্তার ও সাপ্তাহিক সময়সূচী</h1>
              <p className="text-sm text-slate-600 mt-1">চেম্বারের সময় দেখে সরাসরি অনলাইন সিরিয়াল বুক করুন</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ডাক্তার বা রোগের নাম খুঁজুন..."
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#167786] focus:outline-none"
              />
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#167786] focus:outline-none"
              >
                <option value="all">সকল বিভাগ</option>
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameBn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {list.map((doc) => (
              <div key={doc.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex gap-4">
                  <img
                    src={doc.photo}
                    alt={doc.nameBn}
                    referrerPolicy="no-referrer"
                    className="w-24 h-32 rounded-xl object-contain bg-[#eaf5f7] shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#167786]">{doc.departmentNameBn}</div>
                    <h2 className="text-lg font-bold text-slate-900">{doc.nameBn}</h2>
                    <p className="text-xs text-slate-500">{doc.designationBn}</p>
                    <p className="text-xs text-slate-600">{doc.qualificationBn}</p>
                    <p className="text-xs text-slate-600">{doc.specialtyBn}</p>
                    {doc.bioBn && <p className="text-xs leading-relaxed text-slate-600">{doc.bioBn}</p>}
                  </div>
                </div>

                <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#167786]" />
                    <span>সাপ্তাহিক সময়সূচী:</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-slate-600">
                    {doc.schedules.map((s) => (
                      <div key={s.id} className="flex justify-between bg-white px-2.5 py-1 rounded border border-slate-200">
                        <span>{BN_WEEKDAYS[s.dayOfWeek]}</span>
                        <span className="font-mono-tabular">
                          {formatBnTime(s.startTime)} - {formatBnTime(s.endTime)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAppointmentDoctorId(doc.id);
                    window.setTimeout(() => {
                      document.getElementById('appointment-box')?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start',
                      });
                    }, 0);
                  }}
                  className="w-full py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] cursor-pointer"
                >
                  অ্যাপয়েন্টমেন্ট নিন
                </button>
              </div>
            ))}
          </div>
        </div>

        <AppointmentBookingSection
          doctors={data.doctors}
          preselectedDoctorId={appointmentDoctorId}
          whatsappNumber={data.settings?.whatsapp?.trim() || '01335247761'}
        />
      </div>
    );
  }

  if (page === 'services') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">হাসপাতালের সেবাসমূহ</h1>
          <p className="text-sm text-slate-600 mt-1">আধুনিক ডায়াগনস্টিক, সার্জারি ও ২৪ ঘণ্টা জরুরি চিকিৎসা</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.services.map((srv) => (
            <div key={srv.id} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-lg bg-[#eaf5f7] text-[#167786] flex items-center justify-center">
                  <ShieldPlus className="w-5 h-5" />
                </div>
                <span className="text-xs text-slate-500">{srv.categoryBn}</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{srv.titleBn}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{srv.descriptionBn}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (page === 'campaigns') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">স্বাস্থ্য ক্যাম্পেইন ও ফ্রি মেডিকেল ক্যাম্প</h1>
          <p className="text-sm text-slate-600 mt-1">সামাজিক দায়বদ্ধতার অংশ হিসেবে আমাদের নিয়মিত স্বাস্থ্য কর্মসূচি</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {data.campaigns.map((camp) => (
            <div key={camp.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <img
                src={camp.imagePath}
                alt={camp.titleBn}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover bg-slate-100"
              />
              <div className="p-6 space-y-2.5">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#167786] font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatBnDate(camp.campaignDate)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {camp.locationBn}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900">{camp.titleBn}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{camp.descriptionBn}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (page === 'gallery') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">ফটো গ্যালারি</h1>
          <p className="text-sm text-slate-600 mt-1">হাসপাতালের পরিবেশ, আধুনিক ল্যাব ও সেবার স্থিরচিত্র</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.gallery.map((item) => (
            <div key={item.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <img
                src={item.imagePath}
                alt={item.titleBn}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover bg-slate-100"
              />
              <div className="p-4">
                <div className="text-xs text-[#167786] font-medium">{item.categoryBn}</div>
                <h2 className="text-sm font-bold text-slate-900 mt-0.5">{item.titleBn}</h2>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (page === 'health-info') {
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

    return (
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="mb-7">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">স্বাস্থ্য তথ্য</h1>
          <p className="mt-1 text-sm text-slate-600">রোগ প্রতিরোধ ও সুস্থ থাকার জন্য স্বাস্থ্য সচেতনতা বিষয়ক তথ্য</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {healthInfoPhotos.map((photo) => (
            <article key={photo.title} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <img src={photo.image} alt={photo.title} className="h-96 w-full object-cover object-center bg-slate-50" />
              <h2 className="border-t border-slate-200 px-4 py-3 text-center text-base font-bold text-[#105b67]">
                {photo.title}
              </h2>
            </article>
          ))}
        </div>
      </section>
    );
  }

  // Contact Page
  return (
    <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#105b67]">যোগাযোগ করুন</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          যেকোনো তথ্য, অ্যাপয়েন্টমেন্ট সহায়তা, অ্যাম্বুলেন্স বা পরামর্শের জন্য সরাসরি কল করুন অথবা বার্তা পাঠান।
        </p>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#167786] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-900">ঠিকানা</div>
              <div className="text-slate-600">{data.settings?.addressBn || 'সরদারপাড়া, জামালপুর, বাংলাদেশ'}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#167786] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-900">হটলাইন নম্বর</div>
              <div className="text-slate-600 font-mono-tabular">{data.settings?.phone || '09639444414'}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MessageCircle className="w-5 h-5 text-[#167786] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-900">WhatsApp</div>
              <div className="text-slate-600 font-mono-tabular">{data.settings?.whatsapp || '01335247761'}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Stethoscope className="w-5 h-5 text-[#167786] shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-slate-900">জরুরি বিভাগ</div>
              <div className="text-slate-600">২৪ ঘণ্টা খোলা (প্রতিদিন)</div>
            </div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-slate-900 mb-4">অনলাইন বার্তা পাঠান</h2>
        {cStatus === 'sent' && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>আপনার বার্তা সফলভাবে পাঠানো হয়েছে। শীঘ্রই আমাদের প্রতিনিধি যোগাযোগ করবেন।</span>
          </div>
        )}
        {cStatus === 'error' && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {cError}
          </div>
        )}
        <form onSubmit={handleContactSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">আপনার নাম *</label>
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#167786] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর *</label>
              <input
                type="tel"
                required
                value={cMobile}
                onChange={(e) => setCMobile(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono-tabular focus:border-[#167786] focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">বিষয় *</label>
            <input
              type="text"
              required
              value={cSubject}
              onChange={(e) => setCSubject(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#167786] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">বিস্তারিত বার্তা *</label>
            <textarea
              rows={4}
              required
              value={cMessage}
              onChange={(e) => setCMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#167786] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={cStatus === 'sending'}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{cStatus === 'sending' ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
