import React, { useEffect, useState } from 'react';
import { Database, Download, History, KeyRound, Lock, Plus, Shield, Upload, Users } from 'lucide-react';
import { mdFetch } from '../../lib/md-client.ts';
import { ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from './MdSharedUI.tsx';
import type { MdAccountProfile } from './MdLoginScreen.tsx';

type SysTab = 'accounts' | 'roles' | 'security' | 'audit' | 'backup';

const ALL_PERMISSION_LABELS: Array<{ key: string; label: string }> = [
  { key: 'dashboard:view', label: 'Dashboard View' },
  { key: 'hospital:manage', label: 'Hospital Mgmt' },
  { key: 'patients:view_sensitive', label: 'Clinical Records' },
  { key: 'hr:manage', label: 'HR & Attendance' },
  { key: 'hr:approve_leave', label: 'Approve Leaves' },
  { key: 'hr:payroll', label: 'Salary & Payroll' },
  { key: 'finance:view', label: 'View Finance' },
  { key: 'finance:manage', label: 'Manage Finance' },
  { key: 'operations:manage', label: 'Operations' },
  { key: 'website:manage', label: 'Website CMS' },
  { key: 'reports:export', label: 'Export Reports' },
  { key: 'system:admin', label: 'System Admin' },
  { key: 'security:audit', label: 'Security & Audit' },
];

export const MdSystemModule: React.FC<{
  currentAccount: MdAccountProfile;
  onRefreshAccount: () => void;
}> = ({ currentAccount, onRefreshAccount }) => {
  const [tab, setTab] = useState<SysTab>('accounts');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showAcctModal, setShowAcctModal] = useState(false);
  const [acctForm, setAcctForm] = useState({ username: '', email: '', fullName: '', title: '', role: 'admin', password: '' });

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [pin2FA, setPin2FA] = useState('123456');
  const [sysForm, setSysForm] = useState({ securityRequire2FA: false, sessionTimeoutMinutes: '480', lateThresholdTime: '08:15', earlyLeaveThresholdTime: '15:45' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch('/api/md/system/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load system admin');
      setData(json);
      if (json.systemSettings) {
        setSysForm({
          securityRequire2FA: Boolean(json.systemSettings.securityRequire2FA),
          sessionTimeoutMinutes: String(json.systemSettings.sessionTimeoutMinutes || 480),
          lateThresholdTime: json.systemSettings.lateThresholdTime || '08:15',
          earlyLeaveThresholdTime: json.systemSettings.earlyLeaveThresholdTime || '15:45',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'System load failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const flash = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const createAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/system/accounts', { method: 'POST', body: JSON.stringify(acctForm) });
    if (res.ok) {
      setShowAcctModal(false);
      setAcctForm({ username: '', email: '', fullName: '', title: '', role: 'admin', password: '' });
      flash('Admin/Staff role account created.');
      load();
    }
  };

  const toggleAccountActive = async (id: number, isActive: boolean) => {
    const res = await mdFetch(`/api/md/system/accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !isActive }),
    });
    if (res.ok) load();
  };

  const toggleRolePermission = async (roleObj: any, permKey: string) => {
    if (roleObj.role === 'managing_director') return;
    const current: string[] = roleObj.permissions || [];
    const next = current.includes(permKey) ? current.filter((p) => p !== permKey) : [...current, permKey];
    const res = await mdFetch(`/api/md/system/roles/${roleObj.role}`, {
      method: 'PUT',
      body: JSON.stringify({ permissions: next }),
    });
    if (res.ok) {
      flash(`Updated permissions for ${roleObj.label}`);
      load();
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/auth/change-password', { method: 'POST', body: JSON.stringify(pwdForm) });
    const json = await res.json();
    if (!res.ok) {
      flash(json.error || 'Password change failed');
      return;
    }
    setPwdForm({ currentPassword: '', newPassword: '' });
    flash('Password updated successfully!');
  };

  const handleToggleMy2FA = async () => {
    const res = await mdFetch('/api/md/auth/toggle-2fa', {
      method: 'POST',
      body: JSON.stringify({ enabled: !currentAccount.twoFactorEnabled, pin: pin2FA }),
    });
    if (res.ok) {
      flash(`Two-Factor Authentication ${!currentAccount.twoFactorEnabled ? 'Enabled' : 'Disabled'}.`);
      onRefreshAccount();
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mdFetch('/api/md/system/settings', { method: 'PUT', body: JSON.stringify(sysForm) });
    if (res.ok) {
      flash('Security & threshold settings saved.');
      load();
    }
  };

  const handleDownloadBackup = async () => {
    const res = await mdFetch('/api/md/system/backup');
    if (res.ok) {
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reliance-hospital-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      flash('Full JSON database backup downloaded!');
      load();
    }
  };

  const handleVerifyBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await mdFetch('/api/md/system/restore-verify', {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      const json = await res.json();
      if (res.ok) {
        flash(`Backup verified (${json.verifiedTables?.length || 0} tables intact).`);
        load();
      } else {
        flash(json.error || 'Backup verification failed.');
      }
    } catch {
      flash('Invalid JSON backup file.');
    }
  };

  if (loading) return <LoadingState label="Loading System Administration & Security..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load system admin'} onRetry={load} />;

  return (
    <div className="space-y-5">
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 bg-white border border-slate-200 rounded-2xl p-3">
        {[
          { k: 'accounts' as SysTab, l: 'Admin & User Accounts', icon: Users },
          { k: 'roles' as SysTab, l: 'Role & Permission Matrix', icon: Shield },
          { k: 'security' as SysTab, l: 'Security, Password & 2FA', icon: Lock },
          { k: 'audit' as SysTab, l: `Activity Audit Logs (${data.auditLogs?.length || 0})`, icon: History },
          { k: 'backup' as SysTab, l: 'Data Backup & Recovery', icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                tab === t.k ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.l}</span>
            </button>
          );
        })}
      </div>

      {tab === 'accounts' && (
        <SectionCard
          title="Admin & Role Account Management"
          subtitle="Manage Managing Director, HR, Accounts & Administrator logins"
          actions={
            <button
              type="button"
              onClick={() => setShowAcctModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create Account
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">User</th>
                  <th className="pb-2.5">Username / Email</th>
                  <th className="pb-2.5">Role</th>
                  <th className="pb-2.5">2FA</th>
                  <th className="pb-2.5">Status</th>
                  <th className="pb-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.accounts.map((a: any) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="py-3">
                      <div className="font-semibold text-[#0B2545]">{a.fullName}</div>
                      <div className="text-[11px] text-slate-500">{a.title}</div>
                    </td>
                    <td className="py-3 text-xs">
                      <div className="font-mono-tabular font-semibold">{a.username}</div>
                      <div className="text-slate-500">{a.email}</div>
                    </td>
                    <td className="py-3"><StatusBadge status="admitted" label={a.role} /></td>
                    <td className="py-3 text-xs">{a.twoFactorEnabled ? 'Enabled' : 'Optional'}</td>
                    <td className="py-3"><StatusBadge status={a.isActive ? 'active' : 'cancelled'} label={a.isActive ? 'Active' : 'Disabled'} /></td>
                    <td className="py-3 text-right">
                      {a.role !== 'managing_director' && (
                        <button
                          type="button"
                          onClick={() => toggleAccountActive(a.id, a.isActive)}
                          className="px-2.5 py-1 rounded-lg border text-xs font-semibold hover:bg-slate-100 cursor-pointer"
                        >
                          {a.isActive ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'roles' && (
        <SectionCard title="Role-Based Access Control (RBAC) Matrix" subtitle="Permissions enforced directly on Express backend APIs">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5 pr-4">Role</th>
                  {ALL_PERMISSION_LABELS.map((p) => (
                    <th key={p.key} className="pb-2.5 px-2 text-center whitespace-nowrap">{p.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.roles.map((r: any) => (
                  <tr key={r.role} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-bold text-[#0B2545] whitespace-nowrap">{r.label}</td>
                    {ALL_PERMISSION_LABELS.map((p) => {
                      const has = (r.permissions || []).includes(p.key);
                      return (
                        <td key={p.key} className="py-3 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={has}
                            disabled={r.role === 'managing_director'}
                            onChange={() => toggleRolePermission(r, p.key)}
                            className="w-4 h-4 accent-teal-600 cursor-pointer"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <SectionCard title="Change Your Admin Password" subtitle={`Logged in as ${currentAccount.fullName} (${currentAccount.username})`}>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Current Password</label>
                <input type="password" required value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">New Password (min 6 chars)</label>
                <input type="password" required value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer">
                Update Password
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-[#0B2545] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-teal-600" /> Two-Factor Authentication (2FA PIN)
                  </h4>
                  <p className="text-xs text-slate-500">Require secondary PIN after password verification</p>
                </div>
                <StatusBadge status={currentAccount.twoFactorEnabled ? 'active' : 'pending'} label={currentAccount.twoFactorEnabled ? 'Enabled' : 'Disabled'} />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={pin2FA}
                  onChange={(e) => setPin2FA(e.target.value)}
                  placeholder="6-digit PIN"
                  className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-mono-tabular w-40"
                />
                <button
                  type="button"
                  onClick={handleToggleMy2FA}
                  className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {currentAccount.twoFactorEnabled ? 'Disable 2FA' : 'Enable 2FA'}
                </button>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Hospital System & Attendance Thresholds" subtitle="Configure session policy and late/early-leave rules">
            <form onSubmit={handleSaveSettings} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Session Timeout (Minutes)</label>
                <input type="number" value={sysForm.sessionTimeoutMinutes} onChange={(e) => setSysForm({ ...sysForm, sessionTimeoutMinutes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Late Arrival Threshold</label>
                  <input type="time" value={sysForm.lateThresholdTime} onChange={(e) => setSysForm({ ...sysForm, lateThresholdTime: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Early Leave Threshold</label>
                  <input type="time" value={sysForm.earlyLeaveThresholdTime} onChange={(e) => setSysForm({ ...sysForm, earlyLeaveThresholdTime: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono-tabular" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={sysForm.securityRequire2FA}
                  onChange={(e) => setSysForm({ ...sysForm, securityRequire2FA: e.target.checked })}
                  className="w-4 h-4 accent-teal-600"
                />
                Enforce 2FA globally for accounts with configured PINs
              </label>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#0B2545] text-white text-xs font-semibold cursor-pointer">
                Save System Settings
              </button>
            </form>
          </SectionCard>
        </div>
      )}

      {tab === 'audit' && (
        <SectionCard title="Security & Activity Audit Logs" subtitle="Immutable log of logins, approvals, payroll, finance & configuration changes">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Timestamp</th>
                  <th className="pb-2.5">Actor</th>
                  <th className="pb-2.5">Action</th>
                  <th className="pb-2.5">Module</th>
                  <th className="pb-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.auditLogs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-mono-tabular text-xs text-slate-500">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="py-2.5 text-xs">
                      <span className="font-semibold text-[#0B2545]">{log.actorName}</span>{' '}
                      <span className="text-slate-500">({log.actorRole})</span>
                    </td>
                    <td className="py-2.5 font-mono-tabular text-xs font-semibold text-teal-700">{log.action}</td>
                    <td className="py-2.5 text-xs uppercase">{log.module}</td>
                    <td className="py-2.5 text-xs text-slate-600">{log.details || log.targetId || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'backup' && (
        <SectionCard title="Data Backup & Recovery" subtitle="Export complete PostgreSQL hospital snapshot or verify a backup archive">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50 space-y-3">
              <h4 className="font-bold text-[#0B2545]">Export Full Database Snapshot</h4>
              <p className="text-xs text-slate-600">
                Last backup:{' '}
                <span className="font-mono-tabular font-semibold">
                  {data.systemSettings?.backupLastAt
                    ? new Date(data.systemSettings.backupLastAt).toLocaleString()
                    : 'Not yet exported'}
                </span>
              </p>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B2545] text-white text-xs font-semibold hover:bg-[#13315C] cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download JSON Backup
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50 space-y-3">
              <h4 className="font-bold text-[#0B2545]">Verify Recovery Snapshot</h4>
              <p className="text-xs text-slate-600">
                Upload a previously exported Reliance Hospital JSON snapshot to validate schema integrity.
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Select Backup JSON</span>
                <input type="file" accept=".json,application/json" onChange={handleVerifyBackupFile} className="hidden" />
              </label>
            </div>
          </div>
        </SectionCard>
      )}

      <ModalDialog open={showAcctModal} title="Create Authorized Admin Account" onClose={() => setShowAcctModal(false)}>
        <form onSubmit={createAccount} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Username" value={acctForm.username} onChange={(e) => setAcctForm({ ...acctForm, username: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <input required type="email" placeholder="Email" value={acctForm.email} onChange={(e) => setAcctForm({ ...acctForm, email: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <input required placeholder="Full Name" value={acctForm.fullName} onChange={(e) => setAcctForm({ ...acctForm, fullName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <input required placeholder="Title" value={acctForm.title} onChange={(e) => setAcctForm({ ...acctForm, title: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            <select value={acctForm.role} onChange={(e) => setAcctForm({ ...acctForm, role: e.target.value })} className="rounded-lg border px-3 py-2 text-sm">
              <option value="admin">Hospital Admin</option>
              <option value="hr">HR Manager</option>
              <option value="accounts">Accounts Officer</option>
              <option value="doctor">Doctor</option>
              <option value="reception">Reception</option>
            </select>
            <input required type="password" placeholder="Password" value={acctForm.password} onChange={(e) => setAcctForm({ ...acctForm, password: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowAcctModal(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Create Account</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
