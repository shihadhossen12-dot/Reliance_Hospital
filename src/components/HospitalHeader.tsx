import React, { useState } from 'react';
import {
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  Tv,
  LogIn,
  LogOut,
  Menu,
  X,
  LayoutDashboard,
  House,
  Stethoscope,
  Info,
} from 'lucide-react';
import type { DbUser, HospitalSettings, NoticeItem } from '../types.ts';
import { ROLE_LABELS_BN } from '../utils/format.ts';

export type PublicPageKey =
  | 'home'
  | 'about'
  | 'departments'
  | 'doctors'
  | 'services'
  | 'campaigns'
  | 'health-info'
  | 'gallery'
  | 'contact'
  | 'queue'
  | 'login'
  | 'portal'
  | 'md-admin'
  | 'staff-portal'
  | 'doctor-portal';

interface HospitalHeaderProps {
  settings: HospitalSettings | null;
  notices: NoticeItem[];
  activePage: PublicPageKey;
  onNavigate: (page: PublicPageKey) => void;
  currentUser: DbUser | null;
  onSignOut: () => void;
}

const MENU_ITEMS: Array<{ key: PublicPageKey; label: string }> = [
  { key: 'home', label: 'হোম' },
  { key: 'about', label: 'আমাদের সম্পর্কে' },
  { key: 'departments', label: 'বিভাগসমূহ' },
  { key: 'doctors', label: 'ডাক্তার ও সময়সূচী' },
  { key: 'services', label: 'সেবাসমূহ' },
  { key: 'campaigns', label: 'ক্যাম্পেইন' },
  { key: 'health-info', label: 'স্বাস্থ্য তথ্য' },
  { key: 'gallery', label: 'গ্যালারি' },
  { key: 'contact', label: 'যোগাযোগ' },
];

const HOSPITAL_TICKER_NOTICE =
  'রিলায়েন্স স্পেশালাইজড হাসপাতালে স্বাগতম • ২৪/৭ জরুরি সেবা • অভিজ্ঞ বিশেষজ্ঞ চিকিৎসক • অনলাইন অ্যাপয়েন্টমেন্ট ও লাইভ সিরিয়াল সেবা চালু আছে • আধুনিক ডায়াগনস্টিক সুবিধা • রোগীবান্ধব ও মানবিক সেবা • ডাক্তার ও সময়সূচী জানতে ওয়েবসাইট দেখুন • জরুরি প্রয়োজনে সরাসরি যোগাযোগ করুন';

