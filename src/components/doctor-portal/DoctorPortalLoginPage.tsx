import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Search,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { setDoctorToken } from '../../lib/md-client.ts';
import { EmptyState, LoadingState } from '../md-admin/MdSharedUI.tsx';

export interface DirectoryDoctor {
  id: number;
  departmentId: number;
  departmentNameBn: string;
  nameBn: string;
  nameEn: string | null;
  qualificationBn: string;
  designationBn: string;
  specialtyBn: string;
  roomNo: string;
  photo: string;
  bmdcNumber: string;
  experienceYears: number;
}

interface DoctorPortalLoginPageProps {
  onSuccess: () => void;
  onBack: () => void;
}

export const DoctorPortalLoginPage: React.FC<DoctorPortalLoginPageProps> = ({ onSuccess, onBack }) => {
  const [doctors, setDoctors] = useState<DirectoryDoctor[]>([]);
  const [departments, setDepartments] = useState<Array<{ id: number; nameBn: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<number | 'all'>('all');

  const [selectedDoctor, setSelectedDoctor] = useState<DirectoryDoctor | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const loadDirectory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/doctor-portal/directory');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ডাক্তার তালিকা লোড করা যায়নি।');
      setDoctors(data.doctors || []);
      setDepartments(data.departments || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'সার্ভার ত্রুটি');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  useEffect(() => {
    if (!selectedDoctor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDoctor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDoctor]);

  const filteredDoctors = useMemo(() => {
    const term = search.trim().toLowerCase();
    return doctors.filter((doc) => {
      if (selectedDept !== 'all' && doc.departmentId !== selectedDept) return false;
      if (!term) return true;
      const hay = `${doc.nameBn} ${doc.nameEn || ''} ${doc.specialtyBn} ${doc.departmentNameBn} ${doc.roomNo}`.toLowerCase();
      return hay.includes(term);
    });
  }, [doctors, search, selectedDept]);

  const handleOpenDoctorModal = (doc: DirectoryDoctor) => {
    setSelectedDoctor(doc);
    setPassword('');
    setShowPassword(false);
    setLoginError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctor) return;
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch('/api/doctor-portal/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId: selectedDoctor.id, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'পাসওয়ার্ড সঠিক নয়।');
        return;
      }
      setDoctorToken(data.token);
      setSelectedDoctor(null);
      onSuccess();
    } catch {
      setLoginError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setLoginBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Clinical Hero Header */}
      <div className="bg-gradient-to-br from-[#0B2545] via-[#13315C] to-[#0f3d4c] text-white">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs sm:text-sm font-semibold text-teal-100 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>মূল ওয়েবসাইটে ফিরুন</span>
            </button>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Reliance Specialized Hospital · Doctor Clinical Portal</span>
            </div>
          </div>

          <div className="mt-6 max-w-3xl">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight">
              ডাক্তার পোর্টাল — আপনার প্রোফাইলে ক্লিক করে লগইন করুন
            </h1>
            <p className="mt-2 text-sm sm:text-base text-teal-100/90 leading-relaxed">
              নিচের তালিকা থেকে আপনার ছবি ও নামের ওপর ক্লিক করুন এবং ব্যক্তিগত পাসওয়ার্ড দিয়ে আপনার ক্লিনিক্যাল ড্যাশবোর্ড, রোগী, অ্যাপয়েন্টমেন্ট ও প্রেসক্রিপশন ওয়ার্কস্পেসে প্রবেশ করুন।
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="max-w-7xl mx-auto px-4 -mt-6">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ডাক্তারের নাম বা বিভাগ খুঁজুন..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 text-sm focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDept('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                selectedDept === 'all'
                  ? 'bg-[#0B2545] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              সকল বিভাগ ({doctors.length})
            </button>
            {departments.map((dept) => (
              <button
                key={dept.id}
                type="button"
                onClick={() => setSelectedDept(dept.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  selectedDept === dept.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {dept.nameBn}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Doctors Photo Grid */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {loading ? (
          <LoadingState label="বিশেষজ্ঞ ডাক্তারদের তালিকা লোড হচ্ছে..." />
        ) : error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-rose-800">{error}</p>
            <button
              type="button"
              onClick={loadDirectory}
              className="px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer"
            >
              আবার চেষ্টা করুন
            </button>
          </div>
        ) : filteredDoctors.length === 0 ? (
          <EmptyState title="কোনো ডাক্তার পাওয়া যায়নি" subtitle="অনুগ্রহ করে অন্য নাম বা বিভাগ দিয়ে খুঁজুন।" />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredDoctors.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => handleOpenDoctorModal(doc)}
                className="group text-left bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs hover:shadow-xl hover:border-teal-500/60 hover:-translate-y-0.5 transition-all duration-200 flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[4/4] w-full bg-slate-100 overflow-hidden">
                  <img
                    src={doc.photo}
                    alt={doc.nameBn}
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B2545]/90 via-[#0B2545]/40 to-transparent p-3.5 pt-10 flex items-end justify-between">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-500 text-white text-[11px] font-bold shadow-sm">
                      <Lock className="w-3 h-3" />
                      <span>প্যানেলে প্রবেশ</span>
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
                      <Building2 className="w-3 h-3" />
                      {doc.departmentNameBn || 'বিশেষজ্ঞ বিভাগ'}
                    </span>
                    <h2 className="text-base font-bold text-[#0B2545] mt-2 leading-snug group-hover:text-teal-700 transition-colors">
                      {doc.nameBn}
                    </h2>
                    {doc.nameEn && <p className="text-xs text-slate-500 font-medium">{doc.nameEn}</p>}
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{doc.qualificationBn}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700 truncate">
                      <Stethoscope className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">{doc.specialtyBn}</span>
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Password Prompt Modal when Doctor Photo is clicked */}
      {selectedDoctor && (
        <div
          className="fixed inset-0 z-50 bg-[#0B2545]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedDoctor(null);
          }}
        >
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="bg-[#0B2545] text-white p-5 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={selectedDoctor.photo}
                  alt={selectedDoctor.nameBn}
                  className="w-16 h-16 rounded-2xl object-cover object-top border-2 border-teal-400 shrink-0 bg-slate-800"
                />
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-400/30">
                    {selectedDoctor.bmdcNumber}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1 truncate">{selectedDoctor.nameBn}</h3>
                  <p className="text-xs text-teal-200 truncate">{selectedDoctor.designationBn}</p>
                  <p className="text-[11px] text-slate-300 truncate">{selectedDoctor.departmentNameBn}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDoctor(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="p-6 space-y-4">
              {loginError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  ডাক্তার পোর্টাল পাসওয়ার্ড দিন *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="আপনার পাসওয়ার্ড লিখুন"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-10 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label="Toggle password"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedDoctor(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={loginBusy}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold shadow-sm disabled:opacity-60 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-teal-300" />
                  <span>{loginBusy ? 'যাচাই হচ্ছে...' : 'প্যানেলে প্রবেশ করুন'}</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Role-Scoped Clinical Session</span>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
