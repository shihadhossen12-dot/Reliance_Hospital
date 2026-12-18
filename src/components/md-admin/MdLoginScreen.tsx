import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { setMdToken } from '../../lib/md-client.ts';

export interface MdAccountProfile {
  id: number;
  username: string;
  email: string;
  fullName: string;
  title: string;
  photoUrl: string | null;
  role: string;
  twoFactorEnabled: boolean;
  isActive: boolean;
  lastLogin: string | null;
}

interface MdLoginScreenProps {
  onSuccess: (account: MdAccountProfile, permissions: string[]) => void;
  onBack: () => void;
}

export const MdLoginScreen: React.FC<MdLoginScreenProps> = ({ onSuccess, onBack }) => {
  const [password, setPassword] = useState('');
  const [twoFactorPin, setTwoFactorPin] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/md/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          twoFactorPin: needs2FA ? twoFactorPin : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed.');
        return;
      }
      if (data.requiresTwoFactor) {
        setNeeds2FA(true);
        return;
      }
      setMdToken(data.token);
      onSuccess(data.account, data.permissions || []);
    } catch {
      setError('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0B2545] via-[#13315C] to-[#0f3d4c] flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 border border-white/10">
        {/* Left MD Executive Profile Panel */}
        <div className="md:col-span-5 bg-[#0B2545] text-white p-8 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-teal-500/15 blur-xl" />
          <div className="space-y-6 relative z-10">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-200 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>হোমপেজে ফিরে যান</span>
            </button>

            <div className="flex flex-col items-center text-center pt-2">
              <div className="w-32 h-32 rounded-2xl overflow-hidden border-2 border-teal-400/70 shadow-lg bg-slate-800">
                <img
                  src="/assets/md-selim-photo.png"
                  alt="Syed Selim Zaman — Managing Director"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500/20 text-teal-200 text-[11px] font-semibold border border-teal-400/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                Executive Control Center
              </span>
              <h2 className="mt-3 text-xl font-bold text-white">Syed Selim Zaman</h2>
              <p className="text-xs text-teal-200 font-medium">Managing Director (MD)</p>
              <p className="text-[11px] text-slate-300 mt-1">Reliance Specialized Hospital, Jamalpur</p>
            </div>
          </div>

          <div className="hidden" aria-hidden="true" />
        </div>

        {/* Right Password Login Form */}
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-3 py-1 rounded-full">
              <Lock className="w-3.5 h-3.5" />
              MD Admin Panel Login
            </div>
            <h1 className="text-2xl font-bold text-[#0B2545] mt-3">অ্যাডমিন প্যানেল প্রবেশ</h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              ম্যানেজিং ডিরেক্টর ও অনুমোদিত প্রশাসকদের জন্য পাসওয়ার্ড সুরক্ষিত ড্যাশবোর্ড।
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Admin Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 pr-10 text-sm text-slate-900 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {needs2FA && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Two-Factor Security PIN (2FA) *
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={twoFactorPin}
                    onChange={(e) => setTwoFactorPin(e.target.value)}
                    placeholder="Enter 2FA PIN"
                    className="w-full rounded-xl border border-slate-300 pl-10 pr-3.5 py-2.5 text-sm font-mono-tabular focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#0B2545] hover:bg-[#13315C] text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'যাচাই করা হচ্ছে...' : 'অ্যাডমিন প্যানেলে প্রবেশ করুন'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
