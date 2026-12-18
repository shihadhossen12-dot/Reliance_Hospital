import React, { useState } from 'react';
import {
  ShieldCheck,
  Stethoscope,
  ClipboardCheck,
  Monitor,
  LogIn,
  AlertCircle,
  UserCheck,
  ArrowRight,
  Lock,
} from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { PublicPageKey } from './HospitalHeader.tsx';

interface LoginScreenProps {
  onNavigate: (page: PublicPageKey) => void;
  onSuccess: () => void;
  onCancel: () => void;
}

const DEDICATED_PORTALS: Array<{
  page: PublicPageKey;
  title: string;
  subtitle: string;
  desc: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  {
    page: 'doctor-portal',
    title: 'ডাক্তার পোর্টাল',
    subtitle: 'Doctor Clinical Portal',
    desc: 'সব ডাক্তারের ছবি থেকে নিজের প্রোফাইল বেছে পাসওয়ার্ড দিয়ে রোগী, কনসালটেশন ও প্রেসক্রিপশন প্যানেলে প্রবেশ করুন।',
    badge: 'Photo + Password',
    icon: Stethoscope,
    accent: 'border-teal-200 bg-teal-50/50 hover:border-teal-500 hover:bg-teal-50',
  },
  {
    page: 'md-admin',
    title: 'MD অ্যাডমিন প্যানেল',
    subtitle: 'Managing Director Suite',
    desc: 'ম্যানেজিং ডিরেক্টর, HR, অ্যাকাউন্টস ও হাসপাতাল অপারেশনস নিয়ন্ত্রণের জন্য সুরক্ষিত এক্সিকিউটিভ ড্যাশবোর্ড।',
    badge: 'Admin + 2FA',
    icon: ShieldCheck,
    accent: 'border-[#0B2545]/20 bg-[#0B2545]/[0.03] hover:border-[#0B2545] hover:bg-[#0B2545]/[0.06]',
  },
  {
    page: 'staff-portal',
    title: 'স্টাফ পোর্টাল',
    subtitle: 'Staff Self-Service',
    desc: 'কর্মচারীদের দৈনিক উপস্থিতি চেক-ইন/চেক-আউট, ছুটির আবেদন ও মাসিক বেতন স্লিপ দেখার পোর্টাল।',
    badge: 'Staff ID + Pass',
    icon: UserCheck,
    accent: 'border-slate-200 bg-slate-50/80 hover:border-[#167786] hover:bg-[#eaf5f7]/60',
  },
];

const GOOGLE_ROLE_CARDS = [
  {
    title: 'চেয়ারম্যান প্যানেল',
    desc: 'সকল রিপোর্ট, ডাক্তার, সময়সূচী, নোটিশ ও ব্যবহারকারী নিয়ন্ত্রণ',
    icon: ShieldCheck,
  },
  {
    title: 'স্টাফ উপস্থিতি (Attendance)',
    desc: 'কর্মচারীদের ইন/আউট সময় এন্ট্রি ও মাসিক হাজিরা রিপোর্ট',
    icon: ClipboardCheck,
  },
  {
    title: 'রিসেপশন ডেস্ক',
    desc: 'নতুন সিরিয়াল যোগ, তথ্য সম্পাদনা, বাতিল ও সিরিয়াল স্লিপ প্রিন্ট',
    icon: Monitor,
  },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({ onNavigate, onSuccess, onCancel }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'সাইন-ইন সম্পন্ন হয়নি।';
      setError(msg.includes('popup-closed') ? 'লগইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।' : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 sm:py-12">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-[#0B2545] to-[#167786] text-white px-6 py-6 sm:px-8">
          <h1 className="text-2xl font-bold">হাসপাতাল ম্যানেজমেন্ট লগইন</h1>
          <p className="text-sm text-teal-100 mt-1">
            রোল-ভিত্তিক সুরক্ষিত প্রবেশাধিকার — রিলায়েন্স স্পেশালাইজড হাসপাতাল, জামালপুর
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-7">
          {/* Dedicated Portals (Doctor Portal, MD Admin, Staff Portal) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B2545] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#167786]" />
                <span>পোর্টাল নির্বাচন করে প্রবেশ করুন</span>
              </h2>
              <span className="text-[11px] text-slate-500">প্রতিটি পোর্টালের নিজস্ব সুরক্ষিত লগইন</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {DEDICATED_PORTALS.map((portal) => {
                const Icon = portal.icon;
                return (
                  <button
                    key={portal.page}
                    type="button"
                    onClick={() => onNavigate(portal.page)}
                    className={`group text-left border rounded-2xl p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer shadow-xs hover:shadow-md ${portal.accent}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 text-[#0B2545] flex items-center justify-center shrink-0 shadow-2xs group-hover:bg-[#0B2545] group-hover:text-teal-300 transition-colors">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                          {portal.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-[#0B2545]">{portal.title}</h3>
                        <p className="text-[11px] font-semibold text-[#167786]">{portal.subtitle}</p>
                        <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{portal.desc}</p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-[#0B2545] group-hover:text-[#167786]">
                      <span>প্রবেশ করুন</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Google Auth Roles (Chairman, Attendance, Reception) */}
          <div className="border-t border-slate-200 pt-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              চেয়ারম্যান, রিসেপশন ও উপস্থিতি ডেস্ক (গুগল অ্যাকাউন্ট লগইন)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {GOOGLE_ROLE_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.title}
                    className="border border-slate-200 rounded-xl p-4 flex gap-3 items-start bg-slate-50"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[#eaf5f7] text-[#167786] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{card.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-slate-500 max-w-md">
                নিরাপদ গুগল অ্যাকাউন্ট যাচাইয়ের মাধ্যমে চেয়ারম্যান, রিসেপশন ও উপস্থিতি ডেস্ক ড্যাশবোর্ড স্বয়ংক্রিয়ভাবে চালু হবে।
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  ফিরে যান
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] disabled:opacity-60 cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{loading ? 'যাচাই হচ্ছে...' : 'গুগল দিয়ে লগইন করুন'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