export const HospitalHeader: React.FC<HospitalHeaderProps> = ({
  settings,
  notices,
  activePage,
  onNavigate,
  currentUser,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const address = settings?.addressBn || 'সরদারপাড়া, জামালপুর, বাংলাদেশ';
  const phone = settings?.phone || '09639444414';
  const whatsapp = settings?.whatsapp || '01335247761';
  const emergencyBadge = settings?.emergencyBadgeBn || '24/7 জরুরি সেবা';
  const tickerNotices = [
    { id: -1, noticeTextBn: HOSPITAL_TICKER_NOTICE },
    ...notices.filter((notice) => notice.noticeTextBn !== HOSPITAL_TICKER_NOTICE),
  ];

  const handleNav = (page: PublicPageKey) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  const mobileWhatsAppUrl = `https://wa.me/88${whatsapp.replace(/\D/g, '')}`;

  return (
    <>
    <header className="no-print w-full bg-white border-b border-slate-200">
      {/* Top Info Bar */}
      <div className="bg-[#105b67] text-white text-xs py-2 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-teal-50">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{address}</span>
            </span>
            <a
              href={`tel:${phone}`}
              className="inline-flex items-center gap-1.5 text-white hover:text-teal-200 transition-colors whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-tabular">{phone}</span>
            </a>
            <a
              href={`https://wa.me/88${whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 text-teal-100 hover:text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-tabular">WhatsApp: {whatsapp}</span>
            </a>
          </div>

          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{emergencyBadge}</span>
            </span>
            <button
              type="button"
              onClick={() => handleNav('queue')}
              className="inline-flex items-center gap-1.5 text-white hover:text-teal-200 font-medium whitespace-nowrap cursor-pointer"
            >
              <Tv className="w-3.5 h-3.5 shrink-0" />
              <span>লাইভ কিউ (TV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrolling Notice Ticker */}
      {tickerNotices.length > 0 && (
        <div className="bg-[#eaf5f7] border-b border-[#167786]/15 text-slate-800 text-sm">
          <div className="max-w-7xl mx-auto flex items-center overflow-hidden">
            <div className="bg-[#167786] text-white font-semibold px-3.5 py-1.5 text-xs shrink-0 whitespace-nowrap z-10">
              জরুরি নোটিশ
            </div>
            <div className="flex-1 overflow-hidden py-1.5">
              <div className="animate-notice-marquee gap-12 px-4 text-xs sm:text-sm font-medium text-[#105b67]">
                {[...tickerNotices, ...tickerNotices].map((n, idx) => (
                  <span key={`${n.id}-${idx}`} className="inline-flex items-center gap-3">
                    <span>{n.noticeTextBn}</span>
                    <span className="text-[#167786]/40" aria-hidden="true">
                      |
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Sticky Navigation */}
      <div className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          {/* Logo / Brand */}
          <button
            type="button"
            onClick={() => handleNav('home')}
            aria-label="হোম পেজে যান"
            title="হোম পেজ"
            className="flex shrink-0 flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#167786]"
          >
            <img
              src="/assets/reliance-hospital-logo.png"
              alt={settings?.hospitalNameEn || 'Reliance Specialized Hospital'}
              className="h-auto w-40 object-contain sm:w-48"
            />
            <span className="text-[10px] font-semibold leading-tight text-slate-600 sm:text-[11px]">
              {settings?.addressBn || 'সরদারপাড়া, জামালপুর'}
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-700">
            {MENU_ITEMS.map((item) => {
              const active = activePage === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNav(item.key)}
                  className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#167786] text-[#167786] font-semibold'
                      : 'border-transparent hover:text-[#167786]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Auth / Portal Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {currentUser ? (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleNav('portal')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#167786] text-white text-xs sm:text-sm font-semibold hover:bg-[#105b67] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>{ROLE_LABELS_BN[currentUser.role] || 'পোর্টাল'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  title="লগআউট"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden md:inline">লগআউট</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#167786] text-white text-sm font-semibold hover:bg-[#105b67] transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>লগইন</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="মেনু"
              className="xl:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            <div className="grid grid-cols-2 gap-1.5">
              {MENU_ITEMS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleNav(item.key)}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    activePage === item.key
                      ? 'bg-[#eaf5f7] text-[#167786] font-semibold'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-2 mt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleNav('queue')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#167786] text-[#167786] text-sm font-semibold"
              >
                <Tv className="w-4 h-4" />
                <span>লাইভ কিউ</span>
              </button>
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleNav('portal')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>পোর্টাল</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="px-3 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium"
                  >
                    লগআউট
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#167786] text-white text-sm font-semibold"
                >
                  <LogIn className="w-4 h-4" />
                  <span>লগইন</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
    <nav
      aria-label="Mobile quick links"
      className="no-print fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.12)] md:hidden"
    >
      <a
        href={mobileWhatsAppUrl}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold text-emerald-700"
      >
        <MessageCircle className="h-5 w-5" />
        <span>WhatsApp</span>
      </a>
      <button
        type="button"
        onClick={() => handleNav('doctors')}
        className="flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold text-[#105b67]"
      >
        <Stethoscope className="h-5 w-5" />
        <span className="text-center">ডাক্তার ও সিরিয়াল</span>
      </button>
      <button
        type="button"
        onClick={() => handleNav('home')}
        className="flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold text-[#105b67]"
      >
        <House className="h-5 w-5" />
        <span>হোম</span>
      </button>
      <button
        type="button"
        onClick={() => handleNav('about')}
        className="flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[10px] font-semibold text-[#105b67]"
      >
        <Info className="h-5 w-5" />
        <span className="text-center">আমাদের সম্পর্কে</span>
      </button>
    </nav>
    </>
  );
};
