import React, { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, Settings, ShieldCheck, UserCheck } from 'lucide-react';
import { doctorFetch } from '../../lib/md-client.ts';
import { BN_WEEKDAYS, formatBnTime } from '../../utils/format.ts';
import { EmptyState, ErrorState, LoadingState, SectionCard, StatusBadge } from '../md-admin/MdSharedUI.tsx';

export const DoctorAccountModule: React.FC<{
  mode: 'profile' | 'change-password' | 'settings';
  onProfileUpdated: () => void;
}> = ({ mode, onProfileUpdated }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [personalForm, setPersonalForm] = useState({
    phone: '',
    email: '',
    bioBn: '',
    signatureText: '',
  });

  const [credForm, setCredForm] = useState({
    qualificationBn: '',
    designationBn: '',
    specialtyBn: '',
    bmdcNumber: '',
    roomNo: '',
    experienceYears: '8',
    reason: '',
  });

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [settingsForm, setSettingsForm] = useState({
    defaultSlotMinutes: 15,
    rxLanguage: 'bilingual',
    emailAlerts: true,
    followUpReminders: true,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await doctorFetch('/api/doctor-portal/profile');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load profile');
      setData(json);
      const d = json.doctor;
      setPersonalForm({
        phone: d.phone || '',
        email: d.email || '',
        bioBn: d.bioBn || '',
        signatureText: d.signatureText || d.nameEn || d.nameBn || '',
      });
      setCredForm({
        qualificationBn: d.qualificationBn || '',
        designationBn: d.designationBn || '',
        specialtyBn: d.specialtyBn || '',
        bmdcNumber: d.bmdcNumber || '',
        roomNo: d.roomNo || '',
        experienceYears: String(d.experienceYears || 8),
        reason: '',
      });
      setSettingsForm({
        defaultSlotMinutes: d.portalSettings?.defaultSlotMinutes ?? 15,
        rxLanguage: d.portalSettings?.rxLanguage ?? 'bilingual',
        emailAlerts: d.portalSettings?.emailAlerts ?? true,
        followUpReminders: d.portalSettings?.followUpReminders ?? true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSavePersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await doctorFetch('/api/doctor-portal/profile', {
      method: 'PUT',
      body: JSON.stringify(personalForm),
    });
    if (res.ok) {
      setMsg('ব্যক্তিগত যোগাযোগ ও স্বাক্ষর তথ্য সফলভাবে আপডেট হয়েছে।');
      onProfileUpdated();
      load();
    } else {
      setError('তথ্য আপডেট করা যায়নি।');
    }
  };

  const handleRequestCredentialChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    const res = await doctorFetch('/api/doctor-portal/profile/credential-request', {
      method: 'POST',
      body: JSON.stringify(credForm),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'অনুরোধ পাঠানো যায়নি।');
      return;
    }
    setMsg('ভেরিফাইড প্রফেশনাল তথ্য পরিবর্তনের অনুরোধ MD / অ্যাডমিনের অনুমোদনের জন্য পাঠানো হয়েছে।');
    setCredForm((f) => ({ ...f, reason: '' }));
    load();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setError(null);
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setError('নতুন পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মিলছে না।');
      return;
    }
    const res = await doctorFetch('/api/doctor-portal/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
      return;
    }
    setMsg('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
    setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await doctorFetch('/api/doctor-portal/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings: settingsForm }),
    });
    if (res.ok) {
      setMsg('ডাক্তার পোর্টাল সেটিংস সংরক্ষিত হয়েছে।');
      onProfileUpdated();
    }
  };

  if (loading) return <LoadingState label="প্রোফাইল তথ্য লোড হচ্ছে..." />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;

  const doc = data.doctor;
  const schedules: any[] = data.schedules || [];
  const credentialRequests: any[] = data.credentialRequests || [];

  if (mode === 'change-password') {
    return (
      <div className="max-w-lg">
        {error && <div className="mb-4"><ErrorState message={error} /></div>}
        {msg && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            {msg}
          </div>
        )}
        <SectionCard title="Change Portal Password" subtitle="আপনার ব্যক্তিগত ডাক্তার পোর্টালের নিরাপত্তা পাসওয়ার্ড পরিবর্তন করুন">
          <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">New Password (min 6 characters) *</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Confirm New Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, confirmPassword: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-teal-300" /> Update Password
            </button>
          </form>
        </SectionCard>
      </div>
    );
  }

  if (mode === 'settings') {
    return (
      <div className="max-w-xl">
        {msg && (
          <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
            {msg}
          </div>
        )}
        <SectionCard title="Doctor Workspace Settings" subtitle="ব্যক্তিগত কনসালটেশন ও প্রেসক্রিপশন পছন্দসমূহ (হাসপাতাল-ব্যাপী সেটিংস নয়)">
          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Prescription Language Mode</label>
              <select
                value={settingsForm.rxLanguage}
                onChange={(e) => setSettingsForm({ ...settingsForm, rxLanguage: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                <option value="bilingual">Bilingual (Bangla & English)</option>
                <option value="english">English Clinical Format</option>
                <option value="bangla">Bangla Preferred</option>
              </select>
            </div>
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.followUpReminders}
                onChange={(e) => setSettingsForm({ ...settingsForm, followUpReminders: e.target.checked })}
              />
              <span className="font-medium text-slate-800">Enable daily follow-up reminder alerts</span>
            </label>
            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.emailAlerts}
                onChange={(e) => setSettingsForm({ ...settingsForm, emailAlerts: e.target.checked })}
              />
              <span className="font-medium text-slate-800">Receive appointment & leave approval notifications</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer"
            >
              <Settings className="w-4 h-4 text-teal-300" /> Save Preferences
            </button>
          </form>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && <ErrorState message={error} />}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
          {msg}
        </div>
      )}

      {/* Doctor Identity Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <img
            src={doc.photo}
            alt={doc.nameBn}
            className="w-24 h-24 rounded-2xl object-cover object-top border-2 border-teal-500 shadow-sm shrink-0 bg-slate-100"
          />
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px] font-bold border border-teal-200">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Consultant · {doc.bmdcNumber}
            </div>
            <h2 className="text-xl font-bold text-[#0B2545]">{doc.nameBn}</h2>
            {doc.nameEn && <div className="text-xs font-medium text-slate-500">{doc.nameEn}</div>}
            <p className="text-xs text-slate-700 font-medium">{doc.qualificationBn}</p>
            <p className="text-xs text-teal-700 font-semibold">
              {doc.designationBn} · {doc.specialtyBn} · {doc.departmentNameBn}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Permitted Personal Information */}
        <SectionCard
          title="Personal Contact & Signature"
          subtitle="অনুমোদিত ব্যক্তিগত তথ্য সরাসরি আপডেট করুন"
          className="lg:col-span-6"
        >
          <form onSubmit={handleSavePersonal} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Contact Phone</label>
                <input
                  value={personalForm.phone}
                  onChange={(e) => setPersonalForm({ ...personalForm, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Email Address</label>
                <input
                  type="email"
                  value={personalForm.email}
                  onChange={(e) => setPersonalForm({ ...personalForm, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Authorized Prescription Signature Text</label>
              <input
                value={personalForm.signatureText}
                onChange={(e) => setPersonalForm({ ...personalForm, signatureText: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 italic font-serif"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Short Bio (Public Profile)</label>
              <textarea
                rows={3}
                value={personalForm.bioBn}
                onChange={(e) => setPersonalForm({ ...personalForm, bioBn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> Save Personal Info
            </button>
          </form>

          {/* Visiting Schedule Summary */}
          <div className="mt-6 pt-4 border-t border-slate-200">
            <h4 className="text-xs font-bold uppercase text-slate-500 mb-2">Current Visiting Schedule</h4>
            {schedules.length === 0 ? (
              <EmptyState title="কোনো সক্রিয় সময়সূচী নেই" />
            ) : (
              <div className="space-y-1.5 text-xs">
                {schedules.map((s) => (
                  <div key={s.id} className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-semibold text-[#0B2545]">{BN_WEEKDAYS[s.dayOfWeek]}</span>
                    <span className="font-mono-tabular text-slate-600">
                      {formatBnTime(s.startTime)} — {formatBnTime(s.endTime)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </SectionCard>

        {/* Verified Professional Credentials (Admin Approval Required) */}
        <SectionCard
          title="Verified Professional Credentials"
          subtitle="যোগ্যতা, পদবী ও BMDC তথ্য পরিবর্তনে MD / অ্যাডমিনের অনুমোদন প্রয়োজন"
          className="lg:col-span-6"
          actions={
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
              <Lock className="w-3 h-3" /> Approval Required
            </span>
          }
        >
          <form onSubmit={handleRequestCredentialChange} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Qualifications</label>
              <input
                value={credForm.qualificationBn}
                onChange={(e) => setCredForm({ ...credForm, qualificationBn: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Designation</label>
                <input
                  value={credForm.designationBn}
                  onChange={(e) => setCredForm({ ...credForm, designationBn: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Specialization</label>
                <input
                  value={credForm.specialtyBn}
                  onChange={(e) => setCredForm({ ...credForm, specialtyBn: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">BMDC Reg No</label>
              <input
                value={credForm.bmdcNumber}
                onChange={(e) => setCredForm({ ...credForm, bmdcNumber: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono-tabular"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason for Verification Update *</label>
              <textarea
                required
                rows={2}
                value={credForm.reason}
                onChange={(e) => setCredForm({ ...credForm, reason: e.target.value })}
                placeholder="যেমন: নতুন ডিগ্রি সংযোজন (FCPS) / পদবী পরিবর্তন..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B2545] text-white font-semibold cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-teal-300" /> Request Credential Approval
            </button>
          </form>

          {credentialRequests.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200 space-y-2">
              <h4 className="text-xs font-bold uppercase text-slate-500">Credential Update Requests</h4>
              {credentialRequests.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#0B2545] truncate">{r.reason}</div>
                    <div className="text-[11px] text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
};
