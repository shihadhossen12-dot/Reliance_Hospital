import React from 'react';
import { Phone, MessageCircle, MapPin, Mail, Clock, Tv, LogIn, ShieldCheck, Stethoscope, UserCheck } from 'lucide-react';
import type { HospitalSettings } from '../types.ts';
import type { PublicPageKey } from './HospitalHeader.tsx';

interface HospitalFooterProps {
  settings: HospitalSettings | null;
  onNavigate: (page: PublicPageKey) => void;
}

export const HospitalFooter: React.FC<HospitalFooterProps> = ({ settings, onNavigate }) => {
  const nameBn = settings?.hospitalNameBn || 'রিলায়েন্স স্পেশালাইজড হাসপাতাল';
  const address = settings?.addressBn || 'সরদারপাড়া, জামালপুর, বাংলাদেশ';
  const phone = settings?.phone || '09639444414';
  const whatsapp = settings?.whatsapp || '01335247761';
  const email = settings?.email || 'info@reliancehospitaljamalpur.com';

  return (
    <footer className="no-print bg-[#0e3239] text-slate-200 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* About */}
        <div className="space-y-3">
          <h3 className="text-lg font-bold text-white">{nameBn}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">
            {settings?.aboutBn ||
              'জামালপুরের সরদারপাড়ায় আধুনিক চিকিৎসা প্রযুক্তি, অভিজ্ঞ বিশেষজ্ঞ চিকিৎসক ও ২৪ ঘণ্টা জরুরি সেবা নিয়ে আমরা আপনার পাশে আছি।'}
          </p>
        </div>

        {/* Quick Links */}
        <div>
          <h4 className="text-base font-semibold text-white mb-3">প্রয়োজনীয় লিংক</h4>
          <ul className="space-y-2 text-sm text-slate-300">
            <li>
              <button type="button" onClick={() => onNavigate('doctors')} className="hover:text-white cursor-pointer">
                ডাক্তার ও সময়সূচী
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('departments')} className="hover:text-white cursor-pointer">
                বিভাগসমূহ
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('services')} className="hover:text-white cursor-pointer">
                সেবাসমূহ ও ডায়াগনস্টিক
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('campaigns')} className="hover:text-white cursor-pointer">
                স্বাস্থ্য ক্যাম্পেইন
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate('about')} className="hover:text-white cursor-pointer">
                আমাদের সম্পর্কে
              </button>
            </li>
          </ul>
        </div>

        {/* Digital Services & Portals */}
        <div>
          <h4 className="text-base font-semibold text-white mb-3">ডিজিটাল সেবা ও লগইন</h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('queue')}
                className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
              >
                <Tv className="w-4 h-4 text-teal-300" />
                <span>লাইভ সিরিয়াল টিভি স্ক্রিন</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('doctor-portal')}
                className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
              >
                <Stethoscope className="w-4 h-4 text-teal-300" />
                <span>ডাক্তার পোর্টাল (Doctor Portal)</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('md-admin')}
                className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-teal-300" />
                <span>MD অ্যাডমিন প্যানেল</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('staff-portal')}
                className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-teal-300" />
                <span>স্টাফ পোর্টাল</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="inline-flex items-center gap-2 hover:text-white cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-teal-300" />
                <span>চেয়ারম্যান / ডাক্তার / রিসেপশন লগইন</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="hover:text-white cursor-pointer"
              >
                অভিযোগ ও পরামর্শ
              </button>
            </li>
          </ul>
        </div>

        {/* Contact Details */}
        <div>
          <h4 className="text-base font-semibold text-white mb-3">যোগাযোগের ঠিকানা</h4>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
              <span>{address}</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-teal-300 shrink-0" />
              <a href={`tel:${phone}`} className="font-mono-tabular hover:text-white">
                {phone}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <MessageCircle className="w-4 h-4 text-teal-300 shrink-0" />
              <a
                href={`https://wa.me/88${whatsapp.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="font-mono-tabular hover:text-white"
              >
                WhatsApp: {whatsapp}
              </a>
            </li>
            <li className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-teal-300 shrink-0" />
              <span>{email}</span>
            </li>
            <li className="flex items-center gap-2.5 text-amber-200 font-medium">
              <Clock className="w-4 h-4 shrink-0" />
              <span>{settings?.emergencyBadgeBn || '24/7 জরুরি সেবা'}</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {nameBn} · সর্বস্বত্ব সংরক্ষিত
      </div>
    </footer>
  );
};
